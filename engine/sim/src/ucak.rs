//! Uçaklar: iniş, taksi, park, kalkış ve bunların izlediği yollar.
//! Yerleşim `terminal.json` içindeki `sim.apron` kaydından gelir; tamamı varsayımdır, gerçek bir meydanın düzeni değildir.
//! Burun tekerleği çizgiyi izler, ana takım arkasından sürüklenir (viraj içi kesişi buradan doğar).

use serde::Deserialize;
use std::f32::consts::PI;
use std::rc::Rc;

pub type P2 = [f32; 2];

#[derive(Deserialize, Clone)]
pub struct Pist { pub z: f32, pub x0: f32, pub x1: f32 }

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Apron {
    pub pist: Pist,
    pub degme: f32,
    pub cikis_x: f32,
    pub taksi_z: f32,
    pub giris_x: f32,
    pub serit_z: f32,
    pub ayrilis_x: f32,
    pub hiza_x: f32,
    pub pist_bekleme: f32,
    pub serit_bekleme: f32,
    pub park_z: f32,
    pub park: Vec<f32>,
    pub tercih: Vec<usize>,
    pub yol_bati: f32,
    pub yol_dogu: f32,
    pub arac_z: f32,
    pub arac_yeri: Vec<P2>,
    pub gidis_peron: Vec<P2>,
    pub gelis_peron: Vec<P2>,
}

/// Model ölçüleri (m): burun ve ana takım, gövde orijinine göre.
pub const BURUN: f32 = 6.6;
pub const ANA: f32 = -1.0;
const DINGIL: f32 = BURUN - ANA;
/// İz örnek aralığı.
const DS: f32 = 0.5;

/// Köşeleri yuvarlatılmış, eşit aralıklı örneklenmiş yol; her noktada yön, hız sınırı ve (uçakta) gövde yönü.
#[derive(Debug)]
pub struct Iz { p: Vec<P2>, yon: Vec<f32>, v: Vec<f32>, govde: Vec<f32>, ds: f32 }

fn uz(a: P2, b: P2) -> f32 { ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2)).sqrt() }
fn ara(a: P2, b: P2, k: f32) -> P2 { [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] }
/// Açı farkı, −π..π.
pub fn fark(a: f32, b: f32) -> f32 { let mut d = (a - b) % (2.0 * PI); if d > PI { d -= 2.0 * PI } if d < -PI { d += 2.0 * PI } d }

impl Iz {
    /// `r`: köşe başına yarıçap (eksikse sonuncusu). `sinir`: noktadaki hız sınırı. `yanal`, `fren`: izin verilen ivmeler.
    fn kur(nokta: &[P2], r: &[f32], sinir: impl Fn(P2) -> f32, yanal: f32, fren: impl Fn(P2) -> f32) -> Iz {
        let mut w: Vec<P2> = Vec::new();
        for q in nokta { if w.last().is_none_or(|l| uz(*l, *q) > 1e-3) { w.push(*q); } }
        let mut ham = vec![w[0]];
        for i in 1..w.len().saturating_sub(1) {
            let (a, b, c) = (w[i - 1], w[i], w[i + 1]);
            let (la, lc) = (uz(a, b), uz(b, c));
            let (u, v) = ([(a[0] - b[0]) / la, (a[1] - b[1]) / la], [(c[0] - b[0]) / lc, (c[1] - b[1]) / lc]);
            let ic = (u[0] * v[0] + u[1] * v[1]).clamp(-1.0, 1.0).acos(); // iç açı
            if ic > PI - 0.01 || ic < 0.05 { ham.push(b); continue; }
            let rr = r[(i - 1).min(r.len() - 1)];
            let t = (rr / (ic / 2.0).tan()).min(la * 0.499).min(lc * 0.499);
            let rr = t * (ic / 2.0).tan();
            let (p, q) = ([b[0] + u[0] * t, b[1] + u[1] * t], [b[0] + v[0] * t, b[1] + v[1] * t]);
            let h = rr / (ic / 2.0).sin();
            let bis = [u[0] + v[0], u[1] + v[1]];
            let bl = (bis[0] * bis[0] + bis[1] * bis[1]).sqrt();
            let m = [b[0] + bis[0] / bl * h, b[1] + bis[1] / bl * h];
            let a0 = (p[1] - m[1]).atan2(p[0] - m[0]);
            let da = fark((q[1] - m[1]).atan2(q[0] - m[0]), a0);
            let n = ((da.abs() * rr / 0.25).ceil() as usize).max(4);
            for k in 0..=n { let g = a0 + da * k as f32 / n as f32; ham.push([m[0] + rr * g.cos(), m[1] + rr * g.sin()]); }
        }
        if w.len() > 1 { ham.push(w[w.len() - 1]); }
        // eşit aralıkla yeniden örnekle
        let boy: f32 = ham.windows(2).map(|q| uz(q[0], q[1])).sum();
        let n = ((boy / DS).ceil() as usize).max(1);
        let ds = boy / n as f32;
        let (mut p, mut j, mut gecen) = (Vec::with_capacity(n + 1), 0, 0.0);
        for i in 0..=n {
            let s = i as f32 * ds;
            while j + 2 < ham.len() && gecen + uz(ham[j], ham[j + 1]) < s { gecen += uz(ham[j], ham[j + 1]); j += 1; }
            let l = if ham.len() > 1 { uz(ham[j], ham[j + 1]) } else { 0.0 };
            p.push(if l > 1e-6 { ara(ham[j], ham[j + 1], ((s - gecen) / l).clamp(0.0, 1.0)) } else { ham[j] });
        }
        let yon: Vec<f32> = (0..=n).map(|i| { let (a, b) = (p[i.saturating_sub(1)], p[(i + 1).min(n)]); (b[0] - a[0]).atan2(b[1] - a[1]) }).collect();
        let mut v: Vec<f32> = (0..=n).map(|i| {
            let (a, b) = (i.saturating_sub(4), (i + 4).min(n));
            let egri = fark(yon[b], yon[a]).abs() / ((b - a).max(1) as f32 * ds).max(1e-3);
            sinir(p[i]).min((yanal / egri.max(1e-4)).sqrt())
        }).collect();
        for i in (0..n).rev() { v[i] = v[i].min((v[i + 1].powi(2) + 2.0 * fren(p[i]) * ds).sqrt()); }
        Iz { p, yon, v, govde: Vec::new(), ds }
    }

    /// Yer aracı yolu.
    pub fn arac(nokta: &[P2], hiz: f32) -> Iz { Iz::kur(nokta, &[6.0], |_| hiz, 1.6, |_| 1.6) }

    pub fn boy(&self) -> f32 { (self.p.len() - 1) as f32 * self.ds }
    fn yer(&self, s: f32) -> (usize, f32) { let k = (s / self.ds).clamp(0.0, (self.p.len() - 1) as f32); let i = (k as usize).min(self.p.len().saturating_sub(2)); (i, k - i as f32) }
    pub fn nokta(&self, s: f32) -> P2 { let (i, k) = self.yer(s); ara(self.p[i], self.p[(i + 1).min(self.p.len() - 1)], k) }
    /// Yol yönü, `atan2(dx, dz)`.
    pub fn yon(&self, s: f32) -> f32 { let (i, k) = self.yer(s); self.yon[i] + fark(self.yon[(i + 1).min(self.p.len() - 1)], self.yon[i]) * k }
    pub fn hiz(&self, s: f32) -> f32 { let (i, k) = self.yer(s); let b = self.v[(i + 1).min(self.p.len() - 1)]; self.v[i] + (b - self.v[i]) * k }

    /// Gövde yönlerini doldurur: arka takım burun takımını sabit uzaklıktan izler.
    fn surukle(mut self, ilk: f32) -> Iz {
        let mut arka = [self.p[0][0] - DINGIL * ilk.sin(), self.p[0][1] - DINGIL * ilk.cos()];
        self.govde = self.p.iter().map(|q| {
            let d = uz(*q, arka);
            let u = [(q[0] - arka[0]) / d, (q[1] - arka[1]) / d];
            arka = [q[0] - u[0] * DINGIL, q[1] - u[1] * DINGIL];
            u[0].atan2(u[1])
        }).collect();
        self
    }
    /// Uçak orijininin yeri ve gövde yönü (burun tekerleği `s` noktasındayken).
    fn poz(&self, s: f32) -> (P2, f32) {
        let (i, k) = self.yer(s);
        let g = self.govde[i] + fark(self.govde[(i + 1).min(self.p.len() - 1)], self.govde[i]) * k;
        let q = self.nokta(s);
        ([q[0] - BURUN * g.sin(), q[1] - BURUN * g.cos()], g)
    }
    /// `s` önündeki `dur` noktasında duracak biçimde hızı ve konumu ilerletir.
    pub fn ilerle(&self, s: &mut f32, v: &mut f32, dur: f32, hizlan: f32, fren: f32, dt: f32) {
        let kalan = dur - *s;
        let hedef = self.hiz(*s + *v * dt).min((2.0 * fren * kalan.max(0.0)).sqrt()).min(0.04 + 1.3 * kalan.max(0.0)); // son yarım metrede yumuşar
        *v = if *v < hedef { (*v + hizlan * dt).min(hedef) } else { hedef.max(*v - fren * 2.5 * dt) };
        *s = (*s + *v * dt).min(dur.max(*s));
        if dur - *s < 0.01 { *s = dur.max(*s); *v = 0.0; }
    }
}

/// Uçağın durumu; arayüze sayı olarak gider.
#[derive(Clone, Copy, PartialEq, Eq, Debug, PartialOrd, Ord)]
pub enum Hal { Yaklasma = 0, Inis = 1, TaksiGiris = 2, Park = 3, Kapanis = 4, TaksiCikis = 5, Hiza = 6, Kalkis = 7, Tirmanis = 8 }

#[derive(Clone, Debug)]
pub struct Ucak {
    pub uid: u32,
    pub hal: Hal,
    pub yer: usize,
    pub tip: u8,
    pub x: f32, pub y: f32, pub z: f32,
    /// Gövde yönü, `atan2(dx, dz)`; yunuslama yukarı artı (radyan).
    pub yon: f32,
    pub yunus: f32,
    pub v: f32,
    /// 0 kapalı, 1 açık (merdiven dahil).
    pub kapi: f32,
    /// Motor devri 0..1.
    pub motor: f32,
    s: f32,
    sure: f32,
    lift: f32,
    /// Şeritte (tek uçaklık taksi hattı) hak sahibi mi.
    pub seritte: bool,
    /// Park yerinden tamamen ayrıldı mı.
    pub ayrildi: bool,
    /// Gelen misafir sayısı ve inişlerinin durumu.
    pub inecek: u8,
    pub indi: bool,
    pub gelen_bitti: bool,
    pub gelen_lider: Option<u32>,
    pub karsilandi: bool,
    pub arac: Option<u32>,
    hazirlik: f32,
    /// Misafir almaya hazır.
    pub hazir: bool,
    pub bilet: Option<u32>,
    pub binecek: u8,
    pub binen: u8,
    /// Misafir atanmazsa boş kalkmadan önce beklediği süre.
    pub bos: f32,
}

/// Bir park yerinin yolları ve kapı çevresi.
pub struct ParkYeri { gelis: Rc<Iz>, ayrilis: Rc<Iz>, pist_bos: f32, serit_bekle: f32, serit_bos: f32, pist_bekle: f32, pub esik: P2, pub ayak: P2, pub toplanma: P2, pub arac: P2, poz: (P2, f32) }

pub struct Hava {
    pub a: Apron,
    pub yerler: Vec<ParkYeri>,
    pub ucaklar: Vec<Ucak>,
    pist: Option<u32>,
    serit: Option<u32>,
    pub inen: u32,
    pub kalkan: u32,
    sonraki: u32,
}

pub const INIS_HIZI: f32 = 57.0;
const YAKLASMA_HIZI: f32 = 66.0;
const DONUS_HIZI: f32 = 56.0;
const KESME_HIZI: f32 = 63.0;
/// Kapı ve motor süreleri (sn).
const KAPI: f32 = 7.0;
const MOTOR: f32 = 28.0;

/// İniş eğrisi: uzakta 3°, tekere yaklaşırken yatıklaşır (palye).
fn suzulus(d: f32) -> f32 { let d = d.max(0.0); 0.0524 * d * d / (d + 150.0) }
fn tirman(d: f32) -> f32 { let d = d.max(0.0); 0.165 * d * d / (d + 170.0) }

impl Hava {
    pub fn yeni(a: Apron) -> Hava {
        let yerler = (0..a.park.len()).map(|k| Self::park(&a, a.park[k])).collect();
        Hava { a, yerler, ucaklar: Vec::new(), pist: None, serit: None, inen: 0, kalkan: 0, sonraki: 0 }
    }

    fn park(a: &Apron, x: f32) -> ParkYeri {
        let (pz, tz, sz, kz) = (a.pist.z, a.taksi_z, a.serit_z, a.park_z);
        let bx = x - BURUN; // duruşta burun tekerleği (uçak batıya bakar)
        let en = (kz - sz) / 3f32.sqrt(); // 60° sapma
        let gelis = [[a.degme + BURUN, pz], [a.cikis_x, pz], [a.cikis_x, tz], [a.giris_x, tz], [a.giris_x, sz], [bx + 27.5 + en, sz], [bx + 27.5, kz], [bx, kz]];
        let cikis = [[bx, kz], [bx - 16.5, kz], [bx - 16.5 - en, sz], [a.ayrilis_x, sz], [a.ayrilis_x, tz], [a.hiza_x, tz], [a.hiza_x, pz], [a.hiza_x + 75.0, pz]];
        let d0 = a.degme + BURUN;
        let sinir = move |p: P2| {
            if (p[1] - pz).abs() < 1.0 && p[0] > a.degme { (INIS_HIZI.powi(2) - 2.0 * 2.1 * (p[0] - d0).max(0.0)).max(14.0f32.powi(2)).sqrt() }
            else if (p[1] - tz).abs() < 1.0 { 11.0 } else if p[1] > sz + 1.0 { 3.6 } else { 7.0 }
        };
        let fren = move |p: P2| if (p[1] - pz).abs() < 1.0 { 2.1 } else { 0.7 };
        let g = Iz::kur(&gelis, &[38.0, 26.0, 24.0, 20.0, 20.0, 20.0], sinir, 0.95, fren).surukle(PI / 2.0);
        let poz = g.poz(g.boy());
        let c = Iz::kur(&cikis, &[20.0, 20.0, 20.0, 24.0, 26.0, 26.0], sinir, 0.95, fren).surukle(poz.1);
        let bul = |iz: &Iz, f: &dyn Fn(P2) -> bool| iz.p.iter().position(|q| f(*q)).map(|i| i as f32 * iz.ds).expect("apron yolu eksik");
        let (gx, ax, hx) = (a.giris_x, a.ayrilis_x, a.hiza_x);
        let yerel = |lx: f32, lz: f32| { let (s, c) = poz.1.sin_cos(); [poz.0[0] + lx * s + lz * -c, poz.0[1] + lx * c + lz * s] };
        ParkYeri {
            pist_bos: bul(&g, &|q| q[1] > a.pist_bekleme + 20.0), serit_bekle: bul(&g, &|q| q[0] < gx + 1.0 && q[1] > a.serit_bekleme),
            serit_bos: bul(&c, &|q| q[0] < ax + 1.0 && q[1] < sz - 45.0), pist_bekle: bul(&c, &|q| q[0] < hx + 1.0 && q[1] < a.pist_bekleme),
            // kapı sol önde: yerel z eksi yön sol taraftır
            esik: yerel(6.0, -1.5), ayak: yerel(6.0, -3.9), toplanma: yerel(6.0, -7.4), arac: [x - 8.0, a.arac_z], gelis: Rc::new(g), ayrilis: Rc::new(c), poz,
        }
    }

    pub fn bul(&self, uid: u32) -> Option<&Ucak> { self.ucaklar.iter().find(|u| u.uid == uid) }
    pub fn bul_mut(&mut self, uid: u32) -> Option<&mut Ucak> { self.ucaklar.iter_mut().find(|u| u.uid == uid) }

    fn bos_yer(&self) -> Option<usize> { self.a.tercih.iter().copied().find(|k| !self.ucaklar.iter().any(|u| u.yer == *k && !u.ayrildi)) }

    fn ekle(&mut self, hal: Hal, yer: usize, inecek: u8, tip: u8, hazirlik: f32, bos: f32) -> u32 {
        let uid = self.sonraki;
        self.sonraki += 1;
        self.ucaklar.push(Ucak {
            uid, hal, yer, tip, x: self.a.degme - 1900.0, y: suzulus(1900.0), z: self.a.pist.z, yon: PI / 2.0, yunus: 0.045, v: YAKLASMA_HIZI, kapi: 0.0, motor: 0.55,
            s: 0.0, sure: 0.0, lift: 0.0, seritte: false, ayrildi: false, inecek, indi: inecek == 0, gelen_bitti: inecek == 0, gelen_lider: None, karsilandi: inecek == 0, arac: None,
            hazirlik, hazir: false, bilet: None, binecek: 0, binen: 0, bos,
        });
        uid
    }

    /// Gün başında apronda duran uçak.
    pub fn duran(&mut self, yer: usize, tip: u8, bos: f32) {
        let id = self.ekle(Hal::Park, yer, 0, tip, 60.0, bos);
        let (p, g) = self.yerler[yer].poz;
        let u = self.bul_mut(id).unwrap();
        (u.x, u.z, u.yon, u.y, u.yunus, u.v, u.motor, u.kapi) = (p[0], p[1], g, 0.0, 0.0, 0.0, 0.0, 1.0);
        u.sure = 60.0;
    }

    /// Pist, giriş yolu ve bir park yeri boşsa yeni bir uçak yaklaşmaya başlar.
    pub fn yaklasabilir(&self) -> bool {
        self.pist.is_none() && self.bos_yer().is_some()
            && !self.ucaklar.iter().any(|u| u.hal <= Hal::TaksiGiris && !u.seritte)
            && !self.ucaklar.iter().any(|u| u.hal == Hal::TaksiCikis && u.s > self.yerler[u.yer].pist_bekle - 60.0)
    }
    pub fn yaklas(&mut self, inecek: u8, tip: u8, hazirlik: f32, bos: f32) -> u32 {
        let yer = self.bos_yer().unwrap();
        let id = self.ekle(Hal::Yaklasma, yer, inecek, tip, hazirlik, bos);
        self.pist = Some(id);
        id
    }

    /// Uçakları ilerletir. `cagri`: yakında uçak bekleyen atanmamış misafir var mı (varsa boş uçak ayrılmaz).
    pub fn adim(&mut self, dt: f32, cagri: bool) {
        let mut kalan = dt;
        while kalan > 1e-6 { let d = kalan.min(0.25); for i in 0..self.ucaklar.len() { self.ucak(i, d, cagri); } kalan -= d; }
        self.ucaklar.retain(|u| !(u.hal == Hal::Tirmanis && u.x > 2600.0));
    }

    fn ucak(&mut self, i: usize, dt: f32, cagri: bool) {
        let mut u = self.ucaklar[i].clone();
        let yer = &self.yerler[u.yer];
        let egil = |u: &mut Ucak, h: f32, hiz: f32| { let d = h - u.yunus; u.yunus += d.clamp(-hiz * dt, hiz * dt); };
        let devir = |u: &mut Ucak, h: f32, sure: f32| { let d = h - u.motor; u.motor += d.clamp(-dt / sure, dt / sure); };
        match u.hal {
            Hal::Yaklasma => {
                let d = self.a.degme - u.x;
                let hedef = INIS_HIZI + (YAKLASMA_HIZI - INIS_HIZI) * (d / 700.0).clamp(0.0, 1.0);
                u.v = hedef.min(u.v);
                u.x += u.v * dt;
                let d = self.a.degme - u.x;
                u.y = suzulus(d);
                egil(&mut u, if d < 260.0 { 0.095 } else { 0.045 }, 0.02);
                devir(&mut u, if d < 200.0 { 0.25 } else { 0.55 }, 6.0);
                if d <= 0.0 { u.hal = Hal::Inis; u.s = -d; u.y = 0.0; self.inen += 1; }
            }
            Hal::Inis | Hal::TaksiGiris => {
                egil(&mut u, 0.0, 0.035);
                devir(&mut u, 0.22, 8.0);
                if u.hal == Hal::Inis && u.s > yer.pist_bos { u.hal = Hal::TaksiGiris; self.pist = None; }
                if !u.seritte && u.s > yer.serit_bekle - 45.0 && self.serit.is_none() { self.serit = Some(u.uid); u.seritte = true; }
                let dur = if u.seritte { yer.gelis.boy() } else { yer.serit_bekle };
                yer.gelis.ilerle(&mut u.s, &mut u.v, dur, 0.6, if u.hal == Hal::Inis { 2.1 } else { 0.7 }, dt);
                let (p, g) = yer.gelis.poz(u.s);
                (u.x, u.z, u.yon) = (p[0], p[1], g);
                if u.seritte && u.v == 0.0 && u.s >= yer.gelis.boy() - 1e-3 { u.hal = Hal::Park; u.sure = 0.0; self.serit = None; }
            }
            Hal::Park => {
                devir(&mut u, 0.0, MOTOR);
                u.sure += dt;
                if u.sure > 20.0 { u.kapi = (u.kapi + dt / KAPI).min(1.0); }
                if u.kapi >= 1.0 && u.gelen_bitti && !u.hazir { u.hazirlik -= dt; u.hazir = u.hazirlik <= 0.0; }
                if u.hazir {
                    if u.bilet.is_some() { if u.binen >= u.binecek { u.hal = Hal::Kapanis; u.sure = 0.0; } }
                    else { u.bos -= dt; if u.bos <= 0.0 && !cagri { u.hal = Hal::Kapanis; u.sure = 0.0; } }
                }
            }
            Hal::Kapanis => {
                u.sure += dt;
                if u.sure > 12.0 { u.kapi = (u.kapi - dt / KAPI).max(0.0); }
                if u.kapi <= 0.0 { devir(&mut u, 0.22, MOTOR * 0.22); }
                // yanaşan uçak önce geçer
                let gelen = self.ucaklar.iter().any(|q| q.uid != u.uid && q.hal <= Hal::TaksiGiris && !q.seritte && q.hal != Hal::Yaklasma);
                if u.motor >= 0.21 && u.sure > 45.0 && self.serit.is_none() && !gelen { self.serit = Some(u.uid); u.seritte = true; u.hal = Hal::TaksiCikis; u.s = 0.0; u.v = 0.0; self.kalkan += 1; }
            }
            Hal::TaksiCikis => {
                devir(&mut u, 0.22, 8.0);
                if u.seritte && u.s > yer.serit_bos { u.seritte = false; u.ayrildi = true; self.serit = None; }
                if u.s > yer.pist_bekle - 30.0 && self.pist.is_none() && !u.seritte { self.pist = Some(u.uid); u.hal = Hal::Hiza; }
                // öndeki uçağa mesafe: bütün ayrılış yolları aynı kuyrukta biter
                let arka = yer.ayrilis.boy() - u.s;
                let on = self.ucaklar.iter().filter(|q| q.uid != u.uid && matches!(q.hal, Hal::TaksiCikis | Hal::Hiza)).map(|q| self.yerler[q.yer].ayrilis.boy() - q.s).filter(|k| *k < arka).fold(-1e9, f32::max);
                let dur = yer.pist_bekle.min(u.s + (arka - on - 45.0).max(0.0));
                yer.ayrilis.ilerle(&mut u.s, &mut u.v, dur, 0.55, 0.7, dt);
                let (p, g) = yer.ayrilis.poz(u.s);
                (u.x, u.z, u.yon) = (p[0], p[1], g);
            }
            Hal::Hiza => {
                yer.ayrilis.ilerle(&mut u.s, &mut u.v, yer.ayrilis.boy(), 0.55, 0.7, dt);
                let (p, g) = yer.ayrilis.poz(u.s);
                (u.x, u.z, u.yon) = (p[0], p[1], g);
                if u.v == 0.0 && u.s >= yer.ayrilis.boy() - 1e-3 { devir(&mut u, 1.0, 5.0); if u.motor > 0.8 { u.hal = Hal::Kalkis; } }
            }
            Hal::Kalkis => {
                devir(&mut u, 1.0, 5.0);
                u.v += 2.9 * (1.0 - (u.v / 150.0).powi(2)) * u.motor * dt;
                u.x += u.v * dt;
                let k = (u.v * dt / 60.0).min(1.0);
                u.z += (self.a.pist.z - u.z) * k;
                u.yon += fark(PI / 2.0, u.yon) * k;
                if u.v > DONUS_HIZI { egil(&mut u, 0.15, 0.055); }
                if u.v > KESME_HIZI { u.hal = Hal::Tirmanis; u.lift = u.x; }
            }
            Hal::Tirmanis => {
                egil(&mut u, 0.2, 0.05);
                devir(&mut u, 0.85, 20.0);
                u.v = (u.v + 1.4 * dt).min(95.0);
                u.x += u.v * dt;
                u.y = tirman(u.x - u.lift);
                if self.pist == Some(u.uid) && u.x > self.a.pist.x1 { self.pist = None; }
            }
        }
        self.ucaklar[i] = u;
    }

    /// Apron aracının iki yer arasındaki yolu. Batıya `yol_bati`, doğuya `yol_dogu` şeridinden gidilir.
    pub fn arac_yolu(&self, nereden: Yer, nereye: Yer) -> Iz {
        let a = &self.a;
        let (b, d) = (a.yol_bati, a.yol_dogu);
        let konum = |y: Yer| self.konum(y);
        let p = konum(nereden);
        let mut w = vec![p];
        // çıkış: aracın baktığı yöne doğru, şeride bağlandığı x
        let mut cx = match nereden {
            Yer::Ev(_) => p[0],
            Yer::Gidis(_) => { w.push([p[0] - 8.0, p[1]]); p[0] - 14.0 }
            Yer::Park(_) => { w.push([p[0] - 18.0, p[1]]); p[0] - 18.0 }
            Yer::Gelis(_) => { let z = a.gelis_peron[0][1] + 7.5; w.extend([[p[0], z], [p[0] - 8.0, z]]); p[0] - 8.0 }
        };
        let q = konum(nereye);
        // hedefe inilecek x ve şerit
        let serit = |w: &mut Vec<P2>, cx: f32, hx: f32| { let z = if hx < cx { b } else { d }; w.extend([[cx, z], [hx, z]]); };
        match nereye {
            Yer::Gidis(_) => w.extend([[cx, -42.0], [q[0] + 14.0, -42.0], [q[0] + 7.0, q[1]]]),
            Yer::Park(_) => {
                let hx = q[0] + 26.0;
                if hx < cx - 12.0 { w.extend([[cx, b], [hx, b]]); } else { w.extend([[cx, d], [(hx + 4.0).max(cx + 14.0), d]]); }
                w.push([q[0] + 14.0, q[1]]);
            }
            Yer::Gelis(_) => {
                if (cx - q[0]).abs() < 12.0 { w.pop(); cx = q[0]; w.push([cx, p[1]]); } else { serit(&mut w, cx, q[0]); }
            }
            Yer::Ev(_) => { serit(&mut w, cx, 16.0); w.extend([[16.0, -29.0], [q[0], -29.0]]); }
        }
        w.push(q);
        Iz::arac(&w, 8.5)
    }

    pub fn konum(&self, y: Yer) -> P2 {
        match y { Yer::Ev(i) => self.a.arac_yeri[i], Yer::Gidis(i) => self.a.gidis_peron[i], Yer::Gelis(i) => self.a.gelis_peron[i], Yer::Park(i) => self.yerler[i].arac }
    }
}

/// Apron aracının durduğu yerler.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Yer { Ev(usize), Gidis(usize), Gelis(usize), Park(usize) }
