package server

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"os"
	"slices"
	"sync"
	"testing"
	"time"

	"github.com/coder/websocket"
)

// Exercise real HTTP Upgrade and WebSocket framing without binding a TCP port.
type memoryListener struct {
	ch   chan net.Conn
	done chan struct{}
}

func (l memoryListener) Addr() net.Addr { return &net.TCPAddr{} }
func (l memoryListener) Accept() (net.Conn, error) {
	select {
	case c := <-l.ch:
		return c, nil
	case <-l.done:
		return nil, net.ErrClosed
	}
}

func (l memoryListener) Close() error { close(l.done); return nil }
func (l memoryListener) dial(ctx context.Context, _, _ string) (net.Conn, error) {
	a, b := net.Pipe()
	select {
	case l.ch <- a:
		return b, nil
	case <-ctx.Done():
		a.Close()
		b.Close()
		return nil, ctx.Err()
	}
}

func TestWebSocket(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	l := memoryListener{make(chan net.Conn), make(chan struct{})}
	srv := http.Server{Handler: Handler(ctx, nil, false)}
	go srv.Serve(l)
	defer srv.Close()
	client := &http.Client{Transport: &http.Transport{DialContext: l.dial}}
	dial := func(origin string) (*websocket.Conn, error) {
		c, _, err := websocket.Dial(ctx, "ws://game.test/ws", &websocket.DialOptions{HTTPClient: client, HTTPHeader: http.Header{"Origin": []string{origin}}})
		return c, err
	}
	if c, err := dial("https://unexpected.test"); err == nil {
		c.CloseNow()
		t.Fatal("origin allowed")
	}
	open := func() *websocket.Conn {
		c, err := dial("https://game.test")
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.CloseNow() })
		return c
	}
	write := func(c *websocket.Conn, v any) {
		b, _ := json.Marshal(v)
		if err := c.Write(ctx, websocket.MessageText, b); err != nil {
			t.Fatal(err)
		}
	}
	type message struct {
		Op, Code, Token string
		Key             int
		Game            *race
		Seats           []pilot
		Ack             [4]uint64
	}
	receive := func(c *websocket.Conn) message {
		_, b, err := c.Read(ctx)
		if err != nil {
			t.Fatal(err)
		}
		var m message
		if err = json.Unmarshal(b, &m); err != nil {
			t.Fatal(err)
		}
		return m
	}
	invalid := open()
	write(invalid, command{Op: "create", Name: "abc@example.com"})
	if reject := receive(invalid); reject.Op != "reject" || reject.Token != "" || reject.Code != "" {
		t.Fatal("invalid guest received a session")
	}
	a, b := open(), open()
	write(a, command{Op: "create", Name: "하늘", ID: 9, Teams: true, Map: 3})
	host := receive(a)
	if host.Op != "welcome" || len(host.Code) != 6 || host.Token == "" {
		t.Fatal("bad welcome")
	}
	if lobby := receive(a); len(lobby.Seats) != 1 || lobby.Seats[0].Name != "하늘" || lobby.Seats[0].ID != 9 {
		t.Fatal("no lobby")
	}
	write(b, command{Op: "join", Name: "구름", ID: 7, Code: host.Code})
	guest := receive(b)
	if guest.Token == host.Token || len(receive(b).Seats) != 2 || len(receive(a).Seats) != 2 {
		t.Fatal("bad join")
	}
	write(a, command{Op: "start"})
	for _, c := range []*websocket.Conn{a, b} {
		if f := receive(c); f.Game == nil || f.Game.Map != 3 || !f.Game.Teams || f.Game.Crew[0].ID != 9 || f.Game.Crew[1].ID != 7 {
			t.Fatal("missing start")
		}
	}
	write(a, command{Op: "input", Seq: 1, input: input{X: 1}})
	for f := receive(a); ; f = receive(a) {
		if f.Game.Tick >= 3 && f.Ack[0] == 1 {
			break
		}
	}
	b.CloseNow()
	c := open()
	write(c, command{Op: "resume", Code: host.Code, Token: guest.Token})
	if m := receive(c); m.Key != guest.Key || m.Token != guest.Token {
		t.Fatal("resume failed")
	}
	if m := receive(c); m.Game == nil || m.Game.Tick < 3 || m.Game.Crew[1].ID != 7 {
		t.Fatal("lost progress")
	}
	write(c, command{Op: "leave"})
	write(a, command{Op: "leave"})
}

// Run with CLOUD_DASH_LONG_TEST=1. Keeps wall time and the full transport path,
// including 30 Hz clients and 30 Hz state frames, but excludes WAN latency.
func TestLiveRace(t *testing.T) {
	if os.Getenv("CLOUD_DASH_LONG_TEST") != "1" {
		t.Skip("enable the full-length WebSocket run")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 100*time.Second)
	defer cancel()
	l := memoryListener{make(chan net.Conn), make(chan struct{})}
	srv := http.Server{Handler: Handler(ctx, nil, false)}
	go srv.Serve(l)
	defer srv.Close()
	client := &http.Client{Transport: &http.Transport{DialContext: l.dial}}
	var peers [4]*websocket.Conn
	var code string
	for i := range peers {
		c, _, err := websocket.Dial(ctx, "ws://game.test/ws", &websocket.DialOptions{HTTPClient: client})
		if err != nil {
			t.Fatal(err)
		}
		peers[i] = c
		defer c.CloseNow()
		op := "join"
		if i == 0 {
			op = "create"
		}
		cmd, _ := json.Marshal(command{Op: op, Name: rules.Names[i+6], ID: i + 6, Code: code, Teams: true})
		if err = send(ctx, c, cmd); err != nil {
			t.Fatal(err)
		}
		_, msg, err := c.Read(ctx)
		if err != nil {
			t.Fatal(err)
		}
		var w struct{ Code string }
		if err = json.Unmarshal(msg, &w); err != nil || w.Code == "" {
			t.Fatal("missing welcome", err)
		}
		code = w.Code
	}
	type report struct {
		frames, bytes, maxGap int
		feedback              []time.Duration
		result                string
		err                   error
	}
	done := make(chan report, 4)
	for i, c := range peers {
		var sent sync.Map
		go func() {
			var stats report
			defer func() { done <- stats }()
			last := 0
			var acknowledged uint64
			for {
				_, msg, err := c.Read(ctx)
				if err != nil {
					stats.err = err
					return
				}
				var f struct {
					Game *race
					Ack  [4]uint64
				}
				if err = json.Unmarshal(msg, &f); err != nil {
					stats.err = err
					return
				}
				if f.Game == nil {
					continue
				}
				// Cumulative ACK confirms receipt, not that every intermediate input
				// was simulated. The newest control state supersedes older inputs.
				arrival := time.Now()
				for acknowledged < f.Ack[i] {
					acknowledged++
					if when, ok := sent.LoadAndDelete(acknowledged); ok {
						stats.feedback = append(stats.feedback, arrival.Sub(when.(time.Time)))
					}
				}
				stats.frames++
				stats.bytes += len(msg)
				stats.maxGap = max(stats.maxGap, f.Game.Tick-last)
				last = f.Game.Tick
				if f.Game.Results != nil {
					b, _ := json.Marshal(f.Game.Results)
					stats.result = string(b)
					return
				}
			}
		}()
		go func() {
			timer := time.NewTicker(time.Second / 30)
			defer timer.Stop()
			for n := uint64(1); ; n++ {
				select {
				case <-ctx.Done():
					return
				case <-timer.C:
				}
				b, _ := json.Marshal(command{Op: "input", Seq: n, input: input{Boost: i%2 == 0, Fire: n / 30}})
				sent.Store(n, time.Now())
				if send(ctx, c, b) != nil {
					return
				}
			}
		}()
	}
	start := time.Now()
	if err := send(ctx, peers[0], []byte(`{"op":"start"}`)); err != nil {
		t.Fatal(err)
	}
	var first string
	for range peers {
		r := <-done
		if r.err != nil {
			t.Fatal(r.err)
		}
		if first == "" {
			first = r.result
		}
		elapsed := time.Since(start).Seconds()
		fps := float64(r.frames) / elapsed
		t.Logf("%.2fs, %.2f frames/s, %.1f KiB/s payload, largest tick gap %d", elapsed, fps, float64(r.bytes)/elapsed/1024, r.maxGap)
		if len(r.feedback) < 1000 {
			t.Fatal("insufficient acknowledged inputs")
		}
		slices.Sort(r.feedback)
		t.Logf("cumulative input ACK (in-memory) p50=%s p95=%s p99=%s", r.feedback[len(r.feedback)/2], r.feedback[len(r.feedback)*95/100], r.feedback[len(r.feedback)*99/100])
		if first != r.result || fps < 27 || fps > 31 || elapsed < 40 {
			t.Fatal("unexpected results or clock")
		}
	}
}
