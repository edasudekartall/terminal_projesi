#!/bin/sh
# Rust simülasyonunu web için derler: web/src/sim/pkg. Gerekenler: rustup target add wasm32-unknown-unknown; cargo install wasm-bindgen-cli --version 0.2.130
set -e
cd "$(dirname "$0")/../engine"
# derlenen dosyaya bilgisayardaki klasör yolları yazılmasın
KOK="$(cd .. && pwd)"; AYRAC="$(printf '\037')"
export CARGO_ENCODED_RUSTFLAGS="--remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=/cargo${AYRAC}--remap-path-prefix=$KOK=/proje"
cargo build --release --target wasm32-unknown-unknown -p terminal-sim
wasm-bindgen --target web --out-dir ../web/src/sim/pkg "${CARGO_TARGET_DIR:-target}/wasm32-unknown-unknown/release/terminal_sim.wasm"
