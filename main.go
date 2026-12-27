package main

import (
	"context"
	"embed"
	"errors"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/jjang-go/cloud-dash/server"
)

//go:embed dist/*.js dist/index.html dist/style.css
var web embed.FS

func mux(ctx context.Context) http.Handler {
	var origins []string
	for _, value := range strings.Split(os.Getenv("GAME_ORIGINS"), ",") {
		if s := strings.TrimSpace(value); s != "" {
			origins = append(origins, s)
		}
	}
	assets, _ := fs.Sub(web, "dist")
	files := http.FileServer(http.FS(assets))
	m := http.NewServeMux()
	m.Handle("GET /ws", server.Handler(ctx, origins, os.Getenv("ALLOW_NULL_ORIGIN") == "1"))
	m.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"ok":true}`))
	})
	m.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-cache")
		files.ServeHTTP(w, r)
	})
	return m
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	host, port := os.Getenv("HOST"), os.Getenv("PORT")
	if host == "" {
		host = "127.0.0.1"
	}
	if port == "" {
		port = "8080"
	}
	addr := net.JoinHostPort(host, port)
	// net/http diagnostics can contain client addresses. Keep only lifecycle logs.
	srv := &http.Server{Addr: addr, Handler: mux(ctx), ErrorLog: log.New(io.Discard, "", 0), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 45 * time.Second, MaxHeaderBytes: 16384}
	done := make(chan struct{})
	go func() {
		<-ctx.Done()
		deadline, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := srv.Shutdown(deadline); err != nil {
			log.Print(err)
		}
		close(done)
	}()
	log.Printf("Cloud Dash listening on %s", addr)
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
	<-done
}
