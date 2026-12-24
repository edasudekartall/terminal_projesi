#!/bin/sh
# Rust simülasyonunu web için derler: web/src/sim/pkg. Gerekenler: rustup target add wasm32-unknown-unknown; cargo install wasm-bindgen-cli --version 0.2.130
set -e
cd "$(dirname "$0")/../engine"
cargo build --release --target wasm32-unknown-unknown -p terminal-sim
wasm-bindgen --target web --out-dir ../web/src/sim/pkg target/wasm32-unknown-unknown/release/terminal_sim.wasm
