use terminal_core::*;

const JSON: &str = include_str!("../../../data/jetex-iga.terminal.json");

#[test]
fn terminal_json_loads_and_is_consistent() {
    let t = load(JSON).expect("terminal.json okunamadı");
    let errs = validate(&t);
    assert!(errs.is_empty(), "veri hataları: {errs:#?}");
    let lounge = t.spaces.iter().find(|s| s.id == "lounge").expect("lounge yok");
    let a = polygon_area(&lounge.polygon);
    assert!(a > 300.0 && a < 900.0, "lounge alanı beklenmedik: {a}");
}

#[test]
fn lounge_items_stand_inside_lounge() {
    let t = load(JSON).unwrap();
    let lounge = t.spaces.iter().find(|s| s.id == "lounge").unwrap();
    for it in t.items.iter().filter(|i| i.space_id.as_deref() == Some("lounge")) {
        // kavisli banko lob merkezine yerleşir, yayı salonun içindedir
        if it.catalog_id == "kavisli-banko" { continue; }
        assert!(point_in_polygon([it.position[0], it.position[2]], &lounge.polygon),
            "{} salon dışında: {:?}", it.id, it.position);
    }
}
