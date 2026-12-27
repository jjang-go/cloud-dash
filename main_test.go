package main

import (
	"context"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestHTTP(t *testing.T) {
	h := mux(context.Background())
	for _, row := range []struct {
		path     string
		status   int
		contains string
	}{
		{"/", 200, "친구와 비행"}, {"/online.js", 200, "new WebSocket"}, {"/health", 200, `"ok":true`},
		{"/server/rules.json", 404, ""}, {"/go.mod", 404, ""}, {"/ws", 426, ""},
	} {
		req := httptest.NewRequest("GET", row.path, nil)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != row.status || !strings.Contains(w.Body.String(), row.contains) {
			t.Errorf("%s: %d", row.path, w.Code)
		}
		if row.path == "/" && strings.Contains(w.Body.String(), "서버 주소") {
			t.Fatal("server address prompt")
		}
	}
}
