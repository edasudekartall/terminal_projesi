# Varsayımlar ve görsel yorumlar

Belgede yazmayan her ölçü burada listelenir. Gerçek bilgi geldiğinde `data/terminal.json` içindeki ilgili kayıt güncellenir ve `evidence` alanı değişir.

| Konu | Kullanılan değer | Durum | Not |
|---|---|---|---|
| Giriş katı döşeme kotu | ±0,00 m | varsayım | |
| Batı asma kat kotu | +5,50 m | görsel yorum | Plandaki +5.50 etiketi |
| Doğu asma kat kotu | +3,50 m | görsel yorum | Plandaki +3.50 etiketi |
| Çatı yükseklikleri | orta bölümde en çok 16 m, yanlarda 14 m | varsayım | Fotoğraflardaki cam bölmelerinden oranlandı |
| Çatının on hunisi | plandaki daireler | görsel yorum | Eğim ve tavan şeritleri fotoğraflardan |
| Giriş kemeri ve döner kapı | genişlik 5,1–14,3 m, yükseklik 3,5–4,9 m | görsel yorum | Fotoğraf ve videodan |
| İç duvar kalınlığı | 0,20–0,35 m | varsayım | |
| Mobilya ölçüleri | fotoğraftan oranla | varsayım | Katalogda tek tek |
| Lounge kapasitesi | 60 kişi | varsayım | |
| Mescit, WC ve crew lounge iç düzeni | plan ve mescit fotoğrafları | görsel yorum | Crew lounge ve WC'nin genel fotoğrafı yok |
| Süitlerin iç düzeni | tek süitin fotoğrafı bütün süitlere uygulandı | varsayım | |
| Üst kat banyo, mutfak, toplantı ve ofis kapıları, cephedeki dört çıkış kapısı | mantıklı yerler | varsayım | Yürüyüş için gerekli, planda işaretli değil |
| Yürüyüş | göz yüksekliği 1,65 m, basamak en çok 0,42 m | varsayım | |
| Bagaj, ofis, polis ve mutfak alanları | mantıklı yerleşim | varsayım | Fotoğraf yok |
| Dış saha (yol, bahçe, apron) | videodaki kuşbakışı kareler | görsel yorum | |
| Hava tarafı: pist, taksi yolları, altı park yeri, servis yolu | `data/terminal.json` içinde `sim.apron` | varsayım | Makul bir düzen kuruldu; gerçek bir meydanın yerleşimi değildir |
| İniş ve kalkış | eşikte 66, tekerde 57 m/s; 63 m/s'de yerden kesilme; pistte 2,1 m/s² yavaşlama | varsayım | Orta boy iş jeti için yuvarlak değerler; tek yön (doğu), tek pist |
| Taksi hızı | taksi yolunda 11, park yolunda 7, park yerinde 3,6 m/s; virajda yanal ivme 0,95 m/s² | varsayım | Burun tekerleği çizgiyi izler |
| Uçuş sayısı | günde yaklaşık 95 iniş ve 95 kalkış | varsayım | Önceki sürümün günlük misafir sayısından (yaklaşık 330) çıktı |
| Yerde hazırlık | misafirli gelen uçak 4–7 dk, boş gelen 2–4 dk; atanmazsa 15–30 dk sonra boş kalkar | varsayım | Uçak, misafiri davet edilmeden en geç birkaç dakika önce hazırdır |
| Gelen parti | 1–3 kişi | varsayım | Önceden hep 1 kişiydi; giden partiyle aynı dağılım |
| Gün içi yoğunluk | saat saat katsayı (`World::yogunluk`): gece 0,12–0,25, öğle ve akşam 1,65 | varsayım | Gündüz toplamı önceki sürüme yakın, gece daha sakin |
| Apron araçları | 5 araç, en çok 8,5 m/s | varsayım | |
| Işığın saati | gündüz 07–17, gün batımı 17–19, sonrası gece | varsayım | Mevsime göre değişmez |
| Güvenlik ve pasaport kadrosu | her hatta 2 görevli, üç x-ray'de birer, her kabinde bir memur | varsayım | GE ve Bell Attendant sayısı (4 ve 4) proje sahibinin kararı, 24.12.2026 |
| Güvenlik kontrolü | terminal girişinde ve davetten sonra; eşya koyma 20–32 sn, bant 0,22 m/s, üst araması %15 | varsayım | Personel yan geçidi kullanır, taranmaz |
| Pasaport incelemesi | gidiş 35–55 sn, geliş 60–110 sn, ek kişi başına 20 sn | varsayım | |
| Süit banyoları, WC, duş, mutfak, ofis ve servis odalarının donanımı | lavabo, klozet, duş, kabin, tezgah, dolap, masa | varsayım | Fotoğraf yok; duvar boyunca, kapı ve geçiş payı bırakılarak yerleştirildi (`tools/yerlestir.py`) |
| Üst üste binen eşya | en yakın boş yere kaydırıldı | proje sahibinin isteği, 24.12.2026 | Sığmayan dört parça kaldırıldı: süit 5 ve 6'nın kavisli kanepesi (yerine berjer), bir huni bahçesi, bir bar koltuğu |
| Araba ve jet sürüşü | araba en çok yaklaşık 150 km/sa, jet kalkışı 165 km/sa | varsayım | Oyun kolaylığı için; gerçek uçuş modeli değil |
| Batı lobu zemin kat mutfağı | kaldırıldı | proje sahibinin kararı, 24.12.2026 | Bar ile puro odası arasındaki kapalı bölüm boş; asma kattaki, sunumda etiketli mutfak duruyor |
| Spa | 1 görevli, masaj 15–25 dk, giden partilerin %40'ında bir kişi | varsayım | Görevli ve isteyene masaj proje sahibinin isteği, 24.12.2026; süre ve oran varsayım |
| Personel alanı (bodrum) | modellenmiyor | proje sahibinin kararı, 22.12.2026 | |
