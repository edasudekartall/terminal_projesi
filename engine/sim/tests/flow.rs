use terminal_sim::*;

fn world() -> World {
    let json = std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../data/terminal.json")).unwrap();
    World::from_json(&json, 7).unwrap()
}

#[test]
fn bir_gun_akisi() {
    let mut w = world();
    // 10 saatlik simülasyon, 1 sn adım
    for _ in 0..36000 { w.step(1.0); }
    let c = w.counters();
    assert!(c[0] > 20, "gelen misafir az: {:?}", c);
    assert!(c[4] > 5, "uçağa binen az: {:?}", c);
    assert_eq!(c[2], 21, "personel: 4 GE, 4 Bell Attendant, 7 güvenlik, 5 pasaport, 1 spa");
    // herkes terminal, apron ve giriş yolu sınırları içinde
    for a in w.agents.iter().filter(|a| a.alive) {
        assert!(a.pos[0].abs() < 200.0 && a.pos[2] > -100.0 && a.pos[2] < 240.0, "ajan dışarıda: {:?}", a.pos);
    }
}

#[test]
fn yol_bulma() {
    let w = world();
    let p = w.path([0.0, 0.0, 29.2], "T0");
    assert!(p.len() > 4);
    let last = p.last().unwrap();
    // batı lobu x = -50,5 … -17,1 arası (merkez -33,8, yarıçap 16,7)
    assert!(last[0] < -17.1 && last[0] > -50.5, "a la carte batı lobunda olmalı: {:?}", last);
}

/// Misafirini alan araç kaldırımdan ayrılır; araçlar gün boyunca birikmez.
#[test]
fn karsilama_araclari_birikmez() {
    let mut w = world();
    let mut en_cok = 0;
    for _ in 0..24 * 3600 {
        w.step(1.0);
        en_cok = en_cok.max(w.agents.iter().filter(|a| a.alive && a.kind == Kind::Car).count());
        for c in w.agents.iter().filter(|a| a.alive && a.kind == Kind::Car) {
            let lider = &w.agents[c.party];
            assert!(lider.alive || lider.journey == Journey::Departure, "misafiri giden araç hâlâ duruyor: {:?}", c.pos);
            assert!(!(lider.journey == Journey::Arrival && lider.in_car && lider.step >= 5), "yola çıkan misafirin aracı iki kez görünüyor");
        }
    }
    let filo = w.agents.iter().filter(|a| a.kind == Kind::Car && a.pos[2] < -10.0).count();
    assert!(filo <= 5 && en_cok < 14, "aynı anda en çok {en_cok} araç");
}

/// Liste sıkıştırıldığında da kimlik aynı kişiyi gösterir (kamera takibi buna dayanır).
#[test]
fn kimlikler_kalici() {
    let mut w = world();
    let mut kim = std::collections::HashMap::new();
    let mut onceki = w.agents.len();
    let mut sikistirma = 0;
    for _ in 0..72 * 3600 {
        w.step(1.0);
        if w.agents.len() < onceki { sikistirma += 1; }
        onceki = w.agents.len();
        for (i, a) in w.agents.iter().enumerate() {
            assert_eq!(a.id, i, "id listedeki yerdir");
            let k = (a.kind as u8, a.template, a.journey as u8);
            assert_eq!(*kim.entry(a.uid).or_insert(k), k, "kimlik {} başka birine geçti", a.uid);
        }
    }
    assert!(sikistirma > 0, "sıkıştırma hiç çalışmadı, test bir şey denemiyor");
}
