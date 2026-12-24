# Terminal dijital ikiz

Genel Havacılık (C-VIP) terminalinin tarayıcıda gezilen 3B dijital ikizi. Yolcu ve personel akışı Rust ile simüle edilir.

## Yapı

```
schema/terminal.schema.json   tek veri şeması (metre)
data/terminal.json            terminal verisi (tools/build_data.py üretir)
data/varsayimlar.md           belgede olmayan ölçüler ve yorumlar
engine/                       Rust: ortak veri modeli, doğrulama ve simülasyon (WASM)
web/                          React + TypeScript + Three.js arayüz ve 3B sahne
web/public/bina/              hazır bina ve mobilya modelleri, dokular, ışık haritaları
tools/kabuk.py                çatı, cephe ve asma kat geometrisi
tools/build_data.py           yerleşim, mobilya ve yürüme yolları
tools/rota_kontrol.py         yürüme yollarını duvar ve mobilyaya karşı denetler
tools/blender/                model, doku ve ışık haritası üretimi (Blender Python modülü)
tools/sikistir.mjs            modelleri web için sıkıştırır (paketle.mjs web biçimine çevirir)
tools/karakter/               karakterlerin kaynak dosyaları
tools/gltest/                 sahneyi tarayıcısız çizip denetler
prototype/                    önceki denemeler (dokunulmadan saklanıyor)
```

## Çalıştırma

```bash
cargo test --manifest-path engine/Cargo.toml
node --test web/test/*.test.ts         # Node 22.18+; paket kurulumu istemez
cd web && npm install && npm run dev   # http://localhost:5173
```

Yerleşim veya görünüm değiştiğinde üretim sırası:

```bash
cd tools
python build_data.py && python rota_kontrol.py
python blender/dokular.py && python blender/katalog.py && python blender/mimari.py
python blender/isikuv.py
python blender/pisir.py gok zemin,tavan,ic,duvar 28 2     # gunes1, gunes2, yapay ve disisik için de
python blender/birlesim.py && python blender/ortam.py gunduz   # gunbatimi ve gece için de
python blender/aktar.py && node sikistir.mjs GIRDI.glb CIKTI.glb
node paketle.mjs dosya CIKTI.glb CIKTI.json                # GLB ve HDR dosyaları web'e bu biçimde konur
```

## Terminalde yürüme

Sahnede ok veya WASD tuşlarına basınca kişi gözüyle yürüyüş başlar (`web/src/yuru/`).

| Tuş | İş |
|---|---|
| W A S D | ileri, sola, geri, sağa |
| ↑ ↓ | ileri, geri |
| ← → | sola, sağa dön |
| Fareyle sürükle | etrafa bak |
| Shift | hızlı yürü |
| E | cam asansöre bin |
| Esc | yürüyüşü bitir |

Duvar, cam ve mobilyadan geçilmez; üst katlara merdivenle veya cam asansörle çıkılır. Kurallar `engel.ts` içinde. `tools/gltest/erisim.ts` girişten hangi alanlara yürünebildiğini, `yuru-yol.ts` uçtan uca yolları, `dene-yuru.mjs` tuşları denetler.

## Gün denemesi

Alt çubuktaki **Gün denemesi**, 07:00–24:00 arasını 24 farklı tohumla koşar ve bekleme salonu, lounge ve A la Carte için saat saat misafir sayısını gösterir. Trafik 2×, 4× ve 6× iken bağımsız günler toplanır; motorda misafirler birbirini bekletmediği için bu, doluluk açısından daha sık gelişe denktir. Motora kuyruk veya masa sınırı eklenirse bu yöntem geçerliliğini yitirir. Hesap `web/src/sim/gunHesap.ts` içinde.

## Kanıt durumu

Her kayıtta `evidence` alanı var: `dogrulanmis` (belgede yazılı), `gorsel_yorum` (plan veya görselden oranla okunmuş), `varsayim` (belgede yok). Ayrıntılar `data/varsayimlar.md` içinde.
