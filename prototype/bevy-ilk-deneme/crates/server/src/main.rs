//! Axum sunucusu: `web/` klasörünü yayınlar ve veriler için bir API ucu sunar.
//! Gerçek veriler gelince `/api/data` bu verileri döndürecek.

use axum::{Json, Router, routing::get};
use serde::Serialize;
use tower_http::services::ServeDir;

#[derive(Serialize)]
struct Zone {
    name: &'static str,
    note: &'static str,
}

async fn data() -> Json<Vec<Zone>> {
    Json(vec![
        Zone { name: "Avlu", note: "örnek veri" },
        Zone { name: "Fabrika binası", note: "örnek veri" },
    ])
}

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/api/data", get(data))
        .fallback_service(ServeDir::new("web"));

    let addr = "127.0.0.1:8080";
    let listener = tokio::net::TcpListener::bind(addr).await.expect("port açılamadı");
    println!("http://{addr} adresinde çalışıyor");
    axum::serve(listener, app).await.expect("sunucu durdu");
}
