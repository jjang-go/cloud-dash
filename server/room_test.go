package server

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func testPeer() *peer { return &peer{latest: make(chan []byte, 1), cancel: func() {}} }
func testRoom(now time.Time) *room {
	r := &room{code: "ABCDEF", teams: true, born: now}
	for i := 0; i < 2; i++ {
		r.seats = append(r.seats, &seat{pilot: pilot{rules.Names[i], i, i}, Key: i + 1, conn: testPeer(), seen: now})
	}
	return r
}

func TestServerClock(t *testing.T) {
	start := time.Now()
	r := testRoom(start)
	p, q := r.seats[0], r.seats[1]
	if r.handle(q, q.conn, command{Op: "start"}, start) == "" {
		t.Fatal("non-host started")
	}
	r.handle(q, q.conn, command{Op: "team"}, start)
	r.handle(p, p.conn, command{Op: "start"}, start)
	r.handle(q, q.conn, command{Op: "team"}, start)
	g := r.game
	if g.Crew[1].Team != 0 || g.Crew[2].Team != 1 || g.Crew[3].Team != 1 {
		t.Fatal("roster changed after start")
	}
	for _, ms := range []int{0, 16, 17, 100, 500, 1000, 2999, 3000, 4000, 10000} {
		now := start.Add(time.Duration(ms) * time.Millisecond)
		r.advance(now)
		r.advance(now)
		if g.Tick != ms*hz/1000 || g.Done != 0 {
			t.Fatalf("%d ms, tick %d", ms, g.Tick)
		}
		if ms == 3000 && g.Countdown != 0 || ms == 4000 && (g.Elapsed < .999 || g.Elapsed > 1.001) {
			t.Fatal("wrong clock")
		}
	}
	r.advance(start.Add(95 * time.Second))
	if g.Done != 4 || g.Results == nil {
		t.Fatal("finish missing")
	}
	for _, s := range r.seats {
		if len(s.conn.latest) != 1 {
			t.Fatal("backlog")
		}
		var frame struct{ Game race }
		if err := json.Unmarshal(<-s.conn.latest, &frame); err != nil || frame.Game.Results == nil {
			t.Fatal("final frame dropped", err)
		}
	}
	r.prune(start.Add(220 * time.Second))
	if !r.closed {
		t.Fatal("finished room not reclaimed")
	}
}

func TestInputAndReconnect(t *testing.T) {
	now := time.Now()
	r := testRoom(now)
	p := r.seats[0]
	r.handle(p, p.conn, command{Op: "start"}, now)
	now = now.Add(3 * time.Second)
	r.handle(p, p.conn, command{Op: "input", Seq: 2, input: input{X: 99, Y: -12, Boost: true}}, now)
	r.handle(p, p.conn, command{Op: "input", Seq: 1}, now.Add(100*time.Millisecond))
	if p.control.X != 1 || p.control.Y != -1 || !p.control.Boost {
		t.Fatal("invalid axis or stale input")
	}
	if p.inputAt(now.Add(neutralAfter)) != (input{}) || p.inputAt(now.Add(autoAfter)).auto || !p.inputAt(now.Add(autoAfter+1)).auto {
		t.Fatal("timeout mismatch")
	}
	l := lobby{rooms: map[string]*room{r.code: r}}
	old := p.conn
	p.token = "secret"
	if _, _, err := l.enter(command{Op: "resume", Code: r.code, Token: "wrong"}, testPeer()); err == nil {
		t.Fatal("invalid token accepted")
	}
	_, s, err := l.enter(command{Op: "resume", Code: r.code, Token: p.token}, testPeer())
	if err != nil || s != p {
		t.Fatal("resume failed", err)
	}
	if strings.Contains(string(<-p.conn.latest), p.token) {
		t.Fatal("token exposed")
	}
	r.detach(p, old, true)
	r.handle(p, old, command{Op: "input", Seq: 4}, now)
	if p.seq != 2 || p.left {
		t.Fatal("old socket changed seat")
	}
	r.handle(p, p.conn, command{Op: "input", Seq: 3, input: input{X: -1}}, now.Add(3*time.Second))
	if p.inputAt(now.Add(3*time.Second)).X != -1 {
		t.Fatal("manual control not restored")
	}
}

func TestRoomLifecycle(t *testing.T) {
	now := time.Now()
	r := testRoom(now)
	l := lobby{rooms: map[string]*room{r.code: r}}
	for i := 0; i < 2; i++ {
		_, s, err := l.enter(command{Op: "join", Code: r.code, Name: "하늘123456"}, testPeer())
		if err != nil || len([]rune(s.Name)) > 8 || strings.Contains(s.Name, "<") {
			t.Fatal("invalid name")
		}
	}
	if _, _, err := l.enter(command{Op: "join", Code: r.code, Name: "guest"}, testPeer()); err == nil {
		t.Fatal("over capacity")
	}
	if r.handle(r.seats[1], r.seats[1].conn, command{Op: "team"}, now) == "" {
		t.Fatal("overfull team")
	}
	next := r.seats[1]
	r.detach(r.seats[0], r.seats[0].conn, true)
	if r.seats[0] != next {
		t.Fatal("host migration failed")
	}
	r.prune(now.Add(time.Minute))
	if !r.closed {
		t.Fatal("idle lobby not removed")
	}
}

func TestSnapshotRate(t *testing.T) {
	start := time.Now()
	r := testRoom(start)
	p := r.seats[0]
	r.handle(p, p.conn, command{Op: "start"}, start)
	<-p.conn.latest
	count := 0
	for i := 1; i <= 1000; i++ {
		r.advance(start.Add(time.Duration(i) * time.Millisecond))
		select {
		case <-p.conn.latest:
			count++
		default:
		}
	}
	if count != 30 || r.game.Tick != 60 {
		t.Fatal(count, r.game.Tick)
	}
}

func BenchmarkRoomTick(b *testing.B) {
	start := time.Now()
	r := testRoom(start)
	for i := 2; i < 4; i++ {
		r.seats = append(r.seats, &seat{pilot: pilot{rules.Names[i], i, i % 2}, conn: testPeer()})
	}
	p := r.seats[0]
	r.handle(p, p.conn, command{Op: "start"}, start)
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		if r.game.Results != nil {
			r.game = nil
			r.handle(p, p.conn, command{Op: "start"}, start)
		}
		r.advance(start.Add(time.Duration(r.game.Tick+1)*time.Second/hz + 1))
	}
}

func TestNicknameRequiredBeforeAllocation(t *testing.T) {
	l := lobby{rooms: make(map[string]*room)}
	for _, name := range []string{"", "   ", "<script>", "인사!", "01012345678", "a@b.com", "a\nb"} {
		if _, _, err := l.enter(command{Op: "create", Name: name}, testPeer()); err == nil || len(l.rooms) > 0 {
			t.Fatal("invalid nickname allocated a room")
		}
	}
}
func TestForgetGuest(t *testing.T) {
	for _, raceStarted := range []bool{false, true} {
		for _, leave := range []bool{false, true} {
			now := time.Now()
			r := testRoom(now)
			a, b := r.seats[0], r.seats[1]
			a.Name = "BlueJay"
			a.token = "test-seat-token"
			if raceStarted {
				r.handle(a, a.conn, command{Op: "start"}, now)
			}
			r.detach(a, a.conn, leave)
			if !leave {
				r.prune(a.disconnected.Add(reconnectGrace - time.Millisecond))
				if a.Name != "BlueJay" || a.token == "" {
					t.Fatal("identity lost before recovery deadline")
				}
				r.prune(a.disconnected.Add(reconnectGrace))
			}
			if a.token != "" || !a.left || a.Name == "BlueJay" {
				t.Fatal("retained guest")
			}
			if raceStarted {
				if r.game.Crew[0].Name != "AI 1" || !a.inputAt(now).auto {
					t.Fatal("AI replacement missing")
				}
			} else if len(r.seats) != 1 || r.seats[0] != b || r.seats[:2][1] != nil {
				t.Fatal("stale seat retained")
			}
			r.publish()
			frame := string(<-b.conn.latest)
			if strings.Contains(frame, "BlueJay") || strings.Contains(frame, "test-seat-token") {
				t.Fatal("guest in broadcast")
			}
			l := lobby{rooms: map[string]*room{r.code: r}}
			if _, _, err := l.enter(command{Op: "resume", Code: r.code, Token: "test-seat-token"}, testPeer()); err == nil {
				t.Fatal("expired token accepted")
			}
			r.detach(b, b.conn, true)
			if !r.closed {
				t.Fatal("empty room retained")
			}
		}
	}
}

func TestPilotRoster(t *testing.T) {
	if len(rules.Names) != 10 {
		t.Fatal("unexpected pilot count")
	}
	for id := -1; id <= len(rules.Names); id++ {
		r := testRoom(time.Now())
		l := lobby{rooms: map[string]*room{r.code: r}}
		_, s, err := l.enter(command{Op: "join", Code: r.code, Name: "Guest", ID: id}, testPeer())
		want := id
		if id < 0 || id >= len(rules.Names) {
			want = 0
		}
		if err != nil || s.ID != want || s.Name != "Guest" {
			t.Fatalf("pilot %d got %+v, %v", id, s, err)
		}
		g := newRace(0, false, []pilot{s.pilot})
		for i, p := range g.Crew {
			if p.ID != (want+i)%len(rules.Names) || (p.Bot && p.Name != rules.Names[p.ID]) {
				t.Fatalf("wrong pilot at slot %d for %d", i, id)
			}
		}
	}
}
