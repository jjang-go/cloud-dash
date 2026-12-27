package server

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/coder/websocket"
)

// Handler owns a process-local room registry. Cancellation also stops hijacked
// sockets, which net/http.Server.Shutdown does not manage.
func Handler(ctx context.Context, origins []string, allowNull bool) http.Handler {
	l := &lobby{rooms: make(map[string]*room), ctx: ctx}
	limit := make(chan struct{}, maxRooms*4+64)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case limit <- struct{}{}:
			defer func() { <-limit }()
		default:
			http.Error(w, "busy", 503)
			return
		}
		if allowNull && r.Header.Get("Origin") == "null" {
			r = r.Clone(r.Context())
			r.Header.Del("Origin")
		}
		conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: origins})
		if err != nil {
			return
		}
		defer conn.CloseNow()
		conn.SetReadLimit(2048)
		l.play(conn)
	})
}

func read(ctx context.Context, conn *websocket.Conn, wait time.Duration) (command, bool) {
	ctx, cancel := context.WithTimeout(ctx, wait)
	defer cancel()
	typ, b, err := conn.Read(ctx)
	var c command
	ok := err == nil && typ == websocket.MessageText && json.Unmarshal(b, &c) == nil
	return c, ok
}

func send(ctx context.Context, conn *websocket.Conn, b []byte) error {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	return conn.Write(ctx, websocket.MessageText, b)
}

func (l *lobby) play(conn *websocket.Conn) {
	ctx, cancel := context.WithCancel(l.ctx)
	defer cancel()
	p := &peer{latest: make(chan []byte, 1), cancel: cancel}
	first, ok := read(ctx, conn, 5*time.Second)
	if !ok {
		return
	}
	r, s, err := l.enter(first, p)
	if err != nil {
		b, _ := json.Marshal(map[string]string{"error": err.Error(), "op": "reject"})
		send(ctx, conn, b)
		return
	}
	left := false
	defer func() { r.detach(s, p, left) }()
	r.Lock()
	welcome, _ := json.Marshal(map[string]any{"op": "welcome", "code": r.code, "token": s.token, "key": s.Key})
	r.Unlock()
	first = command{}
	if send(ctx, conn, welcome) != nil {
		return
	}
	go func() {
		defer cancel()
		for {
			select {
			case <-ctx.Done():
				return
			case b := <-p.latest:
				if send(ctx, conn, b) != nil {
					return
				}
			}
		}
	}()
	// Token bucket applies to every inbound message, including heartbeat frames.
	last, budget := time.Now(), 90.0
	for {
		c, ok := read(ctx, conn, 9*time.Second)
		if !ok {
			return
		}
		now := time.Now()
		budget = min(90, budget+now.Sub(last).Seconds()*75) - 1
		last = now
		if budget < 0 {
			return
		}
		if c.Op == "leave" {
			left = true
			return
		}
		if msg := r.handle(s, p, c, now); msg != "" {
			b, _ := json.Marshal(map[string]string{"op": "error", "error": msg})
			if send(ctx, conn, b) != nil {
				return
			}
		} else if c.Op == "ping" {
			if send(ctx, conn, []byte(`{"op":"pong"}`)) != nil {
				return
			}
		}
	}
}
