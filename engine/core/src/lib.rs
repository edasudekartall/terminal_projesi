//! Terminal verisinin Rust tarafı. 3B sahne ve 2B plan ile aynı JSON dosyasını okur.
//! Simülasyon (5. aşama) bu çekirdeğin üzerine eklenecek.

use serde::{Deserialize, Serialize};
use std::collections::HashSet;

pub type P2 = [f64; 2];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Evidence {
    Dogrulanmis,
    GorselYorum,
    Varsayim,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Meta {
    pub name: String,
    pub units: String,
    #[serde(default)]
    pub updated: Option<String>,
    #[serde(default)]
    pub phase: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Floor {
    pub id: String,
    pub name: String,
    pub elevation: f64,
    pub height: f64,
    #[serde(default)]
    pub evidence: Option<Evidence>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Space {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub floor_id: String,
    pub polygon: Vec<P2>,
    #[serde(default)]
    pub capacity: Option<u32>,
    pub evidence: Evidence,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Wall {
    pub id: String,
    pub kind: String,
    pub floor_id: String,
    pub path: Vec<P2>,
    pub height: f64,
    pub thickness: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Opening {
    pub id: String,
    pub wall_id: String,
    pub at: P2,
    pub width: f64,
    pub height: f64,
    pub kind: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Dims {
    pub w: f64,
    pub d: f64,
    pub h: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CatalogEntry {
    pub id: String,
    pub name: String,
    pub category: String,
    pub dims: Dims,
    pub model: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    pub id: String,
    pub catalog_id: String,
    #[serde(default)]
    pub space_id: Option<String>,
    pub floor_id: String,
    pub position: [f64; 3],
    pub rotation: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Terminal {
    pub schema_version: String,
    pub meta: Meta,
    pub floors: Vec<Floor>,
    pub spaces: Vec<Space>,
    pub walls: Vec<Wall>,
    #[serde(default)]
    pub openings: Vec<Opening>,
    pub catalog: Vec<CatalogEntry>,
    pub items: Vec<Item>,
}

/// Çokgen alanı (m²), shoelace formülü.
pub fn polygon_area(p: &[P2]) -> f64 {
    let n = p.len();
    let mut s = 0.0;
    for i in 0..n {
        let a = p[i];
        let b = p[(i + 1) % n];
        s += a[0] * b[1] - b[0] * a[1];
    }
    s.abs() / 2.0
}

/// Nokta çokgenin içinde mi (ışın yöntemi).
pub fn point_in_polygon(pt: P2, p: &[P2]) -> bool {
    let mut inside = false;
    let n = p.len();
    let mut j = n - 1;
    for i in 0..n {
        let (xi, zi) = (p[i][0], p[i][1]);
        let (xj, zj) = (p[j][0], p[j][1]);
        if (zi > pt[1]) != (zj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - zi) / (zj - zi) + xi {
            inside = !inside;
        }
        j = i;
    }
    inside
}

pub fn load(json: &str) -> Result<Terminal, serde_json::Error> {
    serde_json::from_str(json)
}

/// Verinin kendi içinde tutarlı olup olmadığını kontrol eder. Hata listesini döner.
pub fn validate(t: &Terminal) -> Vec<String> {
    let mut errs = Vec::new();
    if t.meta.units != "m" {
        errs.push(format!("birim 'm' olmalı, '{}' bulundu", t.meta.units));
    }
    let floors: HashSet<&str> = t.floors.iter().map(|f| f.id.as_str()).collect();
    let cats: HashSet<&str> = t.catalog.iter().map(|c| c.id.as_str()).collect();
    let walls: HashSet<&str> = t.walls.iter().map(|w| w.id.as_str()).collect();
    let mut ids = HashSet::new();
    for s in &t.spaces {
        if !floors.contains(s.floor_id.as_str()) {
            errs.push(format!("alan {}: bilinmeyen kat {}", s.id, s.floor_id));
        }
        if s.polygon.len() < 3 || polygon_area(&s.polygon) <= 0.0 {
            errs.push(format!("alan {}: geçersiz çokgen", s.id));
        }
        if !ids.insert(s.id.as_str()) {
            errs.push(format!("tekrarlanan kimlik {}", s.id));
        }
    }
    for w in &t.walls {
        if w.height <= 0.0 || w.thickness <= 0.0 {
            errs.push(format!("duvar {}: yükseklik ve kalınlık pozitif olmalı", w.id));
        }
    }
    for o in &t.openings {
        if !walls.contains(o.wall_id.as_str()) {
            errs.push(format!("açıklık {}: bilinmeyen duvar {}", o.id, o.wall_id));
        }
    }
    for it in &t.items {
        if !cats.contains(it.catalog_id.as_str()) {
            errs.push(format!("eşya {}: katalogda yok {}", it.id, it.catalog_id));
        }
        if !floors.contains(it.floor_id.as_str()) {
            errs.push(format!("eşya {}: bilinmeyen kat {}", it.id, it.floor_id));
        }
        if !ids.insert(it.id.as_str()) {
            errs.push(format!("tekrarlanan kimlik {}", it.id));
        }
    }
    errs
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn square_area() {
        let sq = [[0.0, 0.0], [2.0, 0.0], [2.0, 3.0], [0.0, 3.0]];
        assert!((polygon_area(&sq) - 6.0).abs() < 1e-9);
        assert!(point_in_polygon([1.0, 1.0], &sq));
        assert!(!point_in_polygon([3.0, 1.0], &sq));
    }
}
