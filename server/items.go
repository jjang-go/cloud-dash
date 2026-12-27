package server

import (
	"math"
	"sort"
)

type warning struct {
	Kind      string  `json:"kind"`
	Axis      string  `json:"axis"`
	Origin    float64 `json:"origin"`
	Time      float64 `json:"time"`
	source    int
	avoid     bool
	reflected bool
}

func (p *racer) tell(s string) { p.Note = s; p.TTL = 1.2 }
func (p *racer) charge(n float64) {
	p.burst += max(0, p.Energy+n-100) / 29
	p.Energy = min(100, p.Energy+n)
}

func (p *racer) block() {
	p.Actions++
	p.Ward = 0
	p.Warning = nil
	p.Slow = 0
	p.Blackout = 0
	p.Mini = 0
	p.Frost = 0
	p.Lift = 0
	p.safe = 3.2
	p.charge(35)
	p.tell("순풍으로 전환! 부스터 +35")
}

func (g *race) reflect(p *racer, w *warning) {
	p.Mirror = 0
	p.Warning = nil
	p.safe = 1.4
	p.Actions++
	if w.reflected {
		p.tell("반사를 막았어요!")
		return
	}
	g.warn(g.Crew[w.source], w.Kind, p, true)
	p.tell("거울 구름이 방해를 돌려보냈어요!")
}

func (g *race) warn(p *racer, kind string, source *racer, reflected bool) bool {
	if p.Place > 0 || p.Warning != nil || p.safe > 0 || p == source || g.Teams && p.Team == source.Team {
		return false
	}
	if p.Ward > 0 {
		p.block()
		return false
	}
	w := &warning{Kind: kind, source: source.Slot, reflected: reflected, Time: 1.12}
	if p.Mirror > 0 {
		g.reflect(p, w)
		return false
	}
	if kind == "rain" {
		w.Axis = "x"
		w.Origin = p.X
		w.Time = 1.55
	}
	if kind == "wake" {
		w.Axis = "y"
		w.Origin = p.Y
		w.Time = 1.55
	}
	w.avoid = g.random() < .31
	p.Warning = w
	return true
}

func itemName(id string) string {
	for _, it := range rules.Items {
		if it.ID == id {
			return it.Name
		}
	}
	return ""
}

func (g *race) resolve(p *racer, w *warning) {
	p.Warning = nil
	if w.Axis == "x" && math.Abs(p.X-w.Origin) >= 5 || w.Axis == "y" && math.Abs(p.Y-w.Origin) >= 4 {
		p.Actions++
		p.tell("기류를 피했어요!")
		return
	}
	p.Weather = w.Kind
	p.safe = 4.3
	switch w.Kind {
	case "eclipse":
		p.Blackout = 2.6
	case "mini":
		p.Mini = 4
	case "frost":
		p.Frost = 3
	case "lift":
		p.Lift = 1.6
	case "rain":
		p.Slow = 2
	case "wake":
		p.Slow = 1.6
	}
	source := g.Crew[w.source]
	source.Actions++
	name := itemName(w.Kind)
	source.tell(name + " · 방해 성공!")
	p.tell(name + " 영향권!")
}

func (g *race) fire(p *racer) {
	if p.Item == "" || p.Place > 0 || g.Countdown > 0 {
		return
	}
	k := p.Item
	p.Item = ""
	p.Uses++
	p.tell(itemName(k) + " 발동!")
	switch k {
	case "feather":
		if p.Warning != nil || p.Slow+p.Frost+p.Lift+p.Blackout+p.Mini > 0 {
			p.block()
		} else {
			p.Ward = 5
		}
	case "mirror":
		if p.Warning != nil {
			g.reflect(p, p.Warning)
		} else {
			p.Mirror = 4
		}
	case "sun":
		p.charge(70)
	case "comet":
		p.Comet += 4
	default:
		targets := make([]*racer, 0, 3)
		for _, other := range g.Crew {
			if other == p || other.Place > 0 || g.Teams && other.Team == p.Team {
				continue
			}
			if (k == "rain" || k == "lift") && other.Rank >= p.Rank {
				continue
			}
			if (k == "frost" || k == "wake") && other.Rank <= p.Rank {
				continue
			}
			targets = append(targets, other)
		}
		if len(targets) == 0 {
			p.charge(35)
			p.tell("대상이 없어 부스터 +35")
			return
		}
		if k != "mini" && k != "eclipse" {
			sort.Slice(targets, func(i, j int) bool {
				return math.Abs(float64(targets[i].Rank-p.Rank)) < math.Abs(float64(targets[j].Rank-p.Rank))
			})
		}
		if k == "rain" || k == "frost" {
			targets = targets[:1]
		}
		hit := false
		for _, o := range targets {
			if g.warn(o, k, p, false) {
				hit = true
			}
		}
		if !hit {
			p.tell("상대가 기류를 막았어요")
		}
	}
}

func (g *race) cross(p *racer) {
	a, d := g.nearest(p)
	scale := 1.0
	if p.Mini > 0 {
		scale = .65
	}
	p.Next++
	if d > 4.95*scale {
		p.Passed = "miss"
		p.Combo = 0
		return
	}
	p.Passed = a.kind
	p.Hits++
	p.Combo++
	p.kick = .46
	if p.Combo%4 == 0 {
		p.Chains++
	}
	if d <= 2.3*scale {
		p.Center++
	}
	p.Energy = min(100, p.Energy+19)
	if a.kind == "item" && p.Item == "" {
		n := g.random() * 100
		for _, it := range rules.Items {
			n -= float64(it.Odds[p.Rank-1])
			if n < 0 {
				p.Item = it.ID
				p.delay = .9 + g.random()*1.35
				p.tell(it.Name + " · " + it.Tip)
				p.TTL = 1.48
				break
			}
		}
	}
	if a.kind == "turbo" {
		p.burst = max(p.burst, 1.68)
		p.tell("가속 기류 진입!")
	}
}

type score struct {
	Slot      int     `json:"slot"`
	Team      int     `json:"team"`
	Time      float64 `json:"time"`
	Place     int     `json:"place"`
	Hits      int     `json:"hits"`
	Arrival   int     `json:"arrival"`
	Rings     int     `json:"rings"`
	Precision int     `json:"precision"`
	Streak    int     `json:"streak"`
	Tactics   int     `json:"tactics"`
	Total     int     `json:"total"`
}

type result struct {
	Rows   []score `json:"rows"`
	Scores [2]int  `json:"scores"`
	Winner *int    `json:"winner"`
}

func (g *race) podium() *result {
	r := new(result)
	var rings [2]int
	winner := 0
	for _, p := range g.Crew {
		s := score{Slot: p.Slot, Team: p.Team, Time: p.Time, Place: p.Place, Hits: p.Hits, Arrival: [5]int{0, 500, 400, 320, 250}[p.Place], Rings: p.Hits * 10, Precision: p.Center * 3, Streak: p.Chains * 10, Tactics: min(6, p.Actions) * 10}
		s.Total = s.Arrival + s.Rings + s.Precision + s.Streak + s.Tactics
		r.Rows = append(r.Rows, s)
		if g.Teams {
			r.Scores[p.Team] += s.Total
			rings[p.Team] += s.Hits
			if p.Place == 1 {
				winner = p.Team
			}
		}
	}
	sort.Slice(r.Rows, func(i, j int) bool {
		a, b := r.Rows[i], r.Rows[j]
		if a.Total != b.Total {
			return a.Total > b.Total
		}
		if a.Hits != b.Hits {
			return a.Hits > b.Hits
		}
		return a.Place < b.Place
	})
	if g.Teams {
		for _, pair := range [][2]int{r.Scores, rings} {
			if pair[0] != pair[1] {
				winner = 0
				if pair[1] > pair[0] {
					winner = 1
				}
				break
			}
		}
		r.Winner = &winner
	}
	return r
}
