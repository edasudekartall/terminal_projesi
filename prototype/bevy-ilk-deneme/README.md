# terminal_projesi

Rust ile yazılmış, 3D sahneli bir web uygulaması.

- **3D sahne:** Bevy (WebAssembly olarak tarayıcıda çalışır, WebGL2)
- **Sunucu:** Axum (`web/` klasörünü yayınlar, `/api/data` ucundan veri verir)
- **Arayüz (HUD):** sahnenin üstünde koyu, cam görünümlü HTML/CSS paneller

## Kurulum

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.130 --locked
```

## Çalıştırma

```bash
./build.sh
cargo run -p server
```

Sonra tarayıcıda http://127.0.0.1:8080 adresini aç.

## Kontroller

| Tuş | İşlev |
| --- | --- |
| Fare sol tuş + sürükle | Kamerayı döndür |
| Tekerlek | Yakınlaş / uzaklaş |
| W A S D | Hareket |
| T | Işık modu: gün batımı → öğle → gece |

## Klasörler

```
crates/scene   Bevy 3D sahne
crates/server  Axum sunucu ve veri API'si
web/           index.html, style.css, main.js (HUD)
```
