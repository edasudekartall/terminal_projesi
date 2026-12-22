//! Akış adımlarını JSON olarak dışa aktarır (WebAssembly yüklenemezse arayüzün yedeği).
fn main() {
    println!(
        "{{\"departure\":{},\"arrival\":{}}}",
        jetex_engine::journey_steps("departure"),
        jetex_engine::journey_steps("arrival")
    );
}
