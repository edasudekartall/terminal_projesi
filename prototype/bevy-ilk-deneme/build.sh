#!/usr/bin/env bash
# 3D sahneyi tarayıcı için derler ve web/pkg altına koyar.
set -euo pipefail
cargo build --release -p scene --target wasm32-unknown-unknown
wasm-bindgen --target web --no-typescript --out-dir web/pkg --out-name scene \
  target/wasm32-unknown-unknown/release/scene.wasm
echo "Hazır. Sunucuyu başlatmak için: cargo run -p server"
