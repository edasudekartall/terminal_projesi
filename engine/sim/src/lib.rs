//! Terminal simülasyonu: giden ve gelen misafirler, yolcu hizmet memurları (GE), Bell Attendant'lar ve araçlar.
//! Akışlar sunumun s.13 (giden yolcu, 10 adım) ve s.14 (gelen yolcu, 6 adım) sayfalarından; süreler varsayımdır.
//! Yürüyüş, terminal.json içindeki `sim.nodes`/`sim.edges` ağı üzerinde en kısa yolla yapılır.
//! Güvenlik (kişi kişi x-ray ve dedektör) ile pasaport kabinleri `kontrol.rs` içindedir.
//! Asma kattaki spa ve masaj `spa.rs` içindedir.
//! Uçaklar `ucak.rs` içindedir: gelen misafir inen uçaktan iner, giden misafir yalnız parkta bekleyen uçağa biner.

mod kontrol;
mod spa;
mod ucak;
pub use kontrol::{Faz, Gorunum, Kontrol, KontrolVeri};
pub use spa::{SpaFaz, SpaVeri, SPA_PAYI, YATMA_SN};
pub use ucak::{Hal, Hava, Iz, Ucak, Yer};

use serde::Deserialize;
use std::collections::{BinaryHeap, HashMap, VecDeque};
use std::cmp::Ordering;
use std::rc::Rc;
use wasm_bindgen::prelude::*;

pub type V3 = [f32; 3];

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SimData {
    nodes: HashMap<String, V3>,
    edges: Vec<[String; 2]>,
    routes: HashMap<String, Vec<V3>>,
    apron: ucak::Apron,
    kontrol: KontrolVeri,
    spa: SpaVeri,
}

#[derive(Deserialize)]
struct Root {
    sim: SimData,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind { Guest = 0, Ge = 1, Bell = 2, Car = 3, Guvenlik = 4, Pasaport = 5, Spa = 6 }
impl Kind {
    pub fn personel(self) -> bool { !matches!(self, Kind::Guest | Kind::Car) }
}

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
    Hiz(f32),              // yürüme hızı katsayısı (merdivende yavaş)
    Gizle(bool),           // uçağın içinde sırasını bekliyor
    UcakBekle,             // biletine uçak atanıp hazır olana kadar bekle
    AracCagir,             // giden misafir perona apron aracı ister (beklemez)
    AracBekle,             // araç gelene kadar bekle, sonra yanına yürü
    Toplan,                // parti yanına toplanana kadar bekle
    Sur(Hedef),            // apron aracıyla git
    Binip(Hedef),          // personel aracı tek başına kullandırır
    ApronYuru(Nokta),      // uçağın çevresindeki noktaya yürü
    BinisAc,               // parti sırayla binebilir / GE eşlik edebilir
    BinisBekle(usize),     // liderin BinisAc demesini bekle
    KalanYok,              // partinin geri kalanı binene kadar bekle
    Bindi,                 // uçağa bindi, sayılır
    Birak,                 // aracı bıraktı; araç yerine döner
    Eslik(usize),          // liderle uçağın yanına kadar git
    Bitsin(usize),         // lider binene kadar aracın yanında bekle
    Karsila(u32),          // uçaktan inen lideri bekle
    Takip(usize, [f32; 2]),
    Serbest,               // araç yeniden çağrılabilir
    Git(String),           // o anki yerden düğüme yürü
    Guvenlik,              // boş hat bekle, partiyi kişi kişi kontrolden geçir
    KabinBekle(bool),      // boş pasaport kabini bekle ve önüne yürü (true: geliş)
    Goster(f32),           // memur pasaportları inceler
    KabinBirak,
    SpaSor(usize),         // görevli boşalana kadar bekle; vazgeçerse sonraki n görevi atla
    Masaj(f32),            // yatağa uzan, masaj bitince kalk
    SpaBit,                // partisinin yanına döndü
    BantAl,                // bagaj x-ray sırası
    BantKoy(f32),          // bavulu banda koy
    BantBekle(f32),        // bavul banttan çıkınca al
}

#[derive(Clone, Copy, Debug)]
enum Hedef { Sabit(Yer), Ucak, Gelis }

#[derive(Clone, Copy, Debug)]
enum Nokta { Toplanma([f32; 2]), Ayak, Esik, Arac }

/// Giden partinin uçak isteği. `kalan`: uçağa davet edilebileceği ana kadar tahmini süre (sn).
#[derive(Clone, Debug)]
struct Bilet { id: u32, kalan: f32, kisi: u8, atandi: bool }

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
    hiz: f32,
    iz: Option<Rc<Iz>>,
    s: f32,
    v: f32,
    tikali: f32,
    /// Apron aracı (filo) ve durduğu ya da gittiği yer.
    filo: bool,
    yer: Option<Yer>,
    /// Kullandığı apron aracı, uçağı ve bileti.
    arac: Option<usize>,
    pub ucak: Option<u32>,
    /// Güvenlik hattındaki durumu.
    pub kontrol: Option<Kontrol>,
    /// Tamamladığı güvenlik ve pasaport kontrolleri.
    pub gecis: u8,
    pub pasaport: u8,
    /// Spadaki durumu ve tamamladığı masajlar.
    pub spa: Option<SpaFaz>,
    pub masaj: u8,
    bilet: Option<u32>,
    pub binis: bool,
    refakat: bool,
    asil_parti: usize,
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
pub const GUN: f64 = 86400.0;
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
    pub hava: Hava,
    biletler: Vec<Bilet>,
    inis_sirasi: VecDeque<u8>,
    next_bilet: u32,
    pub agents: Vec<Agent>,
    rng: Rng,
    pub time: f64,
    /// Bir sonraki partiye kalan süre, normal yoğunluktaki saniye cinsinden (`yogunluk` ile eritilir).
    next_dep: f32,
    next_arr: f32,
    pub arrived_today: u32,
    pub departed_today: u32,
    pub density: Vec<f32>,
    seat_rot: usize,
    next_uid: u32,
    pub noktalar: KontrolVeri,
    pub spa: SpaVeri,
    /// Görevlinin ilgilendiği misafirin kimliği.
    spa_dolu: Option<u32>,
    /// Hattı ve kabini kullanan partinin liderinin kimliği.
    hat_dolu: Vec<Option<u32>>,
    kabin_dolu: Vec<Option<u32>>,
    /// Bagaj x-ray bandı: görevlinin kimliği ve konduysa bavulun banttaki yeri.
    bagaj: Option<(u32, Option<f32>)>,
}

/// Liderden okunan anlık durum.
struct Onde { pos: V3, heading: f32, moving: bool, in_car: bool, alive: bool, step: u8, spa: bool }
/// Parti üyelerinin lidere göre yeri.
const YAN: [[f32; 2]; 2] = [[0.7, -0.5], [-0.65, -0.75]];
fn v3(p: [f32; 2]) -> V3 { [p[0], 0.0, p[1]] }
fn boy(p: &[V3]) -> f32 { p.windows(2).map(|q| dist(q[0], q[1])).sum() }
fn h_gelis(h: &Hedef) -> bool { matches!(h, Hedef::Gelis) }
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
            names, pts, adj, routes: root.sim.routes, hava: Hava::yeni(root.sim.apron), biletler: Vec::new(), inis_sirasi: VecDeque::new(), next_bilet: 0, agents: Vec::new(), rng: Rng(seed ^ 0x9E3779B97F4A7C15),
            time: 9.0 * 3600.0, next_dep: 30.0, next_arr: 400.0,
            arrived_today: 0, departed_today: 0, density: vec![0.0; GRID_W * GRID_H], seat_rot: 0, next_uid: 0,
            hat_dolu: vec![None; root.sim.kontrol.hatlar.len()], kabin_dolu: vec![None; root.sim.kontrol.kabinler.len()], bagaj: None, noktalar: root.sim.kontrol, spa: root.sim.spa, spa_dolu: None,
        };
        w.noktalari_denetle()?;
        if !w.names.contains_key(&w.spa.dugum) { return Err(format!("spa düğümü yok: {}", w.spa.dugum)); }
        // personel: 4 GE bankoda, 4 Bell Attendant girişte; güvenlik ve pasaport görevlileri kontrol noktalarında
        for i in 0..4 { let p = w.node("G"); let off = [p[0] + (i as f32 - 1.5) * 0.9, 0.0, p[2]]; w.spawn_staff(Kind::Ge, i as u8, off); }
        for i in 0..4 { let p = w.node("B"); let off = [p[0] + (i as f32 - 1.0) * 1.0, 0.0, p[2] - (i as f32 - 1.0) * 0.45]; w.spawn_staff(Kind::Bell, i as u8, off); }
        w.gorevlileri_koy();
        w.spawn_staff(Kind::Spa, 0, w.spa.ev);
        let g = w.agents.last_mut().unwrap(); g.busy = true; g.heading = w.spa.ev_yon;
        // apron araçları ve geceden kalan uçaklar
        for i in 0..w.hava.a.arac_yeri.len() {
            let p = w.hava.a.arac_yeri[i];
            let c = w.spawn(Kind::Car, 0, [p[0], 0.0, p[1]], Vec::new());
            w.agents[c].filo = true; w.agents[c].yer = Some(Yer::Ev(i)); w.agents[c].heading = std::f32::consts::PI;
        }
        for i in 0..2 { let k = w.hava.a.tercih[i]; w.hava.duran(k, i as u8, 3600.0 * (1.5 + i as f32 * 0.5)); }
        Ok(w)
    }

    fn node(&self, n: &str) -> V3 { self.pts[self.names[n]] }

    fn nearest(&self, p: V3) -> usize {
        let mut best = (f32::MAX, 0);
        for (i, q) in self.pts.iter().enumerate() { let d = dist(p, *q) + 4.0 * (p[1] - q[1]).abs(); if d < best.0 { best = (d, i); } }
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
            hiz: 1.0, iz: None, s: 0.0, v: 0.0, tikali: 0.0, filo: false, yer: None, arac: None, ucak: None, bilet: None, binis: false, refakat: false, asil_parti: id,
            kontrol: None, gecis: 0, pasaport: 0, spa: None, masaj: 0,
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
        tasks.push(Task::Walk(self.path(self.node("curb_drop"), "PD2")));
        tasks.extend([Task::Guvenlik, Task::Git(seat.clone()), Task::Step(2), Task::Wait(self.rng.range(90.0, 150.0)), Task::Step(3), Task::Wait(self.rng.range(240.0, 360.0)),
                      Task::Step(4), Task::Wait(self.rng.range(150.0, 240.0)), Task::Step(5)]);
        tasks.push(Task::Walk(self.path(self.node(&seat), &table)));
        tasks.extend([Task::Wait(self.rng.range(1200.0, 1800.0)), Task::Step(6)]);
        // isteyen misafir önce spaya çıkar, sonra partisinin yanına döner
        if self.rng.next() < SPA_PAYI { tasks.extend([Task::SpaSor(4), Task::Git(self.spa.dugum.clone()), Task::Masaj(self.rng.range(900.0, 1500.0)), Task::Git(table.clone()), Task::SpaBit]); }
        tasks.push(Task::Walk(self.path(self.node(&table), "BT")));
        tasks.push(Task::Wait(self.rng.range(420.0, 720.0)));
        let sure = tasks.iter().map(|t| match t { Task::Wait(s) | Task::Masaj(s) => *s, Task::Walk(p) => boy(p) / WALK, Task::Drive(p) => boy(p) / CAR, Task::Guvenlik => 150.0, _ => 0.0 }).sum();
        // uçak hazır olunca davet edilir
        tasks.extend([Task::UcakBekle, Task::Step(7)]);
        tasks.push(Task::Walk(self.path(self.node("BT"), "PD")));
        tasks.extend([Task::Step(8), Task::KabinBekle(false), Task::Goster(self.rng.range(35.0, 55.0)), Task::KabinBirak, Task::Git("PD2".into()), Task::Guvenlik,
                      Task::Step(9), Task::AracCagir, Task::Git("GO".into())]);
        tasks.extend([Task::AracBekle, Task::Toplan, Task::Sur(Hedef::Ucak), Task::ApronYuru(Nokta::Toplanma([0.0, 0.0])), Task::Toplan, Task::Wait(12.0), Task::BinisAc,
                      Task::KalanYok, Task::Hiz(0.5), Task::ApronYuru(Nokta::Esik), Task::Bindi, Task::Birak, Task::Despawn]);
        let lead = self.spawn(Kind::Guest, lead_t, p0, tasks);
        self.agents[lead].journey = Journey::Departure;
        // aile: bazen eş ve çocuk
        let extras = self.aile(lead_t);
        let n_extra = extras.len();
        for (k, t) in extras.into_iter().enumerate() {
            let id = self.spawn(Kind::Guest, t, p0, vec![Task::BinisBekle(lead), Task::Wait(3.0 + 5.0 * k as f32), Task::ApronYuru(Nokta::Ayak), Task::Hiz(0.5), Task::ApronYuru(Nokta::Esik), Task::Bindi, Task::Despawn]);
            let a = &mut self.agents[id];
            a.journey = Journey::Departure; a.party = lead; a.follow = Some((lead, YAN[k]));
        }
        self.arrived_today += 1 + n_extra as u32;
        let bilet = self.next_bilet;
        self.next_bilet += 1;
        self.biletler.push(Bilet { id: bilet, kalan: sure, kisi: 1 + n_extra as u8, atandi: false });
        self.agents[lead].bilet = Some(bilet);
        // GE: 2. adımda partiye katılır, uçağa kadar eşlik eder, aynı araçla döner
        if let Some(g) = self.free_staff(Kind::Ge) {
            let home = self.agents[g].home;
            let tasks = vec![Task::WaitStep(lead, 2), Task::Walk(self.path(home, &seat)), Task::Step(2),
                             Task::Eslik(lead), Task::ApronYuru(Nokta::Arac), Task::Bitsin(lead), Task::Step(3), Task::Binip(Hedef::Sabit(Yer::Ev(0))),
                             Task::Walk(self.path(self.node("GO"), "G")), Task::Walk(vec![self.node("G"), home]), Task::Step(0)];
            let a = &mut self.agents[g];
            a.busy = true; a.tasks = tasks; a.ti = 0; a.party = lead; a.step = 1;
            a.follow = None;
        }
        // Bell Attendant: bagajı araçtan alır, X-ray, bekleme odası, transfer aracına yükler
        if let Some(b) = self.free_staff(Kind::Bell) {
            let home = self.agents[b].home;
            let tasks = vec![Task::WaitStep(lead, 1), Task::Step(1), Task::Walk(self.path(home, "curb_drop")), Task::Wait(25.0), Task::Carry(true),
                             Task::Step(2), Task::Walk(self.path(self.node("curb_drop"), "XW")), Task::BantAl, Task::Git("X".into()), Task::BantKoy(18.0), Task::Git("XT".into()), Task::BantBekle(12.0),
                             Task::Git("XW".into()), Task::Walk(self.bagaj_bekleme(b)), Task::Step(3), Task::WaitStep(lead, 8),
                             Task::Step(4), Task::Walk(self.path(self.node("XW"), "GO")), Task::Wait(40.0), Task::Carry(false), Task::Step(5),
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

    /// Partinin lider dışındaki üyeleri (şablon numaraları).
    fn aile(&mut self, lead_t: u8) -> Vec<u8> {
        match lead_t {
            2 => vec![3, 4],
            _ if self.rng.next() < 0.3 => vec![match lead_t { 1 => 0, 3 => 2, _ => 1 }],
            _ => Vec::new(),
        }
    }

    /// Gelen parti: uçak kapısı açılınca sırayla iner, GE karşılar; araçla terminale, pasaport, lounge, aracına eşlik.
    fn spawn_arrival(&mut self, ucak: u32) {
        let k = self.hava.bul(ucak).unwrap().yer;
        let y = &self.hava.yerler[k];
        let (esik, ayak, top) = (v3(y.esik), v3(y.ayak), v3(y.toplanma));
        let lounge = format!("L{}", self.seat_rot % 3);
        self.seat_rot += 1;
        let t = [0u8, 1, 2, 3, 2][self.rng.pick(5)];
        let mut tasks = vec![Task::Step(0), Task::Hiz(0.5), Task::Walk(vec![esik, ayak]), Task::Hiz(1.0), Task::Walk(vec![ayak, top]), Task::BinisAc, Task::Toplan, Task::Wait(20.0),
                             Task::Step(1), Task::AracBekle, Task::Toplan, Task::Sur(Hedef::Gelis), Task::Birak, Task::Step(2)];
        tasks.push(Task::Walk(self.path(self.node("WGO"), "PA")));
        tasks.extend([Task::KabinBekle(true), Task::Goster(self.rng.range(60.0, 110.0)), Task::KabinBirak, Task::Step(3), Task::Git(lounge.clone())]);
        tasks.extend([Task::Step(4), Task::Wait(self.rng.range(900.0, 1800.0)), Task::Step(5)]);
        tasks.push(Task::Walk(self.path(self.node(&lounge), "curb_pick")));
        tasks.extend([Task::Wait(10.0), Task::Step(6)]); // araca bindi
        tasks.push(Task::Drive(self.routes["cikis"].clone()));
        tasks.push(Task::Despawn);
        let lead = self.spawn(Kind::Guest, t, esik, tasks);
        let uid = self.agents[lead].uid;
        self.agents[lead].journey = Journey::Arrival;
        self.agents[lead].ucak = Some(ucak);
        let extras = self.aile(t);
        self.arrived_today += 1 + extras.len() as u32;
        for (k, t) in extras.into_iter().enumerate() {
            let id = self.spawn(Kind::Guest, t, esik, vec![Task::Gizle(true), Task::Wait(4.0 + 5.0 * k as f32), Task::Gizle(false), Task::Hiz(0.5), Task::Walk(vec![esik, ayak]), Task::Hiz(1.0), Task::Takip(lead, YAN[k]), Task::WaitGone(lead), Task::Despawn]);
            let a = &mut self.agents[id];
            a.journey = Journey::Arrival; a.party = lead; a.in_car = true;
        }
        let u = self.hava.bul_mut(ucak).unwrap();
        u.indi = true; u.gelen_lider = Some(uid);
        self.agents[lead].arac = u.arac.and_then(|c| self.agents.iter().position(|a| a.uid == c));
        if let Some(b) = self.free_staff(Kind::Bell) {
            let home = self.agents[b].home;
            let tasks = vec![Task::WaitStep(lead, 2), Task::Walk(self.path(home, "WGI")), Task::Step(1), Task::Wait(30.0), Task::Carry(true), Task::Step(2),
                             Task::Walk(self.path(self.node("WGI"), "XW")), Task::BantAl, Task::Git("X".into()), Task::BantKoy(18.0), Task::Git("XT".into()), Task::BantBekle(12.0),
                             Task::Git("XW".into()), Task::Walk(self.bagaj_bekleme(b)), Task::Step(3), Task::WaitStep(lead, 5), Task::Step(4),
                             Task::Walk(self.path(self.node("XW"), "curb_pick")), Task::Wait(30.0), Task::Carry(false), Task::Step(5),
                             Task::Walk(self.path(self.node("curb_pick"), "B")), Task::Walk(vec![self.node("B"), home]), Task::Step(0)];
            let a = &mut self.agents[b];
            a.busy = true; a.tasks = tasks; a.ti = 0; a.party = lead; a.step = 0;
        }
        // misafiri alacak araç: 5. adımda gelir, misafir binince kaybolur (yoldaki aracı misafirin kendisi çizer)
        let route = self.routes["giris_alma"].clone();
        let bas = route[0];
        let car_tasks = vec![Task::WaitStep(lead, 4), Task::Drive(route), Task::WaitStep(lead, 6), Task::Despawn];
        let c = self.spawn(Kind::Car, 0, bas, car_tasks);
        self.agents[c].party = lead;
    }

    /// İnen uçağı karşılamaya araç (ve boştaysa GE) gönderir.
    fn karsilama_yolla(&mut self, ucak: u32, k: usize) {
        let Some(c) = self.bos_arac() else { return };
        let cuid = self.agents[c].uid;
        self.agents[c].busy = true;
        if let Some(g) = self.free_staff(Kind::Ge) {
            let home = self.agents[g].home;
            let mut yol = self.path(home, "GO");
            yol.push([self.agents[c].pos[0] - 1.6, 0.0, self.agents[c].pos[2]]);
            let tasks = vec![Task::Step(1), Task::Walk(yol), Task::Step(2), Task::Binip(Hedef::Sabit(Yer::Park(k))), Task::Karsila(ucak), Task::WaitGone(0),
                             Task::Step(3), Task::Walk(self.path(self.node("curb_pick"), "G")), Task::Walk(vec![self.node("G"), home]), Task::Step(0)];
            let a = &mut self.agents[g];
            a.busy = true; a.tasks = tasks; a.ti = 0; a.step = 1; a.follow = None; a.arac = Some(c); a.ucak = Some(ucak);
        } else { self.gonder(c, vec![Task::Sur(Hedef::Sabit(Yer::Park(k)))]); }
        let u = self.hava.bul_mut(ucak).unwrap();
        u.karsilandi = true; u.arac = Some(cuid);
    }

    fn bos_arac(&self) -> Option<usize> { self.agents.iter().position(|a| a.filo && !a.busy && a.alive) }
    fn gonder(&mut self, c: usize, t: Vec<Task>) { let a = &mut self.agents[c]; a.tasks = t; a.ti = 0; a.iz = None; a.wait = 0.0; }
    /// Araç işini bitirmiş, yerinde duruyor.
    fn arac_hazir(&self, c: usize) -> bool { let a = &self.agents[c]; a.alive && a.ti >= a.tasks.len() }
    fn eve(&self, c: usize) -> Yer { Yer::Ev(self.agents.iter().filter(|a| a.filo && a.uid < self.agents[c].uid).count()) }
    fn peron(&self, gelis: bool) -> Option<Yer> {
        let n = if gelis { self.hava.a.gelis_peron.len() } else { self.hava.a.gidis_peron.len() };
        (0..n).map(|i| if gelis { Yer::Gelis(i) } else { Yer::Gidis(i) }).find(|y| !self.agents.iter().any(|a| a.filo && a.yer == Some(*y)))
    }
    /// Partiye araç ayırır: giden için boş bir perona, gelen için uçağın yanına.
    fn arac_cagir(&mut self, i: usize) {
        if self.agents[i].arac.is_some() { return; }
        let Some(c) = self.bos_arac() else { return };
        let hedef = if self.agents[i].journey == Journey::Arrival { self.agents[i].ucak.and_then(|u| self.hava.bul(u)).map(|u| Yer::Park(u.yer)) } else { self.peron(false) };
        let Some(h) = hedef else { return };
        self.agents[c].busy = true;
        self.agents[i].arac = Some(c);
        self.gonder(c, vec![Task::Sur(Hedef::Sabit(h))]);
        self.agents[c].yer = Some(h);
    }

    /// Uçuşlar: biletlere uçak atar, gerekirse boş uçak çağırır, sıradaki inişi başlatır, inen misafirleri indirir.
    fn ucuslar(&mut self, dt: f32) {
        for b in self.biletler.iter_mut() { b.kalan -= dt; }
        self.biletler.sort_by(|a, b| a.kalan.total_cmp(&b.kalan));
        for b in self.biletler.iter_mut().filter(|b| !b.atandi && b.kalan < 1500.0) {
            // en hazır uçak: parkta olan, sonra yanaşan
            if let Some(u) = self.hava.ucaklar.iter_mut().filter(|u| u.bilet.is_none() && u.hal <= Hal::Park).max_by_key(|u| (u.hazir, u.hal)) {
                u.bilet = Some(b.id); u.binecek = b.kisi; b.atandi = true;
            }
        }
        let bekleyen = self.biletler.iter().filter(|b| !b.atandi && b.kalan < 900.0).count();
        while self.inis_sirasi.len() < bekleyen { self.inis_sirasi.push_back(0); }
        if !self.inis_sirasi.is_empty() && self.hava.yaklasabilir() {
            let n = self.inis_sirasi.pop_front().unwrap();
            let (tip, haz, bos) = (self.rng.pick(4) as u8, if n > 0 { self.rng.range(240.0, 420.0) } else { self.rng.range(120.0, 240.0) }, self.rng.range(900.0, 1800.0));
            self.hava.yaklas(n, tip, haz, bos);
        }
        let cagri = self.biletler.iter().any(|b| !b.atandi && b.kalan < 1500.0);
        self.hava.adim(dt, cagri);
        for j in 0..self.hava.ucaklar.len() {
            let u = &self.hava.ucaklar[j];
            let (uid, k) = (u.uid, u.yer);
            if !u.karsilandi && u.hal > Hal::Inis { self.karsilama_yolla(uid, k); }
            if self.hava.ucaklar[j].hal == Hal::Park && self.hava.ucaklar[j].kapi >= 1.0 && !self.hava.ucaklar[j].indi { self.spawn_arrival(uid); }
        }
        let ucaklar = &self.hava.ucaklar;
        self.biletler.retain(|b| !b.atandi || ucaklar.iter().any(|u| u.bilet == Some(b.id)));
    }

    /// Günün saatine göre trafik yoğunluğu: gece sakin, öğle ve akşam yoğun. Gündüz toplamı önceki sürüme yakındır.
    fn yogunluk(&self) -> f32 {
        const Y: [f32; 24] = [0.25, 0.15, 0.12, 0.12, 0.15, 0.3, 0.55, 0.85, 1.0, 1.1, 1.65, 1.65, 1.65, 1.1, 1.0, 1.0, 1.1, 1.65, 1.65, 1.65, 1.6, 0.95, 0.7, 0.45];
        let h = (self.time / 3600.0) % 24.0;
        let (i, k) = (h as usize, h.fract() as f32);
        // saat başlarında ani sıçrama olmasın
        Y[i] + (Y[(i + 1) % 24] - Y[i]) * ((k - 0.5) * 2.0).max(0.0)
    }

    fn leader_step(&self, id: usize) -> u8 { let a = &self.agents[id]; if a.alive { a.step } else { 99 } }

    pub fn step(&mut self, dt: f32) {
        self.time += dt as f64;
        // gece yarısı: günlük sayaçlar sıfırlanır, akış kesilmez
        if (self.time / GUN).floor() > ((self.time - dt as f64) / GUN).floor() { self.arrived_today = 0; self.departed_today = 0; }
        let y = self.yogunluk();
        self.next_dep -= dt * y; self.next_arr -= dt * y;
        if self.next_dep <= 0.0 { self.spawn_departure(); self.next_dep = self.rng.range(600.0, 1100.0); }
        if self.next_arr <= 0.0 { self.inis_sirasi.push_back(1); self.next_arr = self.rng.range(800.0, 1500.0); }
        self.ucuslar(dt);
        for i in 0..self.agents.len() { self.tick(i, dt); }
        self.noktalar_adim(dt);
        self.spa_adim(dt);
        // yoğunluk: üstel sönümlü doluluk
        let k = (-dt / 600.0).exp();
        for v in self.density.iter_mut() { *v *= k; }
        for a in &self.agents {
            let (gx, gz) = ((a.pos[0] - GRID_X0).floor(), (a.pos[2] - GRID_Z0).floor());
            if !a.alive || a.in_car || a.kind == Kind::Car || a.pos[1] > 1.0 || gx < 0.0 || gz < 0.0 || gx >= GRID_W as f32 || gz >= GRID_H as f32 { continue; }
            let (gx, gz) = (gx as usize, gz as usize);
            self.density[gz * GRID_W + gx] += dt / 60.0;
        }
        // görünmeyen araçlar: lider indiğinde ortaya çıkar
        for i in 0..self.agents.len() {
            if self.agents[i].kind == Kind::Car && !self.agents[i].filo && !self.agents[i].alive && self.agents[i].ti == 0 {
                let l = self.agents[i].party;
                if self.agents[l].alive && self.agents[l].step >= 1 && self.agents[l].journey == Journey::Departure { self.agents[i].alive = true; }
            }
        }
        // ölmüş ajanları hafızada tut (kimlikler sabit kalsın), ama listeyi aşırı büyütme
        if self.agents.len() > 400 { self.compact(); }
    }

    fn compact(&mut self) {
        // personel, canlı ajanlar ve henüz görünmemiş araçlar korunur; `id` yeniden numaralanır, `uid` değişmez
        let keep: Vec<usize> = self.agents.iter().filter(|a| a.alive || a.kind.personel() || a.filo || (a.kind == Kind::Car && a.ti == 0)).map(|a| a.id).collect();
        let map: HashMap<usize, usize> = keep.iter().enumerate().map(|(n, &o)| (o, n)).collect();
        let mut out = Vec::new();
        for &o in &keep {
            let mut a = self.agents[o].clone();
            a.id = map[&o];
            a.party = *map.get(&a.party).unwrap_or(&a.id);
            a.asil_parti = *map.get(&a.asil_parti).unwrap_or(&a.id);
            a.arac = a.arac.and_then(|c| map.get(&c).copied());
            if let Some((f, off)) = a.follow { a.follow = map.get(&f).map(|&n| (n, off)); }
            for t in a.tasks.iter_mut() {
                match t { Task::WaitStep(p, _) | Task::WaitGone(p) | Task::BinisBekle(p) | Task::Eslik(p) | Task::Bitsin(p) | Task::Takip(p, _) => { *p = *map.get(p).unwrap_or(&usize::MAX); } _ => {} }
            }
            out.push(a);
        }
        self.agents = out;
    }

    fn tick(&mut self, i: usize, dt: f32) {
        if !self.agents[i].alive && self.agents[i].kind != Kind::Car { return; }
        if self.agents[i].kind == Kind::Car && !self.agents[i].alive { return; }
        // güvenlik hattındaki kişi görevlerini ve takibi bırakır, sırasını izler
        if self.agents[i].kontrol.is_some() { self.kontrol_adim(i, dt); return; }
        // takip: lider partiyle birlikte hareket
        if let Some((l, off)) = self.agents[i].follow {
            match self.agents.get(l).map(|a| Onde { pos: a.pos, heading: a.heading, moving: a.moving, in_car: a.in_car, alive: a.alive, step: a.step, spa: a.spa.is_some() }) {
                // lider spadayken parti masada kalır
                Some(la) if la.alive && la.spa => { let a = &mut self.agents[i]; a.moving = false; if a.kind == Kind::Guest { a.step = la.step; } }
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
                if matches!(self.agents[i].kind, Kind::Ge | Kind::Bell) { self.agents[i].busy = self.agents[i].follow.is_some(); }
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
                Task::Walk(pts) => {
                    let a = &mut self.agents[i];
                    if a.path.is_empty() { a.path = pts; a.pi = 1; }
                    let hiz = a.speed * a.hiz;
                    while budget > 0.0 && a.pi < a.path.len() {
                        let t = a.path[a.pi];
                        let d = dist(a.pos, t);
                        if d < 1e-3 { a.pi += 1; continue; }
                        // merdivende yavaşlar; yükseklik iki nokta arasında düzgün değişir
                        let speed = if (t[1] - a.pos[1]).abs() > 0.01 { hiz * 0.55 } else { hiz };
                        let step = speed * budget;
                        a.heading = (t[0] - a.pos[0]).atan2(t[2] - a.pos[2]);
                        if step >= d { a.pos = t; budget -= d / speed; a.pi += 1; }
                        else { let k = step / d; a.pos = [a.pos[0] + (t[0] - a.pos[0]) * k, a.pos[1] + (t[1] - a.pos[1]) * k, a.pos[2] + (t[2] - a.pos[2]) * k]; budget = 0.0; }
                        a.moving = true;
                    }
                    if a.pi >= a.path.len() { a.path.clear(); a.moving = false; self.advance(i); } else { return; }
                }
                Task::Drive(pts) => {
                    if self.agents[i].iz.is_none() {
                        let p: Vec<[f32; 2]> = pts.iter().map(|q| [q[0], q[2]]).collect();
                        self.agents[i].iz = Some(Rc::new(Iz::arac(&p, CAR)));
                    }
                    if !self.sur(i, &mut budget) { return; }
                }
                Task::Sur(h) => {
                    let c = if self.agents[i].filo { i } else { match self.agents[i].arac { Some(c) => c, None => { self.advance(i); continue; } } };
                    if self.agents[i].iz.is_none() {
                        let nereye = match h {
                            Hedef::Sabit(y) => y,
                            Hedef::Ucak => Yer::Park(self.agents[i].ucak.and_then(|u| self.hava.bul(u)).map(|u| u.yer).unwrap_or(0)),
                            Hedef::Gelis => self.peron(true).unwrap_or(Yer::Gelis(0)),
                        };
                        let nereden = self.durak(c);
                        self.agents[i].iz = Some(Rc::new(self.hava.arac_yolu(nereden, nereye)));
                        self.agents[c].yer = Some(nereye);
                        // misafir araçtayken aracı lider temsil eder
                        if c != i {
                            self.agents[c].alive = false;
                            if h_gelis(&h) && let Some(u) = self.agents[i].ucak.and_then(|u| self.hava.bul_mut(u)) { u.gelen_bitti = true; }
                        }
                    }
                    if !self.sur(i, &mut budget) { return; }
                    if c != i { let (p, y) = (self.agents[i].pos, self.agents[i].heading); let a = &mut self.agents[c]; a.pos = p; a.heading = y; a.alive = true; a.moving = false; a.tasks.clear(); a.ti = 0; }
                }
                Task::Hiz(h) => { self.agents[i].hiz = h; self.advance(i); }
                Task::Gizle(g) => { self.agents[i].in_car = g; self.advance(i); }
                Task::UcakBekle => {
                    let b = self.agents[i].bilet;
                    match self.hava.ucaklar.iter().find(|u| u.bilet == b && u.hazir) {
                        Some(u) => { self.agents[i].ucak = Some(u.uid); self.advance(i); }
                        None => { self.agents[i].moving = false; return; }
                    }
                }
                Task::AracCagir => { self.arac_cagir(i); self.advance(i); }
                Task::AracBekle => {
                    self.agents[i].moving = false;
                    self.arac_cagir(i);
                    match self.agents[i].arac {
                        Some(c) if self.arac_hazir(c) => { let p = self.yanina(i, c); let t = self.agents[i].ti; self.agents[i].tasks[t] = Task::Walk(vec![self.agents[i].pos, p]); }
                        _ => return,
                    }
                }
                Task::Toplan => {
                    let a = &self.agents[i];
                    let (p, w) = (a.pos, a.wait);
                    let hazir = self.agents.iter().all(|q| q.id == i || !q.alive || q.party != i || q.kind == Kind::Car || (q.kind == Kind::Ge && q.follow.is_none()) || (q.follow.is_some() && dist(q.pos, p) < 2.6));
                    if hazir || w > 90.0 { self.advance(i); } else { let a = &mut self.agents[i]; a.wait += budget; a.moving = false; return; }
                }
                Task::ApronYuru(n) => {
                    let u = self.agents[i].ucak.or_else(|| self.agents.get(self.agents[i].party).and_then(|l| l.ucak));
                    let p = self.agents[i].pos;
                    let yer = u.and_then(|u| self.hava.bul(u)).map(|u| &self.hava.yerler[u.yer]);
                    let h = match (n, yer) {
                        (Nokta::Arac, _) => match self.agents[i].arac { Some(c) => { let q = self.agents[c].pos; vec![[q[0], 0.0, q[2] - 1.7]] } None => vec![p] },
                        (Nokta::Toplanma(o), Some(y)) => vec![[y.toplanma[0] + o[0], 0.0, y.toplanma[1] + o[1]]],
                        (Nokta::Ayak, Some(y)) => vec![v3(y.ayak)],
                        (Nokta::Esik, Some(y)) => vec![v3(y.ayak), v3(y.esik)],
                        _ => vec![p],
                    };
                    let t = self.agents[i].ti;
                    self.agents[i].tasks[t] = Task::Walk(std::iter::once(p).chain(h).collect());
                }
                Task::BinisAc => { self.agents[i].binis = true; self.advance(i); }
                Task::BinisBekle(l) => {
                    if l == usize::MAX || self.agents[l].binis {
                        let u = self.agents.get(l).and_then(|a| a.ucak);
                        let a = &mut self.agents[i]; a.follow = None; a.in_car = false; a.ucak = u; self.advance(i);
                    } else { return; }
                }
                Task::KalanYok => {
                    if self.agents.iter().any(|q| q.alive && q.kind == Kind::Guest && q.party == i && q.id != i) { self.agents[i].moving = false; return; }
                    self.advance(i);
                }
                Task::Bindi => {
                    if let Some(u) = self.agents[i].ucak.and_then(|u| self.hava.bul_mut(u)) {
                        assert!(u.hal == Hal::Park && u.kapi >= 1.0 && u.hazir, "kapısı kapalı uçağa biniş");
                        u.binen += 1;
                    }
                    self.advance(i);
                }
                Task::Birak => {
                    if let Some(c) = self.agents[i].arac.take() && !self.agents[i].refakat {
                        let ev = self.eve(c);
                        self.gonder(c, vec![Task::Wait(12.0), Task::Sur(Hedef::Sabit(ev)), Task::Serbest]);
                    }
                    self.advance(i);
                }
                Task::Eslik(l) => {
                    if l == usize::MAX || !self.agents[l].alive || self.agents[l].binis {
                        let c = self.agents.get(l).and_then(|a| a.arac);
                        if c.is_some() { self.agents[l].refakat = true; }
                        let a = &mut self.agents[i]; a.arac = c; a.follow = None; a.in_car = false; self.advance(i);
                    } else {
                        if self.agents[i].follow.is_none() { self.agents[i].follow = Some((l, [0.95, 0.35])); }
                        return;
                    }
                }
                Task::Bitsin(l) => {
                    self.agents[i].moving = false;
                    if l == usize::MAX || !self.agents[l].alive { self.advance(i); } else { return; }
                }
                Task::Binip(h) => {
                    // personel kendi aracında: aracı gönder, bitene kadar içinde kal
                    let Some(c) = self.agents[i].arac else { self.advance(i); continue; };
                    if !self.agents[i].in_car {
                        if !self.arac_hazir(c) { self.agents[i].moving = false; return; }
                        let h = if let Hedef::Sabit(Yer::Ev(_)) = h { Hedef::Sabit(self.eve(c)) } else { h };
                        self.gonder(c, vec![Task::Wait(4.0), Task::Sur(h)]);
                        let a = &mut self.agents[i]; a.in_car = true; a.asil_parti = a.party; a.party = c;
                    }
                    let (bitti, p, y, m) = { let q = &self.agents[c]; (q.ti >= q.tasks.len(), q.pos, q.heading, q.moving) };
                    let a = &mut self.agents[i];
                    a.pos = p; a.heading = y; a.moving = m;
                    if !bitti { return; }
                    a.in_car = false; a.moving = false; a.party = a.asil_parti; a.arac = None;
                    a.pos = [p[0] - 1.6 * y.cos().abs(), 0.0, p[2] - 1.7 * y.sin().abs()];
                    if let Hedef::Sabit(Yer::Ev(_)) = h { self.agents[c].busy = false; }
                    self.advance(i);
                }
                Task::Karsila(u) => {
                    self.agents[i].moving = false;
                    let l = match self.hava.bul(u) { None => None, Some(q) => match q.gelen_lider { None => return, Some(l) => self.agents.iter().position(|a| a.uid == l && a.alive) } };
                    if let Some(l) = l { if !self.agents[l].binis { return; } self.agents[i].party = l; }
                    let t = self.agents[i].ti;
                    self.agents[i].tasks[t + 1] = Task::WaitGone(l.unwrap_or(usize::MAX));
                    self.advance(i);
                }
                Task::Takip(l, o) => { if l != usize::MAX { self.agents[i].follow = Some((l, o)); } self.advance(i); }
                Task::Git(n) => { let p = self.path(self.agents[i].pos, &n); let t = self.agents[i].ti; self.agents[i].tasks[t] = Task::Walk(p); }
                Task::Guvenlik => {
                    self.agents[i].moving = false;
                    if !self.hatta_gir(i) { return; }
                    self.advance(i); return;
                }
                Task::KabinBekle(gelis) => {
                    self.agents[i].moving = false;
                    let Some(k) = self.bos_kabin(gelis) else { return };
                    self.kabin_dolu[k] = Some(self.agents[i].uid);
                    let (d, t) = (self.noktalar.kabinler[k].dugum.clone(), self.agents[i].ti);
                    self.agents[i].tasks[t] = Task::Git(d);
                }
                Task::Goster(s) => {
                    // parti büyüdükçe inceleme uzar
                    let kisi = self.agents.iter().filter(|q| q.alive && q.kind == Kind::Guest && q.party == i && q.id != i).count();
                    if let Some(k) = self.kabini(i) { let y = self.noktalar.kabinler[k].yon; self.agents[i].heading = y; }
                    let t = self.agents[i].ti; self.agents[i].tasks[t] = Task::Wait(s + 20.0 * kisi as f32);
                }
                Task::KabinBirak => {
                    if let Some(k) = self.kabini(i) { self.kabin_dolu[k] = None; }
                    for q in self.agents.iter_mut() { if q.kind == Kind::Guest && q.party == i { q.pasaport += 1; } }
                    self.advance(i);
                }
                Task::SpaSor(n) => { if !self.spa_sor(i, budget, n) { return; } }
                Task::Masaj(s) => { if !self.masaj(i, s, &mut budget) { return; } }
                Task::SpaBit => { self.agents[i].spa = None; self.advance(i); }
                Task::BantAl => {
                    self.agents[i].moving = false;
                    if self.bagaj.is_some() { return; }
                    self.bagaj = Some((self.agents[i].uid, None));
                    self.advance(i);
                }
                Task::BantKoy(s) | Task::BantBekle(s) => {
                    let koy = matches!(task, Task::BantKoy(_));
                    let y = self.noktalar.bagaj.yon;
                    let hazir = koy || self.bagaj.is_some_and(|b| b.1 == Some(kontrol::BANT_SON));
                    let a = &mut self.agents[i];
                    a.moving = false; a.heading = y;
                    if !hazir { return; }
                    a.wait += budget;
                    if a.wait < s { return; }
                    budget = a.wait - s;
                    self.bagaj = if koy { Some((self.agents[i].uid, Some(kontrol::BANT_BAS))) } else { None };
                    self.advance(i);
                }
                Task::Serbest => { self.agents[i].busy = false; self.advance(i); }
            }
        }
    }

    /// Aracı izinde ilerletir; yol bittiyse `true`. Önündeki araca yaklaşınca yavaşlar.
    fn sur(&mut self, i: usize, budget: &mut f32) -> bool {
        let iz = self.agents[i].iz.clone().unwrap();
        let onu = self.onu_acik(i);
        let a = &mut self.agents[i];
        a.in_car = a.kind != Kind::Car;
        let boy = iz.boy();
        if onu < 3.0 && a.v < 0.3 { a.tikali += *budget; } else if onu > 6.0 { a.tikali = 0.0; }
        // uzun süre tıkalı kalan ağır ağır geçer (iki araç birbirini beklemesin)
        let dur = if a.tikali > 12.0 { boy } else { (a.s + onu).min(boy) };
        while *budget > 1e-6 && a.s < boy - 1e-3 {
            let d = budget.min(0.25);
            iz.ilerle(&mut a.s, &mut a.v, dur, 1.6, 1.8, d);
            *budget -= d;
        }
        let q = iz.nokta(a.s);
        a.pos = [q[0], 0.0, q[1]]; a.heading = iz.yon(a.s); a.moving = a.v > 0.05;
        if a.s < boy - 1e-3 { return false; }
        a.in_car = false; a.moving = false;
        self.advance(i);
        true
    }

    /// Aracın önündeki boşluk (m): öndeki araçla arada en az 6,5 m kalır.
    fn onu_acik(&self, i: usize) -> f32 {
        let a = &self.agents[i];
        let (s, c) = a.heading.sin_cos();
        let mut en = 1e6f32;
        for q in &self.agents {
            if q.id == i || !q.alive || !(q.kind == Kind::Car || (q.kind == Kind::Guest && q.in_car && q.iz.is_some())) || a.arac == Some(q.id) || dist(a.pos, q.pos) > 26.0 { continue; }
            let (dx, dz) = (q.pos[0] - a.pos[0], q.pos[2] - a.pos[2]);
            let (ileri, yan) = (dx * s + dz * c, (dx * c - dz * s).abs());
            if ileri <= 0.5 || yan > 1.9 || (ucak::fark(q.heading, a.heading).abs() > 2.2) { continue; }
            en = en.min((ileri - 6.5).max(0.0));
        }
        en
    }

    /// Filo aracının durduğu yer (konumundan).
    fn durak(&self, c: usize) -> Yer {
        let p = self.agents[c].pos;
        let a = &self.hava.a;
        let hepsi = (0..a.arac_yeri.len()).map(Yer::Ev).chain((0..a.gidis_peron.len()).map(Yer::Gidis)).chain((0..a.gelis_peron.len()).map(Yer::Gelis)).chain((0..a.park.len()).map(Yer::Park));
        hepsi.min_by(|x, y| { let f = |q: Yer| { let k = self.hava.konum(q); (k[0] - p[0]).powi(2) + (k[1] - p[2]).powi(2) }; f(*x).total_cmp(&f(*y)) }).unwrap()
    }
    /// Aracın, kişiye yakın yanındaki nokta.
    fn yanina(&self, i: usize, c: usize) -> V3 {
        let (p, q, h) = (self.agents[i].pos, self.agents[c].pos, self.agents[c].heading);
        let n = [h.cos(), -h.sin()];
        let k = if (p[0] - q[0]) * n[0] + (p[2] - q[2]) * n[1] >= 0.0 { 1.6 } else { -1.6 };
        [q[0] + n[0] * k, 0.0, q[2] + n[1] * k]
    }

    fn advance(&mut self, i: usize) { let a = &mut self.agents[i]; a.ti += 1; a.wait = 0.0; a.path.clear(); a.iz = None; a.s = 0.0; a.v = 0.0; a.tikali = 0.0; }

    /// İniş sırasında bekleyen uçak sayısı.
    pub fn sira(&self) -> usize { self.inis_sirasi.len() }
    /// Saati ayarlar; sıradaki partiler kısa süre sonra gelir.
    pub fn saat(&mut self, t: f64) { self.time = t; self.next_dep = 20.0; self.next_arr = 200.0; }

    pub fn counters(&self) -> [u32; 5] {
        let inside = self.agents.iter().filter(|a| a.alive && a.kind == Kind::Guest && !a.in_car && a.pos[2] < 26.0 && a.pos[2] > -32.0).count() as u32;
        let staff = self.agents.iter().filter(|a| a.alive && a.kind.personel()).count() as u32;
        let curb = self.agents.iter().filter(|a| a.alive && a.kind == Kind::Car && !a.moving && a.pos[2] > 27.0 && a.pos[2] < 31.0 && a.pos[0].abs() < 6.0).count() as u32;
        [self.arrived_today, inside, staff, curb, self.departed_today]
    }
}

// --- WebAssembly arayüzü --------------------------------------------------------

/// Tarayıcı tarafı. `agents()` her ajan için 13 sayı döner:
/// id, tür, şablon, x, z, yön, hareket, araçta, bagaj, yolculuk, adım, parti, yerden yükseklik.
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
    pub fn set_time(&mut self, t: f64) { self.w.saat(t); }
    /// Uçaklar: her biri için 13 sayı döner:
    /// kimlik, durum (0 yaklaşma, 1 iniş, 2 taksi, 3 park, 4 kapanış, 5 taksi, 6 pist başı, 7 kalkış, 8 tırmanış),
    /// tip, x, y, z, yön (atan2(dx, dz)), yunuslama, kapı, motor, hız, inen toplam, kalkan toplam.
    pub fn ucaklar(&self) -> Vec<f32> {
        let h = &self.w.hava;
        h.ucaklar.iter().flat_map(|u| [u.uid as f32, u.hal as u8 as f32, u.tip as f32, u.x, u.y, u.z, u.yon, u.yunus, u.kapi, u.motor, u.v, h.inen as f32, h.kalkan as f32]).collect()
    }
    pub fn agents(&self) -> Vec<f32> {
        let mut v = Vec::with_capacity(self.w.agents.len() * 13);
        for a in &self.w.agents {
            if !a.alive { continue; }
            v.extend_from_slice(&[a.uid as f32, a.kind as u8 as f32, a.template as f32, a.pos[0], a.pos[2], a.heading,
                a.moving as u8 as f32, a.in_car as u8 as f32, a.carrying as u8 as f32, a.journey as u8 as f32, a.step as f32, self.w.agents[a.party].uid as f32, a.pos[1]]);
        }
        v
    }
    /// Kontrol noktalarındaki kişiler: her biri için 6 sayı döner:
    /// kimlik, durum (1 sırada, 2 eşyasını koyuyor, 3 dedektörde, 4 aranıyor, 5 eşyasını alıyor, 6 geçti, 7 pasaportta, 8 bagaj x-ray, 9 masajda, 10 spa yolunda),
    /// nokta (hat ya da kabin), tepsinin banttaki yeri (yoksa -99), montu çıkarılmış mı, işin tamamlanan payı.
    pub fn kontrol(&self) -> Vec<f32> {
        self.w.kontrol_gorunum().iter().flat_map(|g| [g.uid as f32, g.durum as f32, g.nokta as f32, g.bant.unwrap_or(-99.0), g.montsuz as u8 as f32, g.oran]).collect()
    }
    pub fn counters(&self) -> Vec<u32> { self.w.counters().to_vec() }
    pub fn density(&self) -> Vec<f32> { self.w.density.clone() }
    pub fn grid() -> Vec<f32> { vec![GRID_X0, GRID_Z0, GRID_W as f32, GRID_H as f32] }
}
