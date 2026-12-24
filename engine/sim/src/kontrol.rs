//! Güvenlik hatları, pasaport kabinleri ve bagaj x-ray'i.
//! Giden parti her hat girişinde kişi kişi kontrol edilir: eşya tepsiye konur, tepsi x-ray'den geçerken kişi metal
//! dedektörden yürür, gerekirse üstü aranır, eşya bandın sonunda geri alınır. Bir hatta aynı anda tek parti bulunur.
//! Personel dedektörün yanındaki ayrı geçidi (XP düğümleri) kullanır. Yerler `sim.kontrol` verisinden, süreler varsayımdır.

use super::{dist, Kind, World, V3};
use serde::Deserialize;

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Hat {
    pub giris: String, pub cikis: String,
    pub sira: Vec<[f32; 2]>, pub kose_on: [f32; 2], pub koy: [f32; 2],
    pub kapi_on: [f32; 2], pub kapi_son: [f32; 2], pub arama: [f32; 2],
    pub al: [f32; 2], pub kose_son: [f32; 2], pub dagil: Vec<[f32; 2]>,
    pub bant_yon: f32, pub gecis_yon: f32, pub arama_yon: f32,
}
#[derive(Deserialize, Clone, Debug)]
pub struct Kabin { pub dugum: String, pub gelis: bool, pub yon: f32 }
#[derive(Deserialize, Clone, Debug)]
pub struct Bagaj { pub yon: f32, pub bekle: Vec<[f32; 2]> }
#[derive(Deserialize, Clone, Debug)]
pub struct Gorevli { pub tur: String, pub gorev: String, pub yer: usize, pub konum: [f32; 2], pub yon: f32 }
#[derive(Deserialize, Clone, Debug)]
pub struct KontrolVeri { pub hatlar: Vec<Hat>, pub kabinler: Vec<Kabin>, pub bagaj: Bagaj, pub gorevliler: Vec<Gorevli> }

/// Bandın başı ve sonu (cihazın ortasından, m), hızı (m/sn) ve iki tepsi arasındaki pay.
pub const BANT_BAS: f32 = -2.7;
pub const BANT_SON: f32 = 2.7;
const BANT_HIZ: f32 = 0.22;
const TEPSI_ARA: f32 = 1.3;
/// Üst araması yapılan kişilerin payı ve süresi (sn).
const ARAMA_PAYI: f32 = 0.15;
const ARAMA_SN: f32 = 14.0;

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Debug)]
pub enum Faz { Sira = 1, Koy = 2, Gecis = 3, Arama = 4, Al = 5, Gecti = 6, Personel = 7 }

#[derive(Clone, Debug)]
pub struct Kontrol {
    pub hat: usize,
    /// Partideki sırası; lider 0.
    pub sira: usize,
    pub faz: Faz,
    pub tepsi: Option<f32>,
    /// Fazın durakları ve sıradaki; hepsi bitince bekleme süresi işler.
    yol: Vec<V3>,
    yi: usize,
    t: f32,
    sure: f32,
    aranacak: bool,
}

/// Arayüzün çizdiği anlık durum.
#[derive(Clone, Debug)]
pub struct Gorunum { pub uid: u32, pub durum: u8, pub nokta: usize, pub bant: Option<f32>, pub montsuz: bool, pub oran: f32 }

fn v(p: [f32; 2]) -> V3 { [p[0], 0.0, p[1]] }

impl World {
    pub(super) fn noktalari_denetle(&self) -> Result<(), String> {
        let n = &self.noktalar;
        let ad = n.hatlar.iter().flat_map(|h| [&h.giris, &h.cikis]).chain(n.kabinler.iter().map(|k| &k.dugum));
        for a in ad { if !self.names.contains_key(a) { return Err(format!("kontrol düğümü yok: {a}")); } }
        // en kalabalık parti üç kişidir
        if n.hatlar.iter().any(|h| h.sira.len() < 3 || h.dagil.len() < 3) || n.bagaj.bekle.is_empty() { return Err("kontrol durakları eksik".into()); }
        for g in &n.gorevliler {
            let sinir = match g.gorev.as_str() { "kabin" => n.kabinler.len(), "ekran" | "arama" => n.hatlar.len(), _ => usize::MAX };
            if g.yer >= sinir { return Err(format!("görevlinin noktası yok: {} {}", g.gorev, g.yer)); }
        }
        Ok(())
    }

    pub(super) fn gorevlileri_koy(&mut self) {
        let (mut g, mut p) = (0, 0);
        for m in self.noktalar.gorevliler.clone() {
            let (tur, n) = if m.tur == "pasaport" { (Kind::Pasaport, &mut p) } else { (Kind::Guvenlik, &mut g) };
            let sablon = *n; *n += 1;
            self.spawn_staff(tur, sablon, v(m.konum));
            let a = self.agents.last_mut().unwrap();
            a.heading = m.yon; a.busy = true;
        }
    }

    /// Bell Attendant'ın bagajla beklediği yer: her birinin kendi köşesi var.
    pub(super) fn bagaj_bekleme(&self, b: usize) -> Vec<V3> {
        let l = &self.noktalar.bagaj.bekle;
        vec![self.node("XW"), v(l[self.agents[b].template as usize % l.len()])]
    }

    pub(super) fn bos_kabin(&self, gelis: bool) -> Option<usize> {
        self.noktalar.kabinler.iter().enumerate().position(|(k, q)| q.gelis == gelis && self.kabin_dolu[k].is_none())
    }
    pub(super) fn kabini(&self, i: usize) -> Option<usize> { self.kabin_dolu.iter().position(|k| *k == Some(self.agents[i].uid)) }

    /// Kabinin önüne varmış partinin lideri (yoldaki parti sayılmaz).
    fn kabinde(&self, k: usize) -> Option<usize> {
        let (u, p) = (self.kabin_dolu[k]?, self.node(&self.noktalar.kabinler[k].dugum));
        self.agents.iter().find(|a| a.uid == u && !a.moving && dist(a.pos, p) < 0.3).map(|a| a.id)
    }

    /// Boş hat varsa partiyi hatta alır.
    pub(super) fn hatta_gir(&mut self, i: usize) -> bool {
        let Some(hat) = self.hat_dolu.iter().position(|h| h.is_none()) else { return false };
        self.hat_dolu[hat] = Some(self.agents[i].uid);
        let h = self.noktalar.hatlar[hat].clone();
        let parti: Vec<usize> = std::iter::once(i).chain(self.agents.iter().filter(|a| a.alive && a.id != i && a.follow.is_some_and(|f| f.0 == i)).map(|a| a.id)).collect();
        let mut sira = 0;
        for q in parti {
            let (misafir, cocuk) = (self.agents[q].kind == Kind::Guest, self.agents[q].template == 4);
            let mut yol = self.path(self.agents[q].pos, if misafir { &h.giris } else { &h.cikis });
            if misafir { yol.push(v(h.sira[sira])); }
            let sure = if cocuk { self.rng.range(8.0, 12.0) } else { self.rng.range(20.0, 32.0) };
            let aranacak = self.rng.next() < ARAMA_PAYI && !cocuk;
            let a = &mut self.agents[q];
            a.kontrol = Some(Kontrol { hat, sira, faz: if misafir { Faz::Sira } else { Faz::Personel }, tepsi: None, yol, yi: 1, t: 0.0, sure, aranacak });
            if misafir { sira += 1; }
        }
        true
    }

    /// Aynı hatta, önündeki kişilerin en geride kalanının fazı.
    fn ondeki(&self, i: usize) -> Option<Faz> {
        let k = self.agents[i].kontrol.as_ref()?;
        self.agents.iter().filter_map(|a| a.kontrol.as_ref()).filter(|q| q.hat == k.hat && q.sira < k.sira && q.faz != Faz::Personel).map(|q| q.faz).min()
    }

    /// Bandın başında yeni tepsiye yer yok.
    fn bant_basi_dolu(&self, hat: usize) -> bool {
        self.agents.iter().filter_map(|a| a.kontrol.as_ref()).any(|k| k.hat == hat && k.tepsi.is_some_and(|s| s < BANT_BAS + TEPSI_ARA))
    }

    /// Kişiyi fazının duraklarında yürütür; vardıysa `true`.
    fn duraga(&mut self, i: usize, butce: &mut f32) -> bool {
        let a = &mut self.agents[i];
        let k = a.kontrol.as_mut().unwrap();
        while k.yi < k.yol.len() {
            let t = k.yol[k.yi];
            let d = dist(a.pos, t);
            if d < 1e-3 { k.yi += 1; continue; }
            if *butce <= 0.0 { return false; }
            a.heading = (t[0] - a.pos[0]).atan2(t[2] - a.pos[2]); a.moving = true;
            let adim = a.speed * *butce;
            if adim >= d { a.pos = [t[0], 0.0, t[2]]; *butce -= d / a.speed; k.yi += 1; }
            else { let u = adim / d; a.pos = [a.pos[0] + (t[0] - a.pos[0]) * u, 0.0, a.pos[2] + (t[2] - a.pos[2]) * u]; *butce = 0.0; return false; }
        }
        true
    }

    fn faza(&mut self, i: usize, faz: Faz, yol: &[[f32; 2]]) {
        let k = self.agents[i].kontrol.as_mut().unwrap();
        k.faz = faz; k.t = 0.0; k.yi = 0; k.yol = yol.iter().map(|p| v(*p)).collect();
    }

    pub(super) fn kontrol_adim(&mut self, i: usize, dt: f32) {
        let mut butce = dt;
        for _ in 0..8 {
            if !self.duraga(i, &mut butce) { return; }
            let k = self.agents[i].kontrol.clone().unwrap();
            let h = self.noktalar.hatlar[k.hat].clone();
            let on = self.ondeki(i);
            // durakta: kalan süre bekleyişe sayılır
            let (yon, sure) = match k.faz {
                Faz::Sira => (h.gecis_yon, 0.0),
                Faz::Koy => (h.bant_yon, k.sure),
                Faz::Gecis => (h.gecis_yon, 0.0),
                Faz::Arama => (h.arama_yon, ARAMA_SN),
                Faz::Al => (h.bant_yon, k.sure * 0.8),
                Faz::Gecti | Faz::Personel => (h.gecis_yon, f32::MAX),
            };
            let bekler = match k.faz {
                Faz::Sira => on.is_some_and(|f| f <= Faz::Gecis) || self.bant_basi_dolu(k.hat),
                Faz::Al => k.tepsi != Some(BANT_SON),
                _ => false,
            };
            let a = &mut self.agents[i];
            a.moving = false; a.heading = yon;
            if bekler { return; }
            let q = a.kontrol.as_mut().unwrap();
            let kullan = butce.min((sure - q.t).max(0.0));
            q.t += kullan; butce -= kullan;
            if q.t < sure - 1e-4 { return; }
            match k.faz {
                Faz::Sira => { self.agents[i].kontrol.as_mut().unwrap().tepsi = Some(BANT_BAS); self.faza(i, Faz::Koy, &[h.kose_on, h.koy]); }
                Faz::Koy => self.faza(i, Faz::Gecis, &[h.kapi_on, h.kapi_son]),
                Faz::Gecis => {
                    if k.aranacak { self.faza(i, Faz::Arama, &[h.arama]); }
                    else if on.is_none_or(|f| f >= Faz::Gecti) { self.faza(i, Faz::Al, &[h.al]); }
                    else { return; }
                }
                Faz::Arama => {
                    if on.is_some_and(|f| f < Faz::Gecti) { return; }
                    self.faza(i, Faz::Al, &[h.al]);
                }
                Faz::Al => {
                    let a = &mut self.agents[i]; a.gecis += 1; a.kontrol.as_mut().unwrap().tepsi = None;
                    self.faza(i, Faz::Gecti, &[h.kose_son, h.dagil[k.sira]]);
                }
                Faz::Gecti | Faz::Personel => return,
            }
        }
    }

    /// Bantlar, hattı boşaltan partiler ve görevlilerin durumu.
    pub(super) fn noktalar_adim(&mut self, dt: f32) {
        for hat in 0..self.hat_dolu.len() {
            let mut parti: Vec<usize> = self.agents.iter().filter(|a| a.kontrol.as_ref().is_some_and(|k| k.hat == hat && k.faz != Faz::Personel)).map(|a| a.id).collect();
            parti.sort_by_key(|&i| self.agents[i].kontrol.as_ref().unwrap().sira);
            // eşya konurken bant durur; öndeki tepsi alınmadan arkadaki sona gelmez
            let mut sinir = BANT_SON;
            for &i in &parti {
                let k = self.agents[i].kontrol.as_mut().unwrap();
                if let Some(s) = k.tepsi { let y = if k.faz > Faz::Koy { (s + BANT_HIZ * dt).min(sinir.max(s)) } else { s }; k.tepsi = Some(y); sinir = y - TEPSI_ARA; }
            }
            if self.hat_dolu[hat].is_some() && parti.iter().all(|&i| { let k = self.agents[i].kontrol.as_ref().unwrap(); k.faz == Faz::Gecti && k.yi >= k.yol.len() }) {
                for a in self.agents.iter_mut() { if a.kontrol.as_ref().is_some_and(|k| k.hat == hat) { a.kontrol = None; } }
                self.hat_dolu[hat] = None;
            }
        }
        if let Some((_, Some(s))) = self.bagaj.as_mut() { *s = (*s + BANT_HIZ * dt).min(BANT_SON); }
        // görevliler: 0 bekliyor, 1 kontrol ediyor, 2 üst arıyor
        let ilk = self.agents.iter().position(|a| matches!(a.kind, Kind::Guvenlik | Kind::Pasaport)).unwrap_or(0);
        for g in 0..self.noktalar.gorevliler.len() {
            let m = &self.noktalar.gorevliler[g];
            let faz = |f: Faz| self.agents.iter().any(|a| a.kontrol.as_ref().is_some_and(|k| k.hat == m.yer && k.faz == f && k.yi >= k.yol.len()));
            let is = match m.gorev.as_str() {
                "ekran" => self.agents.iter().any(|a| a.kontrol.as_ref().is_some_and(|k| k.hat == m.yer && k.tepsi.is_some_and(|s| s > BANT_BAS && s < BANT_SON))) as u8,
                "arama" => if faz(Faz::Arama) { 2 } else { self.hat_dolu[m.yer].is_some() as u8 },
                "bagaj" => self.bagaj.is_some_and(|b| b.1.is_some()) as u8,
                "kabin" => self.kabinde(m.yer).is_some() as u8,
                _ => 0,
            };
            self.agents[ilk + g].step = is;
        }
    }

    /// Kontrol noktalarındaki kişilerin anlık durumu.
    pub fn kontrol_gorunum(&self) -> Vec<Gorunum> {
        let mut out = Vec::new();
        for a in self.agents.iter().filter(|a| a.alive) {
            if let Some(k) = a.kontrol.as_ref().filter(|k| k.faz != Faz::Personel) {
                let vardi = k.yi >= k.yol.len();
                let oran = match k.faz { Faz::Koy => k.t / k.sure, Faz::Al => k.t / (k.sure * 0.8), _ => 0.0 };
                let durum = match k.faz { Faz::Arama if !vardi => Faz::Gecis, f => f } as u8;
                let montsuz = match k.faz { Faz::Koy => oran > 0.35, Faz::Gecis | Faz::Arama => true, Faz::Al => oran < 0.7, _ => false };
                out.push(Gorunum { uid: a.uid, durum, nokta: k.hat, bant: k.tepsi, montsuz, oran });
            } else if let Some(f) = a.spa {
                let (durum, oran) = match f { super::SpaFaz::Yatakta { gecen, sure } => (9, (gecen / sure).min(1.0)), _ => (10, 0.0) };
                out.push(Gorunum { uid: a.uid, durum, nokta: 0, bant: None, montsuz: durum == 9, oran });
            } else if a.kind == Kind::Guest && !a.moving {
                // kabinin önünde duran parti
                if let Some(n) = (0..self.kabin_dolu.len()).find(|&n| self.kabinde(n) == Some(a.party)) { out.push(Gorunum { uid: a.uid, durum: 7, nokta: n, bant: None, montsuz: false, oran: 0.0 }); }
            } else if let Some((u, s)) = self.bagaj && u == a.uid { out.push(Gorunum { uid: u, durum: 8, nokta: 0, bant: s, montsuz: false, oran: 0.0 }); }
        }
        out
    }
}
