//! JETEX İGA dijital ikiz — simülasyon motoru.
//!
//! Bu aşamada motor, sunumdaki (C-VIP Terminal, s.13–14) giden ve gelen yolcu
//! akışlarını yapılandırılmış veri olarak tutar ve basit bir zaman adımlı
//! simülasyon iskeleti sağlar. Operasyon aşamasında (mimari onaylandıktan sonra)
//! personel atama, görev geçmişi ve paralel bagaj akışı buraya eklenecek.
//!
//! Tüm olaylar SİMÜLASYONDUR; canlı havalimanı sistemlerine bağlı değildir.

use serde::Serialize;
use wasm_bindgen::prelude::*;

#[derive(Serialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "snake_case")]
pub enum Role {
    Passenger,
    GuestExperienceAgent,
    BellAttendant,
    ValetAttendant,
    Police,
}

#[derive(Serialize, Clone, Copy, Debug)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    Departure,
    Arrival,
}

/// Bir akış adımı. `track` aynı anda yürüyen paralel akışları ayırır:
/// "passenger" ana yolcu akışı, "baggage" bagaj akışı, "documents" pasaport/bilet akışı.
#[derive(Serialize, Clone, Copy, Debug)]
pub struct Step {
    pub no: u8,
    pub track: &'static str,
    pub actor: Role,
    pub zone: &'static str,
    pub title: &'static str,
    /// Kaynak: sunumun hangi sayfası.
    pub source: &'static str,
}

const DEPARTURE: &[Step] = &[
    Step { no: 1, track: "passenger", actor: Role::ValetAttendant, zone: "entrance", title: "Yolcu terminale gelir ve aracını valeye bırakır", source: "s.13 adım 1" },
    Step { no: 2, track: "passenger", actor: Role::GuestExperienceAgent, zone: "reception", title: "Yolcu ayrı bir girişten terminale alınır ve bekleme salonuna geçer", source: "s.13 adım 2" },
    Step { no: 3, track: "passenger", actor: Role::GuestExperienceAgent, zone: "lounge", title: "Dedike yolcu hizmet memuru atanır; uçağa ilk mi son mu binmek istediği sorulur", source: "s.13 adım 3" },
    Step { no: 4, track: "passenger", actor: Role::GuestExperienceAgent, zone: "lounge", title: "İçecek ikramı", source: "s.13 adım 4" },
    Step { no: 5, track: "passenger", actor: Role::GuestExperienceAgent, zone: "lounge", title: "iPad ile alakart menüden seçim", source: "s.13 adım 5" },
    Step { no: 6, track: "passenger", actor: Role::Passenger, zone: "alacarte-bar", title: "Yemek", source: "s.13 adım 6" },
    Step { no: 7, track: "passenger", actor: Role::Passenger, zone: "dutyfree-center", title: "Retail alanlarını ziyaret", source: "s.13 adım 7" },
    Step { no: 8, track: "passenger", actor: Role::GuestExperienceAgent, zone: "lounge", title: "Memur uçuşu takip eder ve yolcuyu uçağa davet eder", source: "s.13 adım 8" },
    Step { no: 9, track: "passenger", actor: Role::Police, zone: "passport-dep", title: "Polis kontrolü (gerekli durumda)", source: "s.13 adım 9" },
    Step { no: 10, track: "passenger", actor: Role::GuestExperienceAgent, zone: "departure-gate", title: "Lüks araçla uçağa transfer; boarding agent'a teslim", source: "s.13 adım 10" },
    Step { no: 1, track: "baggage", actor: Role::BellAttendant, zone: "reception", title: "Yolcunun bagajı alınır", source: "s.13 bagaj akışı" },
    Step { no: 2, track: "baggage", actor: Role::GuestExperienceAgent, zone: "baggage-screening", title: "Bagaj X-ray'den geçirilir (agent işlem yapar)", source: "s.13 bagaj akışı" },
    Step { no: 3, track: "baggage", actor: Role::BellAttendant, zone: "baggage-screening", title: "Bagaj bekleme odasına alınır", source: "s.13 bagaj akışı" },
    Step { no: 4, track: "baggage", actor: Role::BellAttendant, zone: "departure-gate", title: "Bagaj transfer aracına yüklenir", source: "s.13 bagaj akışı" },
    Step { no: 1, track: "documents", actor: Role::GuestExperienceAgent, zone: "checkin", title: "Pasaport ve bilet alınır", source: "s.13 belge akışı" },
    Step { no: 2, track: "documents", actor: Role::GuestExperienceAgent, zone: "checkin", title: "Check-in işlemi yapılır (agent işlem yapar)", source: "s.13 belge akışı" },
    Step { no: 3, track: "documents", actor: Role::GuestExperienceAgent, zone: "passport-dep", title: "Pasaport ve bilet polis kontrolü öncesi yolcuya teslim edilir", source: "s.13 belge akışı" },
];

const ARRIVAL: &[Step] = &[
    Step { no: 1, track: "passenger", actor: Role::GuestExperienceAgent, zone: "apron", title: "Yolcu dedike memur tarafından uçak kapısında karşılanır", source: "s.14 adım 1" },
    Step { no: 2, track: "passenger", actor: Role::GuestExperienceAgent, zone: "apron", title: "Lüks araçla terminale götürülür", source: "s.14 adım 2" },
    Step { no: 3, track: "passenger", actor: Role::Police, zone: "passport-arr", title: "Pasaport işlemleri yapılır", source: "s.14 adım 3" },
    Step { no: 4, track: "passenger", actor: Role::GuestExperienceAgent, zone: "lounge", title: "Yolcunun isteği varsa lounge'a alınır (2 saat hakkı)", source: "s.14 adım 4" },
    Step { no: 5, track: "passenger", actor: Role::GuestExperienceAgent, zone: "lounge", title: "İkramlar yapılır; yolcu terminaldeyken valeye haber verilir", source: "s.14 adım 5" },
    Step { no: 6, track: "passenger", actor: Role::ValetAttendant, zone: "entrance", title: "Yolcuya aracına kadar eşlik edilir, terminalden ayrılır", source: "s.14 adım 6" },
    Step { no: 1, track: "baggage", actor: Role::BellAttendant, zone: "apron", title: "Bagaj direkt uçaktan alınır, terminale götürülür", source: "s.14 bagaj akışı" },
    Step { no: 2, track: "baggage", actor: Role::GuestExperienceAgent, zone: "baggage-screening", title: "Bagaj X-ray'den geçirilir (agent işlem yapar)", source: "s.14 bagaj akışı" },
    Step { no: 3, track: "baggage", actor: Role::BellAttendant, zone: "baggage-screening", title: "Bagaj bekleme odasına alınır", source: "s.14 bagaj akışı" },
    Step { no: 4, track: "baggage", actor: Role::BellAttendant, zone: "entrance", title: "Bagaj yolcunun aracına yüklenir", source: "s.14 bagaj akışı" },
];

pub fn steps(kind: Kind) -> &'static [Step] {
    match kind {
        Kind::Departure => DEPARTURE,
        Kind::Arrival => ARRIVAL,
    }
}

/// Bir yolcu senaryosunun ilerleyişi: her paralel akış için kaçıncı adımda olduğu.
#[derive(Serialize, Clone, Debug)]
pub struct Journey {
    pub id: u32,
    pub kind: Kind,
    pub flight: String,
    /// (akış adı, tamamlanan adım sayısı, toplam adım)
    pub progress: Vec<(&'static str, u8, u8)>,
}

impl Journey {
    fn new(id: u32, kind: Kind, flight: String) -> Self {
        let mut progress: Vec<(&'static str, u8, u8)> = Vec::new();
        for s in steps(kind) {
            match progress.iter_mut().find(|p| p.0 == s.track) {
                Some(p) => p.2 += 1,
                None => progress.push((s.track, 0, 1)),
            }
        }
        Self { id, kind, flight, progress }
    }

    /// Her akışı bir adım ilerletir. Tüm akışlar bittiyse `true` döner.
    fn advance(&mut self) -> bool {
        for p in &mut self.progress {
            if p.1 < p.2 {
                p.1 += 1;
            }
        }
        self.progress.iter().all(|p| p.1 >= p.2)
    }
}

#[wasm_bindgen]
#[derive(Default)]
pub struct Simulation {
    next_id: u32,
    journeys: Vec<Journey>,
}

#[wasm_bindgen]
impl Simulation {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Simulation {
        Simulation::default()
    }

    /// Yeni yolcu senaryosu ekler. `kind`: "departure" veya "arrival".
    pub fn add_journey(&mut self, kind: &str, flight: &str) -> u32 {
        let kind = if kind == "arrival" { Kind::Arrival } else { Kind::Departure };
        self.next_id += 1;
        self.journeys.push(Journey::new(self.next_id, kind, flight.to_string()));
        self.next_id
    }

    /// Senaryoyu bir operasyon adımı ilerletir.
    pub fn next_step(&mut self, id: u32) -> bool {
        self.journeys
            .iter_mut()
            .find(|j| j.id == id)
            .map(|j| j.advance())
            .unwrap_or(false)
    }

    /// Tüm senaryoların anlık durumu (JSON).
    pub fn snapshot(&self) -> String {
        serde_json::to_string(&self.journeys).unwrap_or_else(|_| "[]".into())
    }
}

/// Giden veya gelen akışın adımları (JSON). `kind`: "departure" veya "arrival".
#[wasm_bindgen]
pub fn journey_steps(kind: &str) -> String {
    let kind = if kind == "arrival" { Kind::Arrival } else { Kind::Departure };
    serde_json::to_string(steps(kind)).unwrap_or_else(|_| "[]".into())
}

#[wasm_bindgen]
pub fn engine_version() -> String {
    env!("CARGO_PKG_VERSION").into()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn departure_has_ten_passenger_steps() {
        let n = steps(Kind::Departure).iter().filter(|s| s.track == "passenger").count();
        assert_eq!(n, 10);
    }

    #[test]
    fn arrival_has_six_passenger_steps() {
        let n = steps(Kind::Arrival).iter().filter(|s| s.track == "passenger").count();
        assert_eq!(n, 6);
    }

    #[test]
    fn journey_completes() {
        let mut sim = Simulation::new();
        let id = sim.add_journey("arrival", "TK001");
        let mut done = false;
        for _ in 0..10 {
            done = sim.next_step(id);
        }
        assert!(done);
    }
}
