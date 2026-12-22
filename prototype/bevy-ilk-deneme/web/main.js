import init from "./pkg/scene.js";

const loading = document.getElementById("loading");
const list = document.getElementById("data-list");

async function loadData() {
  try {
    const res = await fetch("/api/data");
    const rows = await res.json();
    list.replaceChildren(
      ...rows.map((row) => {
        const li = document.createElement("li");
        const name = document.createElement("span");
        const note = document.createElement("span");
        name.textContent = row.name;
        note.textContent = row.note;
        li.append(name, note);
        return li;
      }),
    );
  } catch {
    list.innerHTML = "<li>Veri alınamadı</li>";
  }
}

loadData();

// Bevy uygulaması kendi döngüsünü başlatır; ilk kare çizildiğinde
// yükleme ekranını kaldırıyoruz.
requestAnimationFrame(() => setTimeout(() => loading.classList.add("done"), 400));
init().catch((err) => {
  // Bevy, tarayıcıda olay döngüsünü bir istisna ile başlatır; bu beklenen bir durum.
  if (!String(err).includes("Using exceptions for control flow")) console.error(err);
});
