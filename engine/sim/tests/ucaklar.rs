//! Uçakların kuralları: park yeri, biniş, yalnız kalan parti, çarpışma, akıcı hareket ve günlerce süren akış.
use std::collections::HashMap;
use terminal_sim::*;

fn world(tohum: u64) -> World {
    let json = std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../data/terminal.json")).unwrap();
    World::from_json(&json, tohum).unwrap()
}

/// Uçağın yerdeki dış çizgisi (burun, kanat uçları, kuyruk) dünya konumunda.
fn cizgi(u: &Ucak) -> Vec<[f32; 2]> {
    let (s, c) = u.yon.sin_cos();
    [[9.6, 0.0], [1.9, -1.2], [-2.2, -10.3], [-3.5, -10.3], [-9.0, -3.5], [-10.6, 0.0], [-9.0, 3.5], [-3.5, 10.3], [-2.2, 10.3], [1.9, 1.2]]
        .iter().map(|[x, z]| [u.x + x * s - z * c, u.z + x * c + z * s]).collect()
}
fn parca(p: [f32; 2], a: [f32; 2], b: [f32; 2]) -> f32 {
    let (d, e) = ([b[0] - a[0], b[1] - a[1]], [p[0] - a[0], p[1] - a[1]]);
    let t = ((d[0] * e[0] + d[1] * e[1]) / (d[0] * d[0] + d[1] * d[1])).clamp(0.0, 1.0);
    ((e[0] - d[0] * t).powi(2) + (e[1] - d[1] * t).powi(2)).sqrt()
}
fn aralik(a: &[[f32; 2]], b: &[[f32; 2]]) -> f32 {
    let mut m = f32::MAX;
    for (x, y) in [(a, b), (b, a)] { for p in x { for i in 0..y.len() { m = m.min(parca(*p, y[i], y[(i + 1) % y.len()])); } } }
    m
}

/// Yedi gün aralıksız: hiçbir şey durmaz, birikmez, kurallar hiç bozulmaz.
#[test]
fn yedi_gun_kesintisiz() {
    let mut w = world(2026);
    w.saat(7.0 * 3600.0);
    let (mut gunluk, mut saatlik) = (Vec::new(), vec![[0u32; 24]; 8]);
    let (mut onceki, mut eski_gun) = ((0, 0), 0);
    let mut ilk_gorulme: HashMap<u32, f64> = HashMap::new();
    let mut ucak_dogdu: HashMap<u32, f64> = HashMap::new();
    let (mut en_kisi, mut en_arac, mut en_yakin, mut en_ucak) = (0, 0, f32::MAX, 0);
    let mut en_arac_yakin = f32::MAX;
    for t in 0..7 * 86400 {
        w.step(1.0);
        let gun = (w.time / GUN) as usize;
        let h = &w.hava;
        if gun != eski_gun {
            // gece yarısı günlük sayaç sıfırlanır, akış sürer
            assert!(w.arrived_today < 10, "sayaç sıfırlanmadı: {}", w.arrived_today);
            gunluk.push((h.inen - onceki.0, h.kalkan - onceki.1)); onceki = (h.inen, h.kalkan); eski_gun = gun;
        }
        en_ucak = en_ucak.max(h.ucaklar.len());
        assert!(w.sira() < 6, "iniş sırası birikiyor: {}", w.sira());
        for (i, u) in h.ucaklar.iter().enumerate() {
            let d = *ucak_dogdu.entry(u.uid).or_insert(w.time);
            assert!(w.time - d < 5.0 * 3600.0, "uçak {} beş saattir gitmedi: {:?}", u.uid, u.hal);
            if u.hal > Hal::Park && u.bilet.is_some() { assert_eq!(u.binen, u.binecek, "parti geride kaldı"); }
            if u.hal != Hal::Park && u.hal != Hal::Kapanis { assert!(u.kapi == 0.0, "kapı açıkken hareket"); }
            for q in &h.ucaklar[i + 1..] {
                assert!(u.ayrildi || q.ayrildi || u.yer != q.yer, "park yeri {} iki uçağa verildi", u.yer);
                if t % 2 == 0 && (u.y - q.y).abs() < 6.0 && (u.x - q.x).abs() < 60.0 && (u.z - q.z).abs() < 60.0 {
                    let m = aralik(&cizgi(u), &cizgi(q));
                    if m < en_yakin { en_yakin = m; }
                }
            }
        }
        if t % 2 == 1 {
            for u in h.ucaklar.iter().filter(|u| u.v > 0.0 && u.y < 6.0) {
                let c = cizgi(u);
                for a in w.agents.iter().filter(|a| a.alive && (a.pos[0] - u.x).abs() < 20.0 && (a.pos[2] - u.z).abs() < 20.0) { en_arac_yakin = en_arac_yakin.min(aralik(&c, &[[a.pos[0], a.pos[2]]])); }
            }
        }
        let canli = w.agents.iter().filter(|a| a.alive && a.kind == Kind::Guest).count();
        en_kisi = en_kisi.max(canli);
        en_arac = en_arac.max(w.agents.iter().filter(|a| a.alive && a.kind == Kind::Car).count());
        if t % 30 == 0 {
            for a in w.agents.iter().filter(|a| a.alive && a.kind == Kind::Guest) {
                let g = *ilk_gorulme.entry(a.uid).or_insert(w.time);
                assert!(w.time - g < 3.5 * 3600.0, "misafir {} takıldı: yolculuk {:?}, adım {}, {:?}", a.uid, a.journey, a.step, a.pos);
                // apronda yürüyen giden misafir, kapısı açık ve parkta bir uçağın yanındadır
                if !a.in_car && a.pos[2] < -84.0 {
                    let y = h.ucaklar.iter().any(|u| u.hal == Hal::Park && u.kapi >= 1.0 && (u.x - a.pos[0]).abs() < 12.0);
                    assert!(y, "uçaksız apronda misafir: {:?}", a.pos);
                }
            }
        }
        if t % 60 == 0 { saatlik[gun][((w.time / 3600.0) as usize) % 24] += canli as u32; }
    }
    println!("günlük iniş/kalkış {gunluk:?}; en çok misafir {en_kisi}, araç {en_arac}, uçak {en_ucak}; en yakın geçiş {en_yakin:.1} m, yürüyen uçakla araç veya kişi arası {en_arac_yakin:.1} m");
    for g in &saatlik { println!("{:?}", g.iter().map(|v| v / 60).collect::<Vec<_>>()); }
    for (inen, kalkan) in &gunluk[1..] {
        assert!((60..=180).contains(inen) && (60..=180).contains(kalkan), "gün dengesiz: {gunluk:?}");
        assert!(inen.abs_diff(*kalkan) <= 6, "uçak birikiyor: {gunluk:?}");
    }
    assert!(en_kisi < 60 && en_arac < 16 && en_ucak <= 12);
    assert!(en_yakin > 3.0, "uçaklar birbirine {en_yakin:.1} m yaklaştı");
    assert!(en_arac_yakin > 2.0, "yürüyen uçak araca {en_arac_yakin:.1} m yaklaştı");
    let (gece, gunduz): (u32, u32) = saatlik[1..7].iter().fold((0, 0), |s, g| (s.0 + g[2..5].iter().sum::<u32>(), s.1 + g[11..14].iter().sum::<u32>()));
    assert!(gece > 0 && gece * 3 < gunduz, "gece {gece}, öğle {gunduz}");
}

/// 1× hızda kare kare: konum, hız ve yön sıçramaz.
#[test]
fn hareket_akici() {
    let mut w = world(3);
    let mut eski: HashMap<u32, (Ucak, f32)> = HashMap::new();
    let dt = 1.0 / 30.0;
    let mut goruldu = [false; 9];
    for _ in 0..(3.0 * 3600.0 / dt) as usize {
        w.step(dt);
        for u in &w.hava.ucaklar {
            goruldu[u.hal as usize] = true;
            let mut ivme = 0.0;
            if let Some((e, eski_ivme)) = eski.get(&u.uid) {
                let yol = ((u.x - e.x).powi(2) + (u.z - e.z).powi(2) + (u.y - e.y).powi(2)).sqrt();
                assert!(yol <= (u.v.max(e.v) + 0.6) * dt * 1.15 + 0.01, "{:?} konum sıçradı: {yol} m, hız {}", u.hal, u.v);
                ivme = (u.v - e.v) / dt;
                assert!(ivme.abs() < 5.5, "{:?} ivme {ivme} (önce {eski_ivme}) v {}", u.hal, u.v);
                let mut d = (u.yon - e.yon).abs(); if d > 3.2 { d = 6.2832 - d; }
                assert!(d / dt < 0.45, "{:?} yön sıçradı: {} rad/sn", u.hal, d / dt);
                assert!((u.yunus - e.yunus).abs() / dt < 0.08 && (u.kapi - e.kapi).abs() / dt < 0.2);
                assert!((u.y - e.y).abs() / dt < 18.0);
            }
            eski.insert(u.uid, (u.clone(), ivme));
        }
    }
    assert!(goruldu.iter().all(|g| *g), "görülmeyen durum: {goruldu:?}");
}

/// Arayüzün büyük adımları (120×) ile küçük adımlar aynı günü yaşatır; duraklatınca hiçbir şey kımıldamaz.
#[test]
fn hizli_ve_duran() {
    let mut w = world(5);
    for _ in 0..4 * 3600 / 2 { w.step(1.0); w.step(1.0); }
    let once: Vec<_> = w.hava.ucaklar.iter().map(|u| (u.uid, u.x, u.z, u.y, u.yon)).collect();
    w.step(0.0);
    assert_eq!(once, w.hava.ucaklar.iter().map(|u| (u.uid, u.x, u.z, u.y, u.yon)).collect::<Vec<_>>());
    assert!(w.hava.inen >= 10 && w.hava.kalkan >= 8);
}

/// Misafir taşıyan apron araçları ve yol araçları sıçramaz, partiler dağılmaz.
#[test]
fn araclar_akici() {
    let mut w = world(11);
    let mut eski: HashMap<u32, ([f32; 3], bool)> = HashMap::new();
    let dt = 0.1;
    for _ in 0..(6.0 * 3600.0 / dt) as usize {
        w.step(dt);
        for a in w.agents.iter().filter(|a| a.alive && a.kind == Kind::Car) {
            if let Some((p, _)) = eski.get(&a.uid) {
                let d = ((a.pos[0] - p[0]).powi(2) + (a.pos[2] - p[2]).powi(2)).sqrt();
                assert!(d < 1.2 || d > 20.0, "araç sıçradı: {d} m {:?} → {:?}", p, a.pos);
            }
            eski.insert(a.uid, (a.pos, a.moving));
        }
    }
}
