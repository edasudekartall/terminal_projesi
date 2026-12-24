# Açık kaynaklar ve veriler

Simülasyondaki varsayımları denetlemek ve projeyi geliştirmek için kullanılabilecek yayınlar, veriler, araçlar ve modeller. Hepsi 24.12.2026'da okundu. "Lisans" sütunu kaynağın kendi sayfasında yazanı verir; yazmıyorsa öyle belirtilir. Bir dosya projeye kopyalanmadan önce lisansı yeniden bakılmalıdır.

## Varsayımların yayınlarla karşılaştırması

| Konu | Projedeki değer | Yayındaki değer | Kaynak | Not |
|---|---|---|---|---|
| Yürüme hızı | 1,25 m/sn (±%8) | ortalama 80,5 m/dk = 1,34 m/sn, standart sapma 15,9 m/dk = 0,27 m/sn | S. B. Young, 1999, [TRR 1674](https://trid.trb.org/view/492019); sayılar [arXiv 1804.02526](https://arxiv.org/pdf/1804.02526), s. 20'deki alıntıdan | Büyük havalimanı ölçümü. Ortalama yakın, kişiler arası fark projede daha küçük |
| Uçuş başına misafir | giden parti 1–3 kişi (ortalama yaklaşık 2), gelen parti 1 kişi | uçuş başına yaklaşık 4,7 yolcu | [EBAA ekonomik raporu 2017](https://www.ebaa.org/app/uploads/2018/01/EBAA-Economic-report-2017_compressed.pdf), s. 22, Şekil 4 notu | Avrupa iş havacılığı ortalaması. Bir uçuşun yolcuları birden çok partiyle gelebilir; doluluk şimdilik düşük kalıyor olabilir |
| Bekleme alanında kişi başı yer | kullanılmıyor | A düzeyi en az 1,2 m², C düzeyi 0,7–0,9 m² | [TCRP Web Document 6](https://www.trb.org/publications/tcrp/tcrp_webdoc_6-d.pdf), Tablo 4-1 | Toplu taşıma için ayakta bekleme düzeyleri. Oturulan bir salon için alt sınırdır, hedef değil |

Bu tablodaki hiçbir değer simülasyona işlenmedi. Bir değer değiştirildiğinde `varsayimlar.md` de güncellenmelidir.

## Veri

| Kaynak | Ne sağlar | Koşul |
|---|---|---|
| [EUROCONTROL araştırma verisi (ADRR)](https://www.eurocontrol.int/dashboard/aviation-data-research) | Uçuş kayıtları, planlanan ve gerçekleşen rotalar | Ücretsiz; akademik veya kurumsal e-postayla kayıt, onay ve kullanım koşulları gerekir. Ar-Ge kullanımı içindir |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Yol, bina ve arazi geometrisi | ODbL; "© OpenStreetMap contributors" atfı gerekir |

## Biçim ve yazılım

| Kaynak | Ne işe yarar | Lisans |
|---|---|---|
| [IMDF 1.0.0 (OGC 20-094)](https://docs.ogc.org/cs/20-094/index.html) | İç mekân haritası için ortak biçim: kat, alan, açıklık, sabit eşya. `terminal.json` alanları buna çevrilebilir | Telifsiz kullanılabilir (IMDF Terms of Use) |
| [JuPedSim](https://pypi.org/project/jupedsim) | Kalabalıkta kişilerin birbirini etkilediği yaya simülasyonu; projedeki motoru dışarıdan karşılaştırmak için | LGPL 3 veya sonrası |
| [PedPy](https://github.com/PedestrianDynamics) | Yaya izlerinden yoğunluk ve akış ölçümü | MIT |
| [streets.gl](https://github.com/strandedkitty/streets-gl) | OpenStreetMap'ten tarayıcıda 3B şehir çizimi; dış saha için örnek | MIT |
| [3DStreet](https://github.com/3dstreet/3dstreet) | Tarayıcıda 3B sahne düzenleyici | Kod AGPL 3, modeller çoğunlukla ticari olmayan CC BY-NC: yalnız örnek alınmalı, kopyalanmamalı |

## Model ve doku

| Kaynak | İçerik | Lisans |
|---|---|---|
| [Poly Haven](https://polyhaven.com/license) | Model, doku ve ortam ışığı | CC0; atıf zorunlu değil |

## Benzer çalışmalar

- [San Francisco'nun bir bölümü, three.js ile oyun](https://harpreetsahota.substack.com/p/grand-theft-gpu-san-silicon): OpenStreetMap geometrisi, yayalar için yürüme ağı, araçlar için yol grafiği. Çıkan ders: kaldırım ve duvar konumunu her sistem ayrı tahmin etmemeli, hepsi tek veriden okumalı. Bu projede o tek veri `terminal.json`.
- [Roadarium](https://discourse.threejs.org/t/roadarium-drive-the-real-streets-of-119-cities-in-your-browser/95169): 119 şehrin yolları tarayıcıda. Bir kullanıcı telefonunda sahnenin bembeyaz kaldığını yazmış, geliştirici bellek kullanımından şüphelenmiş (doğrulanmamış). Bu proje de telefonda denenmeli.
