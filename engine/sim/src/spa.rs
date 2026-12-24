//! Spa: isteyen giden misafir yemekten sonra asma kattaki spaya çıkar, spa görevlisi masaj yapar.
//! Aynı anda tek misafir alınır. Partinin geri kalanı ve GE masada bekler. Süreler ve pay varsayımdır.

use super::*;

/// Giden partilerde liderin masaj isteme payı.
pub const SPA_PAYI: f32 = 0.4;
/// Sıra dolu olduğunda bekleme sınırı (sn); sonra misafir vazgeçer.
const SIRA_SN: f32 = 600.0;
/// Yatağa uzanma ve kalkma (sn).
pub const YATMA_SN: f32 = 6.0;

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SpaVeri { pub dugum: String, pub yatis: f32, pub ev: V3, pub ev_yon: f32, pub is: V3, pub is_yon: f32 }

/// Misafirin spadaki durumu; `None` ise spayla işi yok.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum SpaFaz { Yolda, Yatakta { gecen: f32, sure: f32 }, Donus }

impl World {
    /// Boşsa görevliyi ayırır. Doluysa bekler; `true` dönünce sıradaki göreve geçilir.
    pub(super) fn spa_sor(&mut self, i: usize, dt: f32, atla: usize) -> bool {
        self.agents[i].moving = false;
        if self.spa_dolu.is_none() {
            self.spa_dolu = Some(self.agents[i].uid);
            self.agents[i].spa = Some(SpaFaz::Yolda);
            self.advance(i);
            return true;
        }
        self.agents[i].wait += dt;
        if self.agents[i].wait < SIRA_SN { return false; }
        // vazgeçti: masaj görevlerini atla, uçağı beklenenden erken iste
        let ti = self.agents[i].ti;
        let sure: f32 = self.agents[i].tasks[ti..=ti + atla].iter().map(|t| match t { Task::Masaj(s) => *s, _ => 0.0 }).sum();
        let bilet = self.agents[i].bilet;
        if let Some(b) = self.biletler.iter_mut().find(|b| Some(b.id) == bilet) { b.kalan -= sure; }
        self.agents[i].ti += atla;
        self.advance(i);
        true
    }

    /// Yatakta geçen süre; masaj yalnız görevli başındayken ilerler. Bitince `true`.
    pub(super) fn masaj(&mut self, i: usize, sure: f32, butce: &mut f32) -> bool {
        let basinda = self.agents.iter().any(|a| a.kind == Kind::Spa && a.step == 2);
        let yon = self.spa.yatis;
        let a = &mut self.agents[i];
        a.moving = false; a.heading = yon;
        let gecen = match a.spa { Some(SpaFaz::Yatakta { gecen, .. }) => gecen, _ => 0.0 };
        let sinir = if basinda || gecen >= sure - YATMA_SN { sure } else { YATMA_SN };
        let kullan = butce.min((sinir - gecen).max(0.0));
        *butce -= kullan;
        a.spa = Some(SpaFaz::Yatakta { gecen: gecen + kullan, sure });
        if gecen + kullan < sure - 1e-3 { return false; }
        a.spa = Some(SpaFaz::Donus); a.masaj += 1;
        self.spa_dolu = None;
        self.advance(i);
        true
    }

    /// Spa görevlisi: boşken kapıya bakar, misafir uzanınca yatağın yanına geçer.
    pub(super) fn spa_adim(&mut self, dt: f32) {
        let Some(g) = self.agents.iter().position(|a| a.kind == Kind::Spa) else { return };
        let misafir = self.spa_dolu.and_then(|u| self.agents.iter().find(|a| a.uid == u && a.alive)).map(|a| a.spa);
        if self.spa_dolu.is_some() && misafir.is_none() { self.spa_dolu = None; }
        // son saniyelerde misafir kalkarken geri çekilir
        let calis = matches!(misafir, Some(Some(SpaFaz::Yatakta { gecen, sure })) if gecen >= YATMA_SN - 1e-3 && gecen < sure - YATMA_SN);
        let (hedef, yon) = if calis { (self.spa.is, self.spa.is_yon) } else { (self.spa.ev, self.spa.ev_yon) };
        let a = &mut self.agents[g];
        let d = dist(a.pos, hedef);
        let adim = a.speed * dt;
        a.moving = d > adim.max(1e-3);
        if a.moving {
            a.heading = (hedef[0] - a.pos[0]).atan2(hedef[2] - a.pos[2]);
            for k in [0, 2] { a.pos[k] += (hedef[k] - a.pos[k]) * adim / d; }
        } else { a.pos = hedef; a.heading = yon; }
        a.step = if calis && !a.moving { 2 } else { misafir.is_some() as u8 };
    }
}
