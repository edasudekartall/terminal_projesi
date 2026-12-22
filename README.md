# JETEX İGA dijital ikiz

JETEX İGA Genel Havacılık (C-VIP) terminalinin tarayıcıda gezilen 3B dijital ikizi. Sonraki aşamada yolcu ve personel akışı Rust ile simüle edilecek.

## Yapı

```
schema/terminal.schema.json   tek veri şeması (metre)
data/jetex-iga.terminal.json  terminal verisi (tools/build_data.py üretir)
data/varsayimlar.md           belgede olmayan ölçüler ve yorumlar
engine/core                   Rust: ortak veri modeli, doğrulama, ileride simülasyon
web/                          React + TypeScript + Three.js arayüz ve 3B sahne
prototype/                    önceki denemeler (dokunulmadan saklanıyor)
tools/                        veri üretim betikleri
```

## Çalıştırma

```bash
python3 tools/build_data.py            # veriyi üret
cargo test --manifest-path engine/Cargo.toml
cd web && npm install && npm run dev   # http://localhost:5173
```

## Kanıt durumu

Her kayıtta `evidence` alanı var: `dogrulanmis` (belgede yazılı), `gorsel_yorum` (plan veya görselden oranla okunmuş), `varsayim` (belgede yok). Ayrıntılar `data/varsayimlar.md` içinde.

## Aşamalar

1. Mimari öneri ve JSON şeması ✓
2. Tek C-VIP salonu (lounge), nihai görsel kalite ✓
3. Terminalin tamamı ve 2B plan
4. Düzenleme araçları ve eşya kataloğu
5. Rust simülasyonu: yolcu gelişi, bekleme, personel, yoğunluk haritası
