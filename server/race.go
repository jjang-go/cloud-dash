package server

import (
	_ "embed"
	"encoding/json"
	"math"
	"math/rand/v2"
	"sort"
)

const hz = 60
const dt = 1.0 / hz

//go:embed rules.json
var ruleData []byte

type route struct {
	Step        float64
	Line        [24][2]float64
	Fork, Fork2 int
	Moving      map[int][3]float64
	Bumpers     [][6]float64
}

type item struct {
	ID, Name, Tip string
	Odds          [4]int
}

var rules struct {
	Names  []string
	Routes []route
	Items  []item
}

func init() {
	if err := json.Unmarshal(ruleData, &rules); err != nil {
		panic(err)
	}
}

type pilot struct {
	Name string `json:"name"`
	ID   int    `json:"id"`
	Team int    `json:"team"`
}

type input struct {
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	Boost bool    `json:"boost"`
	Fire  uint64  `json:"fire"`
	auto  bool
}

type racer struct {
	pilot
	Slot                     int      `json:"slot"`
	Bot                      bool     `json:"bot"`
	X                        float64  `json:"x"`
	Y                        float64  `json:"y"`
	Z                        float64  `json:"z"`
	DX                       float64  `json:"dx"`
	DY                       float64  `json:"dy"`
	V                        float64  `json:"v"`
	Energy                   float64  `json:"energy"`
	Boost                    bool     `json:"boost"`
	Ward                     float64  `json:"ward,omitempty"`
	Mirror                   float64  `json:"mirror,omitempty"`
	Comet                    float64  `json:"comet,omitempty"`
	Frost                    float64  `json:"frost,omitempty"`
	Lift                     float64  `json:"lift,omitempty"`
	Mini                     float64  `json:"mini,omitempty"`
	Impact                   float64  `json:"impact,omitempty"`
	Slow                     float64  `json:"slow,omitempty"`
	Blackout                 float64  `json:"blackout,omitempty"`
	Item                     string   `json:"item"`
	Warning                  *warning `json:"warning,omitempty"`
	Weather                  string   `json:"weather,omitempty"`
	Rank                     int      `json:"rank"`
	Place                    int      `json:"place"`
	Time                     float64  `json:"time"`
	Next                     int      `json:"next"`
	Hits                     int      `json:"hits"`
	Center                   int      `json:"center"`
	Combo                    int      `json:"combo"`
	Chains                   int      `json:"chains"`
	Uses                     int      `json:"uses"`
	Actions                  int      `json:"actions"`
	Note                     string   `json:"note,omitempty"`
	TTL                      float64  `json:"ttl,omitempty"`
	Passed                   string   `json:"passed,omitempty"`
	safe, delay, burst, kick float64
	fireID                   uint64
}

type race struct {
	Map       int       `json:"map"`
	Teams     bool      `json:"teams"`
	Crew      [4]*racer `json:"crew"`
	Elapsed   float64   `json:"elapsed"`
	Countdown float64   `json:"countdown"`
	Done      int       `json:"done"`
	Results   *result   `json:"results,omitempty"`
	Tick      int       `json:"tick"`
	route     `json:"-"`
	random    func() float64
}

func newRace(m int, teams bool, slots []pilot) *race {
	g := &race{Map: m, Teams: teams, Countdown: 3, route: rules.Routes[m], random: rand.Float64}
	blue := 0
	for i := range g.Crew {
		bot := i >= len(slots)
		var p pilot
		if bot {
			id := (slots[0].ID + i) % len(rules.Names)
			p = pilot{rules.Names[id], id, -1}
			if teams {
				p.Team = 0
				if blue > i-blue {
					p.Team = 1
				}
			}
		} else {
			p = slots[i]
		}
		if p.Team == 0 {
			blue++
		}
		g.Crew[i] = &racer{pilot: p, Slot: i, Bot: bot, Rank: i + 1, X: [4]float64{-3, 3, -8, 8}[i], Energy: 50, Next: 1}
	}
	return g
}

type gate struct {
	x, y float64
	kind string
}

func (r *route) bumper(i int, t float64) (x, y float64, ok bool) {
	if i < 0 || i >= 48 {
		return
	}
	for _, spec := range r.Bumpers {
		if int(spec[0]) != i%24 {
			continue
		}
		phase := t*spec[5] + float64(i)
		x = spec[1] + spec[3]*math.Sin(phase)
		y = spec[2] + spec[4]*math.Cos(phase)
		if i >= 24 {
			x, y = -x, -y
		}
		return x, y, true
	}
	return
}

func (r *route) gate(i int, alt bool, t float64) gate {
	j := i % 24
	flip := 1.0
	if i > 24 {
		flip = -1
	}
	fork := r.Fork
	if r.Fork2 != 0 && j >= r.Fork2 {
		fork = r.Fork2
	}
	if d := j - fork; d >= 0 && d < 3 {
		if fork == r.Fork2 {
			flip *= -1
		}
		x, y := [3]float64{7, 12, 7}[d]*flip, [3]float64{3, 6, 3}[d]
		if alt {
			return gate{x, -y, "turbo"}
		}
		return gate{-x, y, "item"}
	}
	xy := r.Line[j]
	if motion, ok := r.Moving[j]; ok {
		phase := t*motion[2] + float64(i)
		xy[0] += motion[0] * math.Sin(phase)
		xy[1] += motion[1] * math.Cos(phase)
	}
	kind := "normal"
	if j%3 == 1 {
		kind = "item"
	}
	if flip < 0 {
		xy[1] *= -.89
	}
	return gate{xy[0] * flip, xy[1], kind}
}

func (r *race) nearest(p *racer) (gate, float64) {
	a, b := r.gate(p.Next, false, r.Elapsed), r.gate(p.Next, true, r.Elapsed)
	d := math.Hypot(p.X-a.x, p.Y-a.y)
	if a != b {
		if e := math.Hypot(p.X-b.x, p.Y-b.y); e < d {
			return b, e
		}
	}
	return a, d
}

func (g *race) angles(t float64) (float64, float64) {
	s := math.Sin
	switch g.Map {
	case 0:
		return t + .51*s(2*t) - .21*s(4*t), .265*s(3*t) - .09*s(t)
	case 1:
		// Match canyonYaw in engine.js, from gate 6 to 10 of each half.
		gates := t * 12 / math.Pi
		half := math.Floor(gates / 12)
		j := gates - half*12
		yaw := .32 * s(j*math.Pi/3)
		if j >= 6 {
			u := min(1, (j-6)/4)
			yaw = math.Pi*u - .275*s(2*math.Pi*u)
		}
		return half*math.Pi + yaw, .2*s(5*t) + .125*s(t)
	case 2:
		return t - .43*s(2*t) + .23*s(4*t), .44*s(3*t) - .24*s(5*t)
	default:
		return t + .39*s(2*t) - .25*s(6*t), .30*s(t) + .25*s(5*t)
	}
}

func (g *race) steer(p *racer) input {
	t, i := g.Elapsed, float64(p.Slot)
	alt := (p.Slot == 1 || p.Slot == 2) != (p.Z >= 24*g.Step)
	z := (p.Z + g.Step*(.29+.08*math.Sin(t+i))) / g.Step
	a, b := g.gate(int(z), alt, t+.28), g.gate(int(z)+1, alt, t+.28)
	k := (1 - math.Cos(math.Pi*(z-math.Floor(z)))) / 2
	phase := i*2.18 + t*1.81
	x := (a.x + (b.x-a.x)*k + (4.15+i*.35)*math.Sin(phase) - p.X - p.DX*.11) * .24
	y := (a.y + (b.y-a.y)*k + 3.25*math.Cos(phase*.68) - p.Y - p.DY*.11) * .28
	w := p.Warning
	if w != nil && w.avoid && w.Time < .73 {
		d := 1.0
		if w.Origin > 0 {
			d = -1
		}
		if w.Axis == "x" {
			x = d
		} else if w.Axis == "y" {
			y = d
		}
	}
	if p.delay == 0 || w != nil && (p.Item == "feather" || p.Item == "mirror") {
		g.fire(p)
	}
	return input{X: x, Y: y, Boost: math.Sin(t*1.83+i) > .33-i*.09, auto: true}
}

func clamp(v, limit float64) float64 { return max(-limit, min(v, limit)) }
func (g *race) fly(p *racer, in input) {
	for _, v := range []*float64{&p.Impact, &p.TTL, &p.Ward, &p.Mirror, &p.Frost, &p.Lift, &p.Mini, &p.safe, &p.Slow, &p.Blackout, &p.kick, &p.delay} {
		*v = max(0, *v-dt)
	}
	if p.TTL == 0 {
		p.Note = ""
	}
	if p.Comet > 0 {
		p.Energy = min(100, p.Energy+12*min(dt, p.Comet))
		p.Comet = max(0, p.Comet-dt)
	}
	if w := p.Warning; w != nil {
		w.Time -= dt
		if w.Time <= 0 {
			g.resolve(p, w)
		}
	}
	assistY := p.Bot || in.auto || in.Y == 0
	if p.Bot || in.auto {
		in = g.steer(p)
	} else if in.Fire > p.fireID {
		p.fireID = in.Fire
		g.fire(p)
	}
	if p.Comet > 0 {
		a, _ := g.nearest(p)
		if in.X == 0 || in.auto {
			in.X = (a.x - p.X - p.DX*.12) * .23
		}
		if in.Y == 0 || in.auto {
			in.Y = (a.y - p.Y - p.DY*.12) * .23
		}
	}
	segment := int(p.Z / g.Step)
	distance := (float64(segment)+.5)*g.Step - p.Z
	if (in.auto || p.Comet > 0 && assistY) && distance > 0 && distance < g.Step*.45 {
		x, y, ok := g.bumper(segment, g.Elapsed+distance/max(22, p.V))
		if ok && math.Abs(x-p.X) < 4 && math.Abs(y-p.Y) < 4 {
			in.Y = 1
			if y > 0 {
				in.Y = -1
			}
		}
	}
	p.Boost = (in.Boost && p.Energy > 0 || p.burst > 0) && p.Slow == 0 && p.Blackout == 0 && p.Impact == 0
	if p.Boost {
		if p.burst > 0 {
			p.burst = max(0, p.burst-dt)
		} else {
			p.Energy = max(0, p.Energy-dt*29)
		}
	}
	speed := 33.0
	switch {
	case p.Impact > 0:
		speed = 16
	case p.Slow > 0:
		speed = 22
		if p.Weather == "rain" {
			speed = 19
		}
	case p.Blackout > 0:
	case p.burst > 0:
		speed = 56
	case p.Boost:
		speed = 49
	case p.kick > 0:
		speed = 37
	}
	p.V += (speed - p.V) * (1 - math.Exp(-3.95*dt))
	k, ctrl, lift := 1-math.Exp(-9*dt), 1.0, 0.0
	if p.Frost > 0 {
		ctrl = .65
	}
	if p.Lift > 0 {
		lift = 7
	}
	p.DX += (clamp(in.X, 1)*18*ctrl - p.DX) * k
	p.DY += (clamp(in.Y, 1)*15*ctrl - p.DY) * k
	angle := 2 * math.Pi / (24 * g.Step)
	yaw, pitch := g.angles(p.Z * angle)
	next, _ := g.angles((p.Z + 10) * angle)
	px, py := p.X, p.Y
	p.X = clamp(p.X+dt*(p.DX-12*(next-yaw)), 16)
	p.Y = clamp(p.Y+dt*(p.DY-2.6*pitch+lift), 11)
	travel := p.V * dt
	// Test the interpolated position at the instant we cross the bumper plane.
	if distance > 0 && distance <= travel {
		f := distance / travel
		x, y, ok := g.bumper(segment, g.Elapsed-dt*(1-f))
		if ok && math.Hypot(px+(p.X-px)*f-x, py+(p.Y-py)*f-y) <= 3.6 {
			p.Impact = .95
			p.Combo = 0
			p.Boost = false
			p.tell("범퍼 충돌 · 감속!")
			p.TTL = .95
		}
	}
	p.Z += travel
}

func (g *race) tick(inputs [4]input) {
	if g.Results != nil {
		return
	}
	g.Tick++
	if g.Tick <= 3*hz {
		g.Countdown = float64(3*hz-g.Tick) / hz
		return
	}
	g.Elapsed += dt
	order := g.Crew
	for i, p := range order {
		if p.Place == 0 {
			g.fly(p, inputs[i])
		}
	}
	finish := 48 * g.Step
	sort.SliceStable(order[:], func(i, j int) bool {
		a, b := order[i], order[j]
		if a.Place > 0 && b.Place > 0 {
			return a.Place < b.Place
		}
		if a.Place > 0 || b.Place > 0 {
			return a.Place > 0
		}
		if a.Z >= finish && b.Z >= finish {
			return (a.Z-finish)/a.V > (b.Z-finish)/b.V
		}
		return a.Z > b.Z
	})
	for i, p := range order {
		p.Rank = i + 1
		if p.Place > 0 {
			continue
		}
		for p.Next <= 48 && p.Z >= float64(p.Next)*g.Step {
			g.cross(p)
		}
		if p.Z >= finish {
			g.Done++
			p.Place = g.Done
			p.Time = g.Elapsed - (p.Z-finish)/p.V
			p.Z = finish
			p.Warning = nil
			p.Boost = false
		}
	}
	if g.Done == 4 {
		g.Results = g.podium()
	}
}
