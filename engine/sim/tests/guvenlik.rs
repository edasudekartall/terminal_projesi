//! Kontrol noktalarının kuralları: kimse kontrolsüz geçmez, herkes tek tek geçer, görevliler yerindedir.
use std::collections::{HashMap, HashSet};
use terminal_sim::*;

fn world(tohum: u64) -> World {
    let json = std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../data/terminal.json")).unwrap();
    World::from_json(&json, tohum).unwrap()
}
fn uzak(a: [f32; 3], b: [f32; 2]) -> f32 { ((a[0] - b[0]).powi(2) + (a[2] - b[1]).powi(2)).sqrt() }

#[test]
fn kadro_ve_gorev_yerleri() {
    let mut w = world(7);
    let say = |w: &World, k: Kind| w.agents.iter().filter(|a| a.alive && a.kind == k).count();
    assert_eq!((say(&w, Kind::Ge), say(&w, Kind::Bell), say(&w, Kind::Guvenlik), say(&w, Kind::Pasaport)), (4, 4, 7, 5));
    let g = w.noktalar.gorevliler.clone();
    for h in 0..w.noktalar.hatlar.len() { for is in ["ekran", "arama"] { assert_eq!(g.iter().filter(|m| m.gorev == is && m.yer == h).count(), 1, "hat {h} {is}"); } }
    for k in 0..w.noktalar.kabinler.len() { assert_eq!(g.iter().filter(|m| m.gorev == "kabin" && m.yer == k).count(), 1, "kabin {k}"); }
    let yer = |w: &World| -> Vec<_> { w.agents.iter().filter(|a| matches!(a.kind, Kind::Guvenlik | Kind::Pasaport)).map(|a| (a.uid, a.pos, a.heading, a.template)).collect() };
    let once = yer(&w);
    let mut isler = HashSet::new();
    // üç günde liste birkaç kez sıkıştırılır; görevliler yerinden kıpırdamaz
    for t in 0..72 * 3600 {
        w.step(1.0);
        for (a, m) in w.agents.iter().filter(|a| matches!(a.kind, Kind::Guvenlik | Kind::Pasaport)).zip(&g) { isler.insert((m.gorev.clone(), a.step)); }
        if t % 3600 == 0 { assert_eq!(once, yer(&w)); assert_eq!((say(&w, Kind::Ge), say(&w, Kind::Bell)), (4, 4)); }
    }
    for i in [("ekran", 1), ("arama", 1), ("arama", 2), ("bagaj", 1), ("kabin", 1)] { assert!(isler.contains(&(i.0.to_string(), i.1)), "{i:?} işi hiç yapılmadı"); }
}

/// Hatların ortasındaki çizgiyi içeri doğru aşan her misafir dedektör kapısından ve kontrolde geçer.
#[test]
fn kontrolsuz_gecis_yok() {
    for tohum in [1, 2026, 77] {
        let mut w = world(tohum);
        let h = w.noktalar.hatlar.clone();
        // birinci hattın ekseni: ileri yönde konum
        let (s, c) = h[0].gecis_yon.sin_cos();
        let orta: Vec<[f32; 2]> = h.iter().map(|q| [(q.kapi_on[0] + q.kapi_son[0]) / 2.0, (q.kapi_on[1] + q.kapi_son[1]) / 2.0]).collect();
        let ileri = |p: [f32; 3], o: [f32; 2]| (p[0] - o[0]) * s + (p[2] - o[1]) * c;
        let (mut eski, mut gecen, mut binen): (HashMap<u32, [f32; 3]>, u32, u32) = (HashMap::new(), 0, 0);
        let mut arandi = 0;
        for _ in 0..(20.0 * 3600.0 / 0.5) as usize {
            w.step(0.5);
            let k: HashMap<u32, Gorunum> = w.kontrol_gorunum().into_iter().map(|g| (g.uid, g)).collect();
            for hat in 0..h.len() {
                // hatta tek parti, kapıda tek kişi, bantta üst üste binmeyen tepsiler
                let hattaki: Vec<_> = w.agents.iter().filter(|a| a.alive && a.kind == Kind::Guest && a.kontrol.as_ref().is_some_and(|q| q.hat == hat)).collect();
                assert!(hattaki.iter().map(|a| a.party).collect::<HashSet<_>>().len() <= 1);
                assert!(hattaki.iter().filter(|a| uzak(a.pos, orta[hat]) < 0.8).count() <= 1, "kapıda iki kişi");
                let mut b: Vec<f32> = hattaki.iter().filter_map(|a| a.kontrol.as_ref().unwrap().tepsi).collect();
                b.sort_by(f32::total_cmp);
                assert!(b.windows(2).all(|q| q[1] - q[0] > 1.0), "tepsiler üst üste: {b:?}");
            }
            arandi += k.values().filter(|g| g.durum == 4).count();
            for a in w.agents.iter().filter(|a| a.alive && a.kind == Kind::Guest && a.journey == Journey::Departure && !a.in_car) {
                if let Some(e) = eski.insert(a.uid, a.pos) {
                    let bolgede = a.pos[0] < -4.0 && a.pos[0] > -17.0 && a.pos[2] > -5.5 && a.pos[2] < 7.0;
                    if bolgede && ileri(e, orta[0]) < 0.0 && ileri(a.pos, orta[0]) >= 0.0 {
                        let hat = a.kontrol.as_ref().unwrap_or_else(|| panic!("kontrolsüz geçiş: {:?}", a.pos)).hat;
                        assert!(uzak(a.pos, orta[hat]) < 1.3, "kapının dışından geçti: {:?}", a.pos);
                        let g = &k[&a.uid];
                        assert!(g.montsuz && g.bant.is_some_and(|s| s > kontrol_bas()), "eşyası banda konmadan geçti");
                        gecen += 1;
                    }
                }
                // uçağın yanına gelen misafir girişte ve davetten sonra iki kez x-ray'den, bir kez pasaporttan geçmiştir
                if a.pos[2] < -84.0 { assert!(a.gecis == 2 && a.pasaport == 1, "uçağa kontrolsüz geldi: {} {}", a.gecis, a.pasaport); binen += 1; }
            }
        }
        println!("tohum {tohum}: {gecen} dedektör geçişi, {arandi} arama anı");
        assert!(gecen > 100 && binen > 0 && arandi > 0);
    }
}
fn kontrol_bas() -> f32 { -2.7 }

/// Kabinde tek parti; gelen misafir lounge'a ancak pasaporttan geçince gider.
#[test]
fn pasaport() {
    let mut w = world(5);
    let kab = w.noktalar.kabinler.clone();
    let mut kullanilan = HashSet::new();
    for _ in 0..24 * 3600 {
        w.step(1.0);
        let g = w.kontrol_gorunum();
        for k in 0..kab.len() {
            let p: HashSet<usize> = g.iter().filter(|q| q.durum == 7 && q.nokta == k).map(|q| w.agents.iter().find(|a| a.uid == q.uid).unwrap().party).collect();
            assert!(p.len() <= 1, "kabin {k} iki partiye bakıyor");
            for l in &p {
                // memur kabinin içinde, lider önünde ve ona dönük
                let m = w.noktalar.gorevliler.iter().find(|m| m.gorev == "kabin" && m.yer == k).unwrap().konum;
                let a = &w.agents[*l];
                let bakis = (m[0] - a.pos[0]).atan2(m[1] - a.pos[2]);
                assert!(uzak(a.pos, m) < 2.0 && (a.heading - bakis).sin().abs() < 0.2 && (a.heading - bakis).cos() > 0.0, "kabin {k}: {:?} yön {}", a.pos, a.heading);
            }
            for l in &p { kullanilan.insert(k); assert_eq!(kab[k].gelis, w.agents[*l].journey == Journey::Arrival); }
        }
        for a in w.agents.iter().filter(|a| a.alive && a.kind == Kind::Guest && a.journey == Journey::Arrival && !a.in_car && a.party == a.id && a.step >= 3) {
            assert_eq!(a.pasaport, 1, "pasaportsuz gelen: {:?}", a.pos);
        }
    }
    assert!(kullanilan.contains(&0) && kullanilan.iter().any(|k| *k > 1), "{kullanilan:?}");
}

/// Kontrol noktaları tıkanmaz: hat bekleyen parti makul sürede geçer, yürüyüş sıçramaz.
#[test]
fn akici_ve_tikanmaz() {
    let mut w = world(9);
    let (mut eski, mut bekleme): (HashMap<u32, [f32; 3]>, HashMap<u32, f32>) = (HashMap::new(), HashMap::new());
    let (mut en, mut dolu, mut n) = (0.0f32, 0u32, 0u32);
    for _ in 0..48 * 3600 * 2 {
        w.step(0.5);
        let g = w.kontrol_gorunum();
        let hatta: HashSet<u32> = g.iter().filter(|q| q.durum <= 6).map(|q| q.uid).collect();
        n += 1; dolu += !hatta.is_empty() as u32;
        for a in w.agents.iter().filter(|a| a.alive && a.kind == Kind::Guest) {
            if hatta.contains(&a.uid) {
                if let Some(e) = eski.get(&a.uid) { assert!(uzak(a.pos, [e[0], e[2]]) < 1.0, "hatta sıçrama {:?} → {:?}", e, a.pos); }
                let b = bekleme.entry(a.uid).or_default(); *b += 0.5; en = en.max(*b);
            }
            eski.insert(a.uid, a.pos);
        }
    }
    println!("iki geçişte toplam en uzun {en} sn, hat dolu payı {:.2}", dolu as f32 / n as f32);
    assert!(en < 900.0, "hatta {en} sn");
}
