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
    assert_eq!(c[2], 6, "personel sayısı");
    // herkes terminal sınırları içinde
    for a in w.agents.iter().filter(|a| a.alive) {
        assert!(a.pos[0].abs() < 80.0 && a.pos[2] > -120.0 && a.pos[2] < 130.0, "ajan dışarıda: {:?}", a.pos);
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
