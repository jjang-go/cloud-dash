package server

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
	"sync"
	"time"
)

const (
	maxRooms       = 64
	snapshotEvery  = hz / 30
	neutralAfter   = 450 * time.Millisecond
	autoAfter      = 2500 * time.Millisecond
	reconnectGrace = 20 * time.Second
)

type command struct {
	Op    string `json:"op"`
	Code  string `json:"code"`
	Token string `json:"token"`
	Name  string `json:"name"`
	ID    int    `json:"id"`
	Map   int    `json:"map"`
	Teams bool   `json:"teams"`
	Seq   uint64 `json:"seq"`
	input
}

// A peer lives for a single socket. Only the newest snapshot is useful.
// All producers for a peer hold the room lock. No socket writes take that lock.
type peer struct {
	latest chan []byte
	cancel context.CancelFunc
}

func (p *peer) offer(data []byte) {
	select {
	case p.latest <- data:
		return
	default:
	}
	select {
	case <-p.latest:
	default:
	}
	p.latest <- data
}

type seat struct {
	pilot
	Key                          int `json:"key"`
	token                        string
	conn                         *peer
	seen, received, disconnected time.Time
	seq                          uint64
	control                      input
	left                         bool
}

type room struct {
	sync.Mutex
	code                  string
	course                int
	teams                 bool
	seats                 []*seat
	nextKey               int
	born, start, finished time.Time
	game                  *race
	closed                bool
}

type lobby struct {
	sync.Mutex
	rooms map[string]*room
	ctx   context.Context
}

func randomCode() string {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	var b [6]byte
	rand.Read(b[:])
	for i, v := range b {
		b[i] = alphabet[v&31]
	}
	return string(b[:])
}

func cleanName(s string) string {
	var out []rune
	for _, c := range strings.TrimSpace(s) {
		if c >= '가' && c <= '힣' || c >= 'ㄱ' && c <= 'ㅣ' || c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '_' || c == ' ' {
			out = append(out, c)
			if len(out) == 8 {
				break
			}
		}
	}
	return strings.TrimSpace(string(out))
}

func (l *lobby) enter(c command, p *peer) (*room, *seat, error) {
	// Reject invalid aliases before allocating a room. No accounts or fallback identities.
	name := strings.TrimSpace(c.Name)
	if c.Op == "create" || c.Op == "join" {
		if name == "" || cleanName(name) != name {
			return nil, nil, errors.New("닉네임은 한글, 영문, 숫자, 공백, 밑줄로 8자 이내로 입력해 주세요.")
		}
	}
	now := time.Now()
	l.Lock()
	code := strings.ToUpper(strings.TrimSpace(c.Code))
	if c.Op == "create" {
		if len(l.rooms) >= maxRooms {
			l.Unlock()
			return nil, nil, errors.New("방이 가득 찼어요.")
		}
		for code = randomCode(); l.rooms[code] != nil; code = randomCode() {
		}
		if c.Map < 0 || c.Map >= len(rules.Routes) {
			c.Map = 0
		}
		r := &room{code: code, course: c.Map, teams: c.Teams, born: now}
		r.Lock()
		l.rooms[code] = r
	}
	r := l.rooms[code]
	l.Unlock()
	if r == nil {
		return nil, nil, errors.New("방을 찾지 못했어요. 코드를 확인하세요.")
	}
	if c.Op != "create" {
		r.Lock()
	}
	defer r.Unlock()
	if r.closed {
		return nil, nil, errors.New("종료된 방이에요.")
	}
	var s *seat
	switch c.Op {
	case "resume":
		for _, old := range r.seats {
			if !old.left && !old.expired(now) && c.Token != "" && old.token == c.Token {
				s = old
				break
			}
		}
		if s == nil {
			return nil, nil, errors.New("참가 정보가 만료됐어요.")
		}
		if s.conn != nil {
			s.conn.cancel()
		}
	case "create", "join":
		if r.game != nil {
			return nil, nil, errors.New("이미 출발한 방이에요.")
		}
		if len(r.seats) >= 4 {
			return nil, nil, errors.New("네 자리가 모두 찼어요.")
		}
		if c.ID < 0 || c.ID >= len(rules.Names) {
			c.ID = 0
		}
		base := []rune(name)
		used := map[string]bool{}
		for _, o := range r.seats {
			used[o.Name] = true
		}
		for n := '2'; used[name]; n++ {
			name = string(base[:min(6, len(base))]) + "_" + string(n)
		}
		team := -1
		if r.teams {
			team = 0
			if r.count(0) > r.count(1) {
				team = 1
			}
		}
		var secret [24]byte
		rand.Read(secret[:])
		r.nextKey++
		s = &seat{pilot: pilot{name, c.ID, team}, Key: r.nextKey, token: hex.EncodeToString(secret[:])}
		r.seats = append(r.seats, s)
	default:
		return nil, nil, errors.New("참가 요청을 확인하세요.")
	}
	s.conn = p
	s.disconnected = time.Time{}
	s.seen = now
	if c.Op == "create" {
		go l.run(r)
	}
	r.publish()
	return r, s, nil
}

func (r *room) count(team int) int {
	n := 0
	for _, s := range r.seats {
		if s.Team == team {
			n++
		}
	}
	return n
}

func (r *room) publish() {
	// Encode once for all players. Seat tokens and raw controls are unexported.
	frame := struct {
		Seats []*seat   `json:"seats"`
		Map   int       `json:"map"`
		Teams bool      `json:"teams"`
		Game  *race     `json:"game,omitempty"`
		Ack   [4]uint64 `json:"ack"`
	}{Seats: r.seats, Map: r.course, Teams: r.teams, Game: r.game}
	for i, s := range r.seats {
		frame.Ack[i] = s.seq
	}
	data, err := json.Marshal(frame)
	if err != nil {
		panic(err)
	}
	for _, s := range r.seats {
		if s.conn != nil {
			s.conn.offer(data)
		}
	}
}

func (r *room) handle(s *seat, p *peer, c command, now time.Time) string {
	r.Lock()
	defer r.Unlock()
	if r.closed || s.conn != p {
		return ""
	}
	s.seen = now
	switch c.Op {
	case "input":
		if r.game == nil || c.Seq <= s.seq || c.Seq > 1<<53-1 {
			return ""
		}
		// Complete outstanding fixed steps before applying a newly arrived input.
		r.advance(now)
		c.X = clamp(c.X, 1)
		c.Y = clamp(c.Y, 1)
		s.seq = c.Seq
		s.received = now
		s.control = c.input
	case "team":
		if r.game != nil || !r.teams {
			return ""
		}
		dest := 1 - s.Team
		if r.count(dest) >= 2 {
			return "상대 팀의 두 자리가 이미 찼어요."
		}
		s.Team = dest
		r.publish()
	case "start":
		if r.game != nil {
			return ""
		}
		if r.seats[0] != s {
			return "방장만 출발할 수 있어요."
		}
		if len(r.seats) < 2 {
			return "친구 한 명 이상이 필요해요."
		}
		slots := make([]pilot, len(r.seats))
		for i, o := range r.seats {
			slots[i] = o.pilot
			o.received = now
		}
		r.game = newRace(r.course, r.teams, slots)
		r.start = now
		r.publish()
	case "ping":
	default:
		return "지원하지 않는 요청이에요."
	}
	return ""
}

func (r *room) detach(s *seat, p *peer, left bool) {
	r.Lock()
	defer r.Unlock()
	if s.conn != p {
		return
	}
	s.conn = nil
	s.disconnected = time.Now()
	if left {
		for i, seat := range r.seats {
			if s == seat {
				r.forget(i, s)
				break
			}
		}
		r.prune(s.disconnected)
	}
}

func (s *seat) inputAt(t time.Time) input {
	age := t.Sub(s.received)
	if age > autoAfter || s.left {
		return input{auto: true}
	}
	if age >= neutralAfter {
		return input{}
	}
	return s.control
}

// Count elapsed monotonic time, not timer notifications. A delayed wake-up
// catches up with fixed 1/60 s steps but sends only the latest due frame.
func (r *room) advance(now time.Time) {
	g := r.game
	if g == nil || g.Results != nil {
		return
	}
	elapsed := min(5*time.Minute, now.Sub(r.start))
	target := int(elapsed * hz / time.Second)
	before := g.Tick / snapshotEvery
	for g.Tick < target && g.Results == nil {
		at := r.start.Add(time.Duration(g.Tick) * time.Second / hz)
		var in [4]input
		for i, s := range r.seats {
			in[i] = s.inputAt(at)
		}
		g.tick(in)
	}
	if g.Results != nil {
		r.finished = now
	}
	if g.Tick/snapshotEvery > before || g.Results != nil {
		r.publish()
	}
}

func (s *seat) expired(now time.Time) bool {
	return !s.disconnected.IsZero() && now.Sub(s.disconnected) >= reconnectGrace
}

// A race keeps its slot indexes, not the departing pilot's identity.
func (r *room) forget(i int, s *seat) {
	if s.conn != nil {
		s.conn.cancel()
		s.conn = nil
	}
	s.left = true
	s.token = ""
	s.Name = ""
	s.control = input{}
	if r.game != nil {
		s.Name = "AI " + string(rune('1'+i))
		r.game.Crew[i].Name = s.Name
	}
}

func (r *room) prune(now time.Time) {
	if r.game == nil {
		live := r.seats[:0]
		for i, s := range r.seats {
			if s.left || s.expired(now) || now.Sub(s.seen) >= 45*time.Second {
				r.forget(i, s)
			} else {
				live = append(live, s)
			}
		}
		if len(live) != len(r.seats) {
			clear(r.seats[len(live):])
			r.seats = live
			r.publish()
		}
		r.closed = len(live) == 0 || now.Sub(r.born) >= 30*time.Minute
	} else {
		allLeft := true
		for i, s := range r.seats {
			if !s.left && s.expired(now) {
				r.forget(i, s)
			}
			if !s.left {
				allLeft = false
			}
		}
		r.closed = allLeft || now.Sub(r.start) >= 5*time.Minute || !r.finished.IsZero() && now.Sub(r.finished) >= 2*time.Minute
	}
}

func (l *lobby) run(r *room) {
	timer := time.NewTimer(time.Second / hz)
	defer timer.Stop()
	for {
		select {
		case <-l.ctx.Done():
		case <-timer.C:
		}
		r.Lock()
		now := time.Now()
		r.prune(now)
		if r.closed || l.ctx.Err() != nil {
			r.closed = true
			for i, s := range r.seats {
				r.forget(i, s)
			}
			r.Unlock()
			l.Lock()
			delete(l.rooms, r.code)
			l.Unlock()
			return
		}
		r.advance(now)
		// Anchor the next wake-up to race start, not the previous wake-up.
		// Round fractional nanoseconds up so a timer never targets the last tick.
		wait := time.Second / hz
		if r.game != nil && r.game.Results == nil {
			due := (time.Duration(r.game.Tick+1)*time.Second + hz - 1) / hz
			wait = time.Until(r.start.Add(due))
		}
		r.Unlock()
		timer.Reset(wait)
	}
}
