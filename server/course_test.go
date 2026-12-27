package server

import (
	"math"
	"testing"
)

func TestTimedCourse(t *testing.T) {
	for m, r := range rules.Routes {
		if len(r.Moving) == 0 || len(r.Bumpers) == 0 {
			t.Fatalf("map %d has no motion", m)
		}
		for _, lap := range []int{0, 24} {
			for j, motion := range r.Moving {
				g := newRace(m, false, []pilot{{"guest", 9, -1}})
				p := g.Crew[0]
				p.Next = j + lap
				g.Elapsed = 13
				a := g.gate(p.Next, false, g.Elapsed)
				b := g.gate(p.Next, false, g.Elapsed+math.Pi/motion[2]/2)
				if a == b {
					t.Fatal("stationary ring")
				}
				p.X, p.Y = a.x, a.y
				g.cross(p)
				if p.Center != 1 {
					t.Fatal("moving target missed")
				}
			}
			for _, spec := range r.Bumpers {
				i := int(spec[0]) + lap
				for _, hit := range []bool{false, true} {
					g := newRace(m, false, []pilot{{"guest", 9, -1}})
					g.Tick = 3 * hz
					g.Elapsed = 12
					p := g.Crew[0]
					p.X, p.Y, _ = g.bumper(i, g.Elapsed)
					if !hit {
						p.Y = -math.Copysign(10, p.Y)
					}
					p.Combo, p.V, p.Z, p.Next = 3, 49, (float64(i)+.5)*r.Step-.25, i+1
					g.tick([4]input{{Boost: true}})
					if (p.Impact == .95) != hit || (p.Combo == 0) != hit || p.Boost == hit {
						t.Fatalf("map %d interval %d hit=%v", m, i, hit)
					}
					g.tick([4]input{{Boost: true}})
					if p.Impact >= .95 || (p.V < 49) != hit {
						t.Fatal("invalid impact duration or speed")
					}
				}
			}
		}
	}
}
