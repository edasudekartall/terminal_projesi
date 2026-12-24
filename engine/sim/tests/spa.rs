use std::collections::{HashMap, HashSet};
use terminal_sim::*;

fn world(tohum: u64) -> World {
    let json = std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../data/terminal.json")).unwrap();
    World::from_json(&json, tohum).unwrap()
}
fn uzak(a: V3, b: V3) -> f32 { (0..3).map(|k| (a[k] - b[k]).powi(2)).sum::<f32>().sqrt() }

/// Üç gün, saniye saniye: tek görevli, tek misafir, masaj görevlinin başında yapılır, merdivende sıçrama olmaz.
#[test]
fn masaj_kurallari() {
    for tohum in [1, 2026, 77] {
        let mut w = world(tohum);
        let (ev, is) = (w.spa.ev, w.spa.is);
        let (mut yer, mut calisma, mut biten, mut bekleyen) = (HashMap::new(), HashMap::<u32, u32>::new(), HashSet::new(), HashSet::new());
        for _ in 0..3 * 24 * 3600 {
            w.step(1.0);
            let g: Vec<_> = w.agents.iter().filter(|a| a.kind == Kind::Spa).collect();
            assert_eq!(g.len(), 1);
            let g = g[0];
            assert!(g.alive && (g.pos[1] - ev[1]).abs() < 1e-3 && uzak(g.pos, ev) < uzak(ev, is) + 0.1, "görevli spadan çıktı: {:?}", g.pos);
            let yatan: Vec<_> = w.agents.iter().filter(|a| matches!(a.spa, Some(SpaFaz::Yatakta { .. }))).collect();
            assert!(yatan.len() <= 1, "yatakta iki kişi");
            assert!(w.agents.iter().filter(|a| matches!(a.spa, Some(SpaFaz::Yolda | SpaFaz::Yatakta { .. }))).count() <= 1, "görevli iki misafire söz verdi");
            if g.step == 2 {
                assert!(uzak(g.pos, is) < 1e-3 && yatan.len() == 1, "yatakta kimse yokken masaj");
                *calisma.entry(yatan[0].uid).or_default() += 1;
            }
            for a in w.agents.iter().filter(|a| a.alive && a.kind != Kind::Car) {
                if a.pos[1] > 0.0 && a.kind != Kind::Spa { assert!(a.kind == Kind::Guest && a.spa.is_some(), "üst katta işi olmayan: {:?} {:?}", a.kind, a.pos); }
                if a.spa.is_some() {
                    assert_eq!(a.party, a.id, "yalnız masajı isteyen çıkar");
                    if let Some(p) = yer.insert(a.uid, a.pos) { assert!(uzak(p, a.pos) < 2.0, "sıçradı: {p:?} → {:?}", a.pos); }
                    // partisi masada bekler
                    for q in w.agents.iter().filter(|q| q.alive && q.kind == Kind::Guest && q.party == a.id && q.id != a.id) { assert!(!q.moving && q.pos[1] == 0.0); bekleyen.insert(q.uid); }
                } else { yer.remove(&a.uid); }
                if a.masaj > 0 && a.spa.is_none() { assert_eq!(a.masaj, 1); assert!(a.pos[1] == 0.0); biten.insert(a.uid); }
            }
        }
        assert!(biten.len() > 20, "masaj yaptıran az: {}", biten.len());
        assert!(!bekleyen.is_empty(), "ailesi bekleyen misafir hiç denenmedi");
        for u in &biten { let s = calisma[u]; assert!((850..1500).contains(&s), "masaj süresi {s} sn"); }
        assert!(w.counters()[4] > 5, "uçağa binen az: {:?}", w.counters());
    }
}

/// Masaj isteyen de istemeyen de var; masaj yaptıran misafir sonunda uçağına biner.
#[test]
fn isteyen_cikar_ve_ucagina_biner() {
    let mut w = world(5);
    let (mut masajli, mut giden) = (HashSet::new(), HashMap::new());
    for _ in 0..3 * 24 * 3600 {
        w.step(1.0);
        for a in w.agents.iter().filter(|a| a.kind == Kind::Guest && a.journey == Journey::Departure && a.party == a.id) {
            if a.masaj > 0 { masajli.insert(a.uid); }
            if !a.alive { giden.insert(a.uid, a.masaj); }
        }
    }
    let (evet, toplam) = (giden.values().filter(|m| **m > 0).count(), giden.len());
    assert!(evet * 10 > toplam && evet * 2 < toplam, "{toplam} partiden {evet} masaj");
    assert!(masajli.len() <= evet + 4, "masaj yaptıran {} misafirden {evet} kişi uçtu", masajli.len());
}
