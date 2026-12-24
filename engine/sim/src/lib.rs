//! Terminal simülasyonu: giden ve gelen misafirler, yolcu hizmet memurları (GE), Bell Attendant'lar ve araçlar.
//! Akışlar sunumun s.13 (giden yolcu, 10 adım) ve s.14 (gelen yolcu, 6 adım) sayfalarından; süreler varsayımdır.
//! Yürüyüş, terminal.json içindeki `sim.nodes`/`sim.edges` ağı üzerinde en kısa yolla yapılır.

use serde::Deserialize;
use std::collections::{BinaryHeap, HashMap};
use std::cmp::Ordering;
use wasm_bindgen::prelude::*;

pub type V3 = [f32; 3];

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SimData {
    nodes: HashMap<String, V3>,
    edges: Vec<[String; 2]>,
    routes: HashMap<String, Vec<V3>>,
    jets: HashMap<String, V3>,
}

#[derive(Deserialize)]
struct Root {
    sim: SimData,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind { Guest = 0, Ge = 1, Bell = 2, Car = 3 }

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Journey { None = 0, Departure = 1, Arrival = 2 }

#[derive(Clone, Debug)]
enum Task {
    Walk(Vec<V3>),         // noktalar boyunca yürü
    Drive(Vec<V3>),        // araçla git (misafir aracın içinde görünür)
    Wait(f32),             // saniye bekle
    WaitStep(usize, u8),   // parti liderinin adımı en az n olana kadar bekle
    WaitGone(usize),       // ajan kaybolana kadar bekle
    Step(u8),              // yolculuk adımını işaretle
    Carry(bool),           // bagaj taşıma
    Despawn,
}

#[derive(Clone, Debug)]
pub struct Agent {
    /// Listedeki yer; `compact` sonrası değişebilir.
    pub id: usize,
    /// Kalıcı kimlik; arayüz kişiyi bununla tanır.
    pub uid: u32,
    pub kind: Kind,
    pub template: u8,
    pub pos: V3,
    pub heading: f32,
    pub moving: bool,
    pub in_car: bool,
    pub carrying: bool,
    pub alive: bool,
    pub journey: Journey,
    pub step: u8,
    pub party: usize,
    follow: Option<(usize, [f32; 2])>,
    tasks: Vec<Task>,
    ti: usize,
    path: Vec<V3>,
    pi: usize,
    wait: f32,
    speed: f32,
    busy: bool,
    home: V3,
}

struct Rng(u64);
impl Rng {
    fn next(&mut self) -> f32 {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        ((self.0 >> 33) as f32) / (u32::MAX >> 1) as f32
    }
    fn range(&mut self, a: f32, b: f32) -> f32 { a + (b - a) * self.next() }
    fn pick(&mut self, n: usize) -> usize { ((self.next() * n as f32) as usize).min(n - 1) }
}

#[derive(Copy, Clone, PartialEq)]
struct QItem(f32, usize);
impl Eq for QItem {}
impl Ord for QItem { fn cmp(&self, o: &Self) -> Ordering { o.0.partial_cmp(&self.0).unwrap_or(Ordering::Equal) } }
impl PartialOrd for QItem { fn partial_cmp(&self, o: &Self) -> Option<Ordering> { Some(self.cmp(o)) } }

pub const WALK: f32 = 1.25;
pub const CAR: f32 = 7.0;
/// Yoğunluk ızgarası: x −56..56, z −30..34, 1 m hücre.
pub const GRID_X0: f32 = -56.0;
pub const GRID_Z0: f32 = -30.0;
pub const GRID_W: usize = 112;
pub const GRID_H: usize = 64;

pub struct World {
    names: HashMap<String, usize>,
    pts: Vec<V3>,
    adj: Vec<Vec<(usize, f32)>>,
    routes: HashMap<String, Vec<V3>>,
    jets: HashMap<String, V3>,
    pub agents: Vec<Agent>,
    rng: Rng,
    pub time: f64,
    next_dep: f64,
    next_arr: f64,
    pub arrived_today: u32,
    pub departed_today: u32,
    pub density: Vec<f32>,
    seat_rot: usize,
    next_uid: u32,
}

fn dist(a: V3, b: V3) -> f32 { ((a[0] - b[0]).powi(2) + (a[2] - b[2]).powi(2)).sqrt() }

impl World {
    pub fn from_json(json: &str, seed: u64) -> Result<World, String> {
        let root: Root = serde_json::from_str(json).map_err(|e| e.to_string())?;
        let mut names = HashMap::new();
        let mut pts = Vec::new();
        let mut keys: Vec<_> = root.sim.nodes.keys().cloned().collect();
        keys.sort();
        for k in keys { names.insert(k.clone(), pts.len()); pts.push(root.sim.nodes[&k]); }
        let mut adj = vec![Vec::new(); pts.len()];
        for [a, b] in &root.sim.edges {
            let (ia, ib) = (*names.get(a).ok_or(format!("düğüm yok: {a}"))?, *names.get(b).ok_or(format!("düğüm yok: {b}"))?);
            let d = dist(pts[ia], pts[ib]);
            adj[ia].push((ib, d)); adj[ib].push((ia, d));
        }
        let mut w = World {
            names, pts, adj, routes: root.sim.routes, jets: root.sim.jets, agents: Vec::new(), rng: Rng(seed ^ 0x9E3779B97F4A7C15),
            time: 9.0 * 3600.0, next_dep: 9.0 * 3600.0 + 30.0, next_arr: 9.0 * 3600.0 + 400.0,
            arrived_today: 0, departed_today: 0, density: vec![0.0; GRID_W * GRID_H], seat_rot: 0, next_uid: 0,
        };
        // personel: 4 GE bankoda, 2 Bell Attendant girişte
        for i in 0..4 { let p = w.node("G"); let off = [p[0] + (i as f32 - 1.5) * 0.9, 0.0, p[2]]; w.spawn_staff(Kind::Ge, (i % 3) as u8, off); }
        for i in 0..2 { let p = w.node("B"); let off = [p[0] + i as f32 * 1.2, 0.0, p[2] - i as f32 * 0.6]; w.spawn_staff(Kind::Bell, i as u8, off); }
        Ok(w)
    }

    fn node(&self, n: &str) -> V3 { self.pts[self.names[n]] }

    fn nearest(&self, p: V3) -> usize {
        let mut best = (f32::MAX, 0);
        for (i, q) in self.pts.iter().enumerate() { let d = dist(p, *q); if d < best.0 { best = (d, i); } }
        best.1
    }

    /// Ağ üzerinde en kısa yol (Dijkstra); başlangıç ve bitiş noktaları dahil.
    pub fn path(&self, from: V3, to_name: &str) -> Vec<V3> {
        let s = self.nearest(from);
        let t = self.names[to_name];
        let n = self.pts.len();
        let mut d = vec![f32::MAX; n];
        let mut prev = vec![usize::MAX; n];
        let mut h = BinaryHeap::new();
        d[s] = 0.0; h.push(QItem(0.0, s));
        while let Some(QItem(c, u)) = h.pop() {
            if u == t { break; }
            if c > d[u] { continue; }
            for &(v, w) in &self.adj[u] { let nc = c + w; if nc < d[v] { d[v] = nc; prev[v] = u; h.push(QItem(nc, v)); } }
        }
        let mut out = Vec::new();
        let mut u = t;
        while u != usize::MAX { out.push(self.pts[u]); if u == s { break; } u = prev[u]; }
        out.reverse();
        let mut res = vec![from];
        res.extend(out);
        res
    }

    fn spawn(&mut self, kind: Kind, template: u8, pos: V3, tasks: Vec<Task>) -> usize {
        let id = self.agents.len();
        let uid = self.next_uid;
        self.next_uid += 1;
        self.agents.push(Agent {
            id, uid, kind, template, pos, heading: 0.0, moving: false, in_car: false, carrying: false, alive: true,
            journey: Journey::None, step: 0, party: id, follow: None, tasks, ti: 0, path: Vec::new(), pi: 0, wait: 0.0,
            speed: WALK * (0.92 + 0.16 * self.rng.next()), busy: false, home: pos,
        });
        id
    }

    fn spawn_staff(&mut self, kind: Kind, template: u8, pos: V3) {
        let id = self.spawn(kind, template, pos, Vec::new());
        self.agents[id].heading = 3.3;
    }

    fn free_staff(&mut self, kind: Kind) -> Option<usize> {
        self.agents.iter().position(|a| a.alive && a.kind == kind && !a.busy)
    }

    /// Giden misafir partisi (1–3 kişi) ve atanan personel.
    pub fn spawn_departure(&mut self) {
        let route = self.routes["giris_yaklasma"].clone();
        let seat = format!("S{}", self.seat_rot % 3);
        let table = format!("T{}", self.seat_rot % 3);
        self.seat_rot += 1;
        let p0 = route[0];
        let lead_t = [0u8, 1, 2, 3, 2][self.rng.pick(5)];
        let mut tasks = vec![Task::Step(0), Task::Drive(route.clone()), Task::Wait(15.0), Task::Step(1)];
        tasks.push(Task::Walk(self.path(self.node("curb_drop"), &seat)));
        tasks.extend([Task::Step(2), Task::Wait(self.rng.range(90.0, 150.0)), Task::Step(3), Task::Wait(self.rng.range(240.0, 360.0)),
                      Task::Step(4), Task::Wait(self.rng.range(150.0, 240.0)), Task::Step(5)]);
        tasks.push(Task::Walk(self.path(self.node(&seat), &table)));
        tasks.extend([Task::Wait(self.rng.range(1200.0, 1800.0)), Task::Step(6)]);
        tasks.push(Task::Walk(self.path(self.node(&table), "BT")));
        tasks.extend([Task::Wait(self.rng.range(420.0, 720.0)), Task::Step(7)]);
        tasks.push(Task::Walk(self.path(self.node("BT"), "PD")));
        tasks.extend([Task::Wait(60.0), Task::Step(8), Task::Wait(self.rng.range(120.0, 220.0)), Task::Step(9)]);
        tasks.push(Task::Walk(self.path(self.node("PD"), "GO")));
        tasks.push(Task::Drive(self.routes["apron_gidis"].clone()));
        let jet = self.jets["gidis"];
        tasks.push(Task::Walk(vec![self.routes["apron_gidis"].last().copied().unwrap(), jet]));
        tasks.push(Task::Wait(8.0));
        tasks.push(Task::Despawn);
        let lead = self.spawn(Kind::Guest, lead_t, p0, tasks);
        self.agents[lead].journey = Journey::Departure;
        // aile: bazen eş ve çocuk
        let n_extra = if lead_t == 2 { 2 } else if self.rng.next() < 0.3 { 1 } else { 0 };
        let extras: &[u8] = match lead_t { 2 => &[3, 4], 1 => &[0], 3 => &[2], _ => &[1] };
        for k in 0..n_extra.min(extras.len()) {
            let id = self.spawn(Kind::Guest, extras[k], p0, vec![Task::WaitGone(lead), Task::Despawn]);
            let a = &mut self.agents[id];
            a.journey = Journey::Departure; a.party = lead; a.follow = Some((lead, [0.7 * (k as f32 + 1.0), -0.5 * (k as f32 + 1.0)]));
        }
        self.arrived_today += 1 + n_extra as u32;
        // GE: 2. adımda partiye katılır, uçağa kadar eşlik eder, sonra bankoya döner
        if let Some(g) = self.free_staff(Kind::Ge) {
            let home = self.agents[g].home;
            let tasks = vec![Task::WaitStep(lead, 2), Task::Walk(self.path(home, &seat)), Task::Step(2),
                             Task::WaitGone(lead), Task::Step(3), Task::Walk(self.path(self.node("GO"), "G")), Task::Walk(vec![self.node("G"), home]), Task::Step(0)];
            let a = &mut self.agents[g];
            a.busy = true; a.tasks = tasks; a.ti = 0; a.party = lead; a.step = 1;
            a.follow = None;
        }
        // Bell Attendant: bagajı araçtan alır, X-ray, bekleme odası, transfer aracına yükler
        if let Some(b) = self.free_staff(Kind::Bell) {
            let home = self.agents[b].home;
            let tasks = vec![Task::WaitStep(lead, 1), Task::Step(1), Task::Walk(self.path(home, "curb_drop")), Task::Wait(25.0), Task::Carry(true),
                             Task::Step(2), Task::Walk(self.path(self.node("curb_drop"), "X")), Task::Wait(120.0), Task::Step(3), Task::WaitStep(lead, 9),
                             Task::Step(4), Task::Walk(self.path(self.node("X"), "GO")), Task::Wait(40.0), Task::Carry(false), Task::Step(5),
                             Task::Walk(self.path(self.node("GO"), "B")), Task::Walk(vec![self.node("B"), home]), Task::Step(0)];
            let a = &mut self.agents[b];
            a.busy = true; a.tasks = tasks; a.ti = 0; a.party = lead; a.step = 0;
        }
        // vale aracı: misafiri bıraktıktan sonra bir süre kaldırımda bekler, sonra otoparka gider
        let car_tasks = vec![Task::WaitStep(lead, 1), Task::Wait(150.0), Task::Drive(self.routes["otoparka"].clone()), Task::Despawn];
        let c = self.spawn(Kind::Car, 0, self.node("curb_drop"), car_tasks);
        self.agents[c].alive = false; // lider inince görünür olur (aşağıda)
        self.agents[c].party = lead;
    }

    /// Gelen misafir: uçak kapısında GE karşılar, araçla terminale, pasaport, lounge, aracına eşlik.
    pub fn spawn_arrival(&mut self) {
        let jet = self.jets["gelis"];
        let ap = self.routes["apron_gelis"].clone();
        let lounge = format!("L{}", self.seat_rot % 3);
        self.seat_rot += 1;
        let t = [0u8, 1, 3][self.rng.pick(3)];
        let mut tasks = vec![Task::Step(0), Task::Wait(40.0), Task::Walk(vec![jet, ap[0]]), Task::Step(1), Task::Drive(ap.clone()), Task::Step(2)];
        tasks.push(Task::Walk(self.path(self.node("WGO"), "PA")));
        tasks.extend([Task::Wait(self.rng.range(120.0, 240.0)), Task::Step(3)]);
        tasks.push(Task::Walk(self.path(self.node("PA"), &lounge)));
        tasks.extend([Task::Step(4), Task::Wait(self.rng.range(900.0, 1800.0)), Task::Step(5)]);
        tasks.push(Task::Walk(self.path(self.node(&lounge), "curb_pick")));
        tasks.extend([Task::Wait(10.0), Task::Step(6)]); // araca bindi
        tasks.push(Task::Drive(self.routes["cikis"].clone()));
        tasks.push(Task::Despawn);
        let lead = self.spawn(Kind::Guest, t, jet, tasks);
        self.agents[lead].journey = Journey::Arrival;
        self.arrived_today += 1;
        if let Some(g) = self.free_staff(Kind::Ge) {
            // GE uçağın yanında bekler, misafirle birlikte gelir, aracına kadar eşlik eder
            let home = self.agents[g].home;
            let tasks = vec![Task::Step(2), Task::WaitGone(lead), Task::Step(3), Task::Walk(self.path(self.node("curb_pick"), "G")), Task::Walk(vec![self.node("G"), home]), Task::Step(0)];
            let a = &mut self.agents[g];
            a.busy = true; a.tasks = tasks; a.ti = 0; a.party = lead; a.step = 2; a.pos = [jet[0] + 0.9, 0.0, jet[2] + 0.5];
            a.follow = Some((lead, [0.9, 0.4]));
        }
        if let Some(b) = self.free_staff(Kind::Bell) {
            let home = self.agents[b].home;
            let tasks = vec![Task::WaitStep(lead, 2), Task::Walk(self.path(home, "WGI")), Task::Step(1), Task::Wait(30.0), Task::Carry(true), Task::Step(2),
                             Task::Walk(self.path(self.node("WGI"), "X")), Task::Wait(120.0), Task::Step(3), Task::WaitStep(lead, 5), Task::Step(4),
                             Task::Walk(self.path(self.node("X"), "curb_pick")), Task::Wait(30.0), Task::Carry(false), Task::Step(5),
                             Task::Walk(self.path(self.node("curb_pick"), "B")), Task::Walk(vec![self.node("B"), home]), Task::Step(0)];
            let a = &mut self.agents[b];
            a.busy = true; a.tasks = tasks; a.ti = 0; a.party = lead; a.step = 0;
        }
        // misafiri alacak araç: 5. adımda gelir, misafir binince kaybolur (yoldaki aracı misafirin kendisi çizer)
        let route = self.routes["giris_alma"].clone();
        let car_tasks = vec![Task::WaitStep(lead, 4), Task::Drive(route), Task::WaitStep(lead, 6), Task::Despawn];
        let c = self.spawn(Kind::Car, 0, [2.0, 0.0, 118.0], car_tasks);
        self.agents[c].party = lead;
    }

    fn leader_step(&self, id: usize) -> u8 { let a = &self.agents[id]; if a.alive { a.step } else { 99 } }

    pub fn step(&mut self, dt: f32) {
        self.time += dt as f64;
        // misafir gelişleri (gün içinde yoğunluk değişir)
        let hour = (self.time / 3600.0) % 24.0;
        let busy = if (10.0..13.0).contains(&hour) || (17.0..21.0).contains(&hour) { 0.6 } else { 1.0 };
        if self.time >= self.next_dep { self.spawn_departure(); self.next_dep = self.time + (self.rng.range(600.0, 1100.0) * busy) as f64; }
        if self.time >= self.next_arr { self.spawn_arrival(); self.next_arr = self.time + (self.rng.range(800.0, 1500.0) * busy) as f64; }
        for i in 0..self.agents.len() { self.tick(i, dt); }
        // yoğunluk: üstel sönümlü doluluk
        let k = (-dt / 600.0).exp();
        for v in self.density.iter_mut() { *v *= k; }
        for a in &self.agents {
            if !a.alive || a.in_car || a.kind == Kind::Car { continue; }
            let gx = ((a.pos[0] - GRID_X0) as i32).clamp(0, GRID_W as i32 - 1) as usize;
            let gz = ((a.pos[2] - GRID_Z0) as i32).clamp(0, GRID_H as i32 - 1) as usize;
            self.density[gz * GRID_W + gx] += dt / 60.0;
        }
        // görünmeyen araçlar: lider indiğinde ortaya çıkar
        for i in 0..self.agents.len() {
            if self.agents[i].kind == Kind::Car && !self.agents[i].alive && self.agents[i].ti == 0 {
                let l = self.agents[i].party;
                if self.agents[l].alive && self.agents[l].step >= 1 && self.agents[l].journey == Journey::Departure { self.agents[i].alive = true; }
            }
        }
        // ölmüş ajanları hafızada tut (kimlikler sabit kalsın), ama listeyi aşırı büyütme
        if self.agents.len() > 400 { self.compact(); }
    }

    fn compact(&mut self) {
        // personel, canlı ajanlar ve henüz görünmemiş araçlar korunur; `id` yeniden numaralanır, `uid` değişmez
        let keep: Vec<usize> = self.agents.iter().filter(|a| a.alive || a.kind == Kind::Ge || a.kind == Kind::Bell || (a.kind == Kind::Car && a.ti == 0)).map(|a| a.id).collect();
        let map: HashMap<usize, usize> = keep.iter().enumerate().map(|(n, &o)| (o, n)).collect();
        let mut out = Vec::new();
        for &o in &keep {
            let mut a = self.agents[o].clone();
            a.id = map[&o];
            a.party = *map.get(&a.party).unwrap_or(&a.id);
            if let Some((f, off)) = a.follow { a.follow = map.get(&f).map(|&n| (n, off)); }
            for t in a.tasks.iter_mut() {
                match t { Task::WaitStep(p, _) | Task::WaitGone(p) => { *p = *map.get(p).unwrap_or(&usize::MAX); } _ => {} }
            }
            out.push(a);
        }
        self.agents = out;
    }

    fn tick(&mut self, i: usize, dt: f32) {
        if !self.agents[i].alive && self.agents[i].kind != Kind::Car { return; }
        if self.agents[i].kind == Kind::Car && !self.agents[i].alive { return; }
        // takip: lider partiyle birlikte hareket
        if let Some((l, off)) = self.agents[i].follow {
            let la = self.agents.get(l).cloned();
            match la {
                Some(la) if la.alive => {
                    let (s, c) = la.heading.sin_cos();
                    let target = [la.pos[0] + off[0] * c + off[1] * s, 0.0, la.pos[2] - off[0] * s + off[1] * c];
                    let a = &mut self.agents[i];
                    a.in_car = la.in_car;
                    if la.in_car { a.pos = la.pos; a.heading = la.heading; a.moving = la.moving; }
                    else {
                        let d = dist(a.pos, target);
                        if d > 0.05 {
                            let sp = (a.speed * 1.15).max(d * 1.5).min(4.0) * dt;
                            let k = (sp / d).min(1.0);
                            let nx = a.pos[0] + (target[0] - a.pos[0]) * k; let nz = a.pos[2] + (target[2] - a.pos[2]) * k;
                            if d > 0.3 { a.heading = (target[0] - a.pos[0]).atan2(target[2] - a.pos[2]); }
                            a.pos = [nx, 0.0, nz]; a.moving = d > 0.25;
                        } else { a.moving = la.moving; a.heading = la.heading; }
                    }
                    if self.agents[i].kind == Kind::Guest { self.agents[i].step = la.step; }
                }
                _ => { self.agents[i].follow = None; self.agents[i].in_car = false; }
            }
        }
        let mut budget = dt;
        let mut guard = 0;
        while budget > 0.0 && guard < 8 {
            guard += 1;
            let ti = self.agents[i].ti;
            let Some(task) = self.agents[i].tasks.get(ti).cloned() else {
                if self.agents[i].follow.is_none() { self.agents[i].moving = false; }
                if self.agents[i].kind != Kind::Guest { self.agents[i].busy = self.agents[i].follow.is_some(); }
                return;
            };
            match task {
                Task::Step(s) => { self.agents[i].step = s; self.advance(i); }
                Task::Carry(c) => { self.agents[i].carrying = c; self.advance(i); }
                Task::Despawn => {
                    let a = &mut self.agents[i];
                    if a.kind == Kind::Guest && a.journey == Journey::Departure && a.party == a.id { self.departed_today += 1; }
                    a.alive = false; a.moving = false; return;
                }
                Task::Wait(s) => {
                    let a = &mut self.agents[i];
                    if a.wait == 0.0 { a.wait = s; }
                    a.moving = false;
                    let used = budget.min(a.wait);
                    a.wait -= used; budget -= used;
                    if a.wait <= 1e-4 { a.wait = 0.0; self.advance(i); } else { return; }
                }
                Task::WaitStep(l, n) => {
                    if l == usize::MAX || self.leader_step(l) >= n { self.advance(i); } else { self.agents[i].moving = false; return; }
                }
                Task::WaitGone(l) => {
                    if l == usize::MAX || !self.agents[l].alive {
                        let a = &mut self.agents[i];
                        a.follow = None; a.in_car = false;
                        if a.kind == Kind::Ge || a.kind == Kind::Bell { a.pos = [a.pos[0], 0.0, a.pos[2]]; }
                        self.advance(i);
                    } else {
                        // GE, 2. adımdan sonra lidere eşlik eder
                        if self.agents[i].kind == Kind::Ge && self.agents[i].follow.is_none() { self.agents[i].follow = Some((l, [0.95, 0.35])); }
                        return;
                    }
                }
                Task::Walk(pts) | Task::Drive(pts) => {
                    let driving = matches!(self.agents[i].tasks[ti], Task::Drive(_));
                    let a = &mut self.agents[i];
                    if a.path.is_empty() { a.path = pts.clone(); a.pi = 1; if driving { a.in_car = true; } }
                    let speed = if driving || a.kind == Kind::Car { CAR } else { a.speed };
                    while budget > 0.0 && a.pi < a.path.len() {
                        let t = a.path[a.pi];
                        let d = dist(a.pos, t);
                        if d < 1e-3 { a.pi += 1; continue; }
                        let step = speed * budget;
                        a.heading = (t[0] - a.pos[0]).atan2(t[2] - a.pos[2]);
                        if step >= d { a.pos = [t[0], 0.0, t[2]]; budget -= d / speed; a.pi += 1; }
                        else { let k = step / d; a.pos = [a.pos[0] + (t[0] - a.pos[0]) * k, 0.0, a.pos[2] + (t[2] - a.pos[2]) * k]; budget = 0.0; }
                        a.moving = true;
                    }
                    if a.pi >= a.path.len() {
                        a.path.clear(); a.moving = false;
                        if driving { a.in_car = false; }
                        self.advance(i);
                    } else { return; }
                }
            }
        }
    }

    fn advance(&mut self, i: usize) { let a = &mut self.agents[i]; a.ti += 1; a.wait = 0.0; a.path.clear(); }

    pub fn counters(&self) -> [u32; 5] {
        let inside = self.agents.iter().filter(|a| a.alive && a.kind == Kind::Guest && !a.in_car && a.pos[2] < 26.0 && a.pos[2] > -32.0).count() as u32;
        let staff = self.agents.iter().filter(|a| a.alive && (a.kind == Kind::Ge || a.kind == Kind::Bell)).count() as u32;
        let curb = self.agents.iter().filter(|a| a.alive && a.kind == Kind::Car && !a.moving && a.pos[2] > 27.0 && a.pos[2] < 31.0 && a.pos[0].abs() < 6.0).count() as u32;
        [self.arrived_today, inside, staff, curb, self.departed_today]
    }
}

// --- WebAssembly arayüzü --------------------------------------------------------

/// Tarayıcı tarafı. `agents()` her ajan için 12 sayı döner:
/// id, tür, şablon, x, z, yön, hareket, araçta, bagaj, yolculuk, adım, parti.
#[wasm_bindgen]
pub struct Sim { w: World }

#[wasm_bindgen]
impl Sim {
    #[wasm_bindgen(constructor)]
    pub fn new(json: &str, seed: u32) -> Result<Sim, JsValue> {
        World::from_json(json, seed as u64).map(|w| Sim { w }).map_err(|e| JsValue::from_str(&e))
    }
    pub fn step(&mut self, dt: f32) {
        // büyük adımları böl: yürüyüş ve bekleme doğru sırayla işlensin
        let mut left = dt;
        while left > 0.0 { let s = left.min(1.0); self.w.step(s); left -= s; }
    }
    pub fn time(&self) -> f64 { self.w.time }
    pub fn set_time(&mut self, t: f64) { self.w.time = t; self.w.next_dep = t + 20.0; self.w.next_arr = t + 200.0; }
    pub fn agents(&self) -> Vec<f32> {
        let mut v = Vec::with_capacity(self.w.agents.len() * 12);
        for a in &self.w.agents {
            if !a.alive { continue; }
            v.extend_from_slice(&[a.uid as f32, a.kind as u8 as f32, a.template as f32, a.pos[0], a.pos[2], a.heading,
                a.moving as u8 as f32, a.in_car as u8 as f32, a.carrying as u8 as f32, a.journey as u8 as f32, a.step as f32, self.w.agents[a.party].uid as f32]);
        }
        v
    }
    pub fn counters(&self) -> Vec<u32> { self.w.counters().to_vec() }
    pub fn density(&self) -> Vec<f32> { self.w.density.clone() }
    pub fn grid() -> Vec<f32> { vec![GRID_X0, GRID_Z0, GRID_W as f32, GRID_H as f32] }
}
