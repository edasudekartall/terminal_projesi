//! Akış adımlarını JSON olarak dışa aktarır (WebAssembly yüklenemezse arayüzün yedeği).
fn main() {
    println!(
        "{{\"departure\":{},\"arrival\":{}}}",
        terminal_engine::journey_steps("departure"),
        terminal_engine::journey_steps("arrival")
    );
}
