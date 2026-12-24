# Terminal dijital ikiz

Genel Havacılık (C-VIP) terminalinin tarayıcıda gezilen 3B dijital ikizi. Yolcu ve personel akışı Rust ile simüle edilir.

## Yapı

```
schema/terminal.schema.json   tek veri şeması (metre)
data/terminal.json            terminal verisi (tools/build_data.py üretir)
data/varsayimlar.md           belgede olmayan ölçüler ve yorumlar
data/kaynaklar.md             açık yayın, veri, araç ve modeller; varsayımlarla karşılaştırma
engine/                       Rust: ortak veri modeli, doğrulama ve simülasyon (WASM)
web/                          React + TypeScript + Three.js arayüz ve 3B sahne
web/public/bina/              hazır bina ve mobilya modelleri, dokular, ışık haritaları
tools/kabuk.py                çatı, cephe ve asma kat geometrisi
tools/build_data.py           yerleşim, mobilya ve yürüme yolları
tools/simulasyon-derle.sh     Rust simülasyonunu web için derler (web/src/sim/pkg)
tools/rota_kontrol.py         yürüme yollarını denetler, üst üste eşya arar
tools/blender/                model, doku ve ışık haritası üretimi (Blender Python modülü)
tools/sikistir.mjs            modelleri web için sıkıştırır (paketle.mjs web biçimine çevirir)
tools/karakter/               kişi modellerini paketleyen betik (kaynak ve lisans: web/public/karakter/KAYNAK.md)
tools/gltest/                 sahneyi tarayıcısız çizip denetler
prototype/                    önceki denemeler (dokunulmadan saklanıyor)
```

## Çalıştırma

```bash
cargo test --manifest-path engine/Cargo.toml
node --test web/test/*.test.ts         # Node 22.18+; paket kurulumu istemez
cd web && npm install && npm run dev   # http://localhost:5173
```

`web/.npmrc`, `postprocessing` paketi three 0.188'i henüz desteklediğini bildirmediği için eş paket denetimini gevşetir; o olmadan kurulum durur.

Her PR'da `.github/workflows/denetim.yml` Rust testlerini, web derlemesini, testleri ve yürüyüş yollarını çalıştırır. Aynı yürüyüş denetimleri elle:

```bash
node tools/gltest/calistir.mjs yuru-yol   # girişten salonlara ve üst katlara yollar
node tools/gltest/calistir.mjs erisim     # hangi alana yürünebiliyor
node tools/gltest/calistir.mjs oyun       # zıplama, araba ve jet kuralları
```

Sahneyi tarayıcısız çizen araçlar için önce `cd tools/gltest && npm install`, sonra `node tools/gltest/calistir.mjs kare gunduz resepsiyon` veya (web derlenmişken) `node tools/gltest/dene-yuru.mjs giris`. Görüntüler `tools/gltest/cikti` içine yazılır.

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

## Uçaklar ve günlük akış

Uçaklar `engine/sim/src/ucak.rs` içinde yürür: iniş, taksi, park, kapı ve merdiven, kalkış. Pist, park yeri ve park yolu aynı anda tek uçağa verilir. Gelen misafir inen uçaktan iner; giden misafir ancak uçağı parkta, kapısı açık ve hazırsa davet edilir, uçak da partisi binmeden kapıyı kapatmaz. Günler gece yarısından sonra kesilmeden sürer; günlük sayaçlar sıfırlanır, takvim ilerler, ışık isteğe bağlı olarak saati izler. Kurallar `engine/sim/tests/ucaklar.rs` içinde yedi günlük koşuyla denenir.

`Sim.ucaklar()` uçakları, `Sim.agents()` kişileri ve araçları verir. Motor değişince `tools/simulasyon-derle.sh` çalıştırılır.

## Güvenlik ve pasaport

Personel 21 kişidir: 4 GE, 4 Bell Attendant, 7 güvenlik görevlisi, 5 pasaport memuru, 1 spa görevlisi. Kurallar `engine/sim/src/kontrol.rs`, yerler `sim.kontrol` (tools/build_data.py) içindedir.

Giden parti terminale girerken ve uçağa davetten sonra iki güvenlik hattından boş olana girer; bir hatta aynı anda tek parti bulunur. Her kişi sırayla montunu, çantasını ve telefonunu tepsiye koyar, tepsi x-ray'den geçerken metal dedektörden yürür, bazen üstü aranır, sonra eşyasını alır. Davetten sonra ve ülkeye girişte pasaport kabinde incelenir. Personel dedektörün yanındaki geçidi kullanır. Bavullar bagaj x-ray'inden sırayla geçer.

`Sim.kontrol()` kontrol noktalarındaki kişileri verir. Kurallar `engine/sim/tests/guvenlik.rs` içinde denenir.

## Spa

Giden partilerin yaklaşık onda dördünde partiyi getiren misafir masaj ister. Yemekten sonra dairesel merdivenle asma kattaki spaya çıkar, yüzüstü uzanır, spa görevlisi masaj yapar; sonra masada bekleyen partisinin yanına döner. Aynı anda tek misafir alınır; sıra 10 dakikada açılmazsa misafir vazgeçer. Kurallar `engine/sim/src/spa.rs`, durak ve yol `sim.spa` (tools/build_data.py) içindedir; `engine/sim/tests/spa.rs` dener.

## Terminalde yürüme

Sahnede ok veya WASD tuşlarına basınca kişi gözüyle yürüyüş başlar (`web/src/yuru/`).

| Tuş | İş |
|---|---|
| W A S D | ileri, sola, geri, sağa |
| ↑ ↓ | ileri, geri |
| ← → | sola, sağa dön |
| Fareyle sürükle | etrafa bak |
| Shift | hızlı yürü |
| Boşluk | zıpla; alçak masa ve koltukların üstüne çıkılabilir |
| E veya F | yakındaki arabaya ya da jete bin, taşıttan in, asansörü kullan |
| Esc | yürüyüşü bitir |

### Araba ve jet kullanma

Duran arabaların, otoparktaki araçların ve parktaki jetlerin yanına gidip E'ye basınca binilir. Apronun terminale yakın kenarında her zaman boş bir jet bekler.

| Tuş | Araba | Jet |
|---|---|---|
| W / S | gaz / fren ve geri | gaz / gazı kes ve fren |
| A / D | direksiyon | dönüş |
| Boşluk | el freni | yüksel (kalkış hızı yaklaşık 165 km/sa) |
| Shift | | alçal |
| Fareyi sürükle | etrafa bak | etrafa bak |
| E veya F | in (dururken) | in (yerde ve dururken) |

Alınan taşıt bırakıldığı yerde kalır, simülasyondaki yolcu akışı bundan etkilenmez; **Araçları yerine koy** hepsini eski yerine döndürür. Fizik `web/src/yuru/surus.ts`, binilebilen taşıtlar `tasitlar.ts` içindedir.

Yürürken sağda mini harita görünür: baktığın yön yukarıdadır, noktalar simülasyondaki kişi ve araçlardır.

Duvar, cam ve mobilyadan geçilmez; üst katlara merdivenle veya cam asansörle çıkılır. Kurallar `engel.ts` içinde. `tools/gltest/erisim.ts` girişten hangi alanlara yürünebildiğini, `yuru-yol.ts` uçtan uca yolları, `dene-yuru.mjs` tuşları denetler.

## Gün denemesi

Alt çubuktaki **Gün denemesi**, 07:00–24:00 arasını 24 farklı tohumla koşar ve bekleme salonu, lounge ve A la Carte için saat saat misafir sayısını gösterir. Trafik 2×, 4× ve 6× iken bağımsız günler toplanır; bu, doluluk açısından daha sık gelişe yakındır. Güvenlik hatlarında ve pasaport kabinlerinde ise partiler birbirini bekler; artan trafikte bu kuyrukların uzaması gün denemesinde görünmez. Hesap `web/src/sim/gunHesap.ts` içinde.

## Kanıt durumu

Her kayıtta `evidence` alanı var: `dogrulanmis` (belgede yazılı), `gorsel_yorum` (plan veya görselden oranla okunmuş), `varsayim` (belgede yok). Ayrıntılar `data/varsayimlar.md` içinde.
