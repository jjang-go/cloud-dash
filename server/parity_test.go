package server

import (
	"encoding/json"
	"math"
	"os/exec"
	"testing"
)

func TestOfflineParity(t *testing.T) {
	if _, err := exec.LookPath("node"); err != nil {
		t.Skip("Node required for offline comparison")
	}
	raw, err := exec.Command("node", "../test/reference.cjs").Output()
	if err != nil {
		t.Fatal(err)
	}
	var runs []struct {
		Map         int
		Teams       bool
		Checkpoints []struct {
			Tick int
			Crew [4][8]float64
		}
		Results *result
	}
	if err = json.Unmarshal(raw, &runs); err != nil || len(runs) != 8 {
		t.Fatal("bad reference", err)
	}
	for _, run := range runs {
		a, b := -1, -1
		if run.Teams {
			a = 0
			b = 1
		}
		g := newRace(run.Map, run.Teams, []pilot{{rules.Names[0], 0, a}, {rules.Names[1], 1, b}})
		seed := uint32(43210 + run.Map)
		g.random = func() float64 { seed = seed*1664525 + 1013904223; return float64(seed) / 4294967296 }
		for _, f := range run.Checkpoints {
			for tick := g.Tick + 1; tick <= f.Tick; tick++ {
				x := .65
				if tick%200 >= 100 {
					x = -.65
				}
				g.tick([4]input{{X: x, Boost: tick%100 < 45, Fire: uint64(tick / 64)}, {auto: true}})
			}
			for i, p := range g.Crew {
				got := [8]float64{p.X, p.Y, p.Z, float64(p.Hits), float64(p.Rank), float64(p.Uses), float64(p.Actions), float64(p.Place)}
				for j, v := range got {
					if math.Abs(v-f.Crew[i][j]) > 1e-6 {
						t.Fatalf("map=%d team=%v tick=%d slot=%d got %v, want %v", run.Map, run.Teams, f.Tick, i, got, f.Crew[i])
					}
				}
			}
		}
		if g.Results == nil || run.Results == nil || g.Results.Scores != run.Results.Scores || run.Teams && *g.Results.Winner != *run.Results.Winner {
			t.Fatal("team results differ")
		}
		for i, s := range g.Results.Rows {
			want := run.Results.Rows[i]
			if s.Total != want.Total || s.Slot != want.Slot || math.Abs(s.Time-want.Time) > 1e-6 {
				t.Fatal("podium mismatch", s, want)
			}
		}
	}
}
