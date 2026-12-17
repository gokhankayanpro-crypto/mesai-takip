# Mesai Takip

Giriş-çıkış saatlerini kaydedip fazla mesai, pazar ve resmi tatil hakkını hesaplayan telefon uygulaması (PWA).
Hesap açılmaz, sunucu yoktur, internet gerekmez. **Bütün kayıtlar yalnızca telefonda saklanır**; bu depoda kişisel bilgi yoktur.

> Tahmini hesaptır, hukuki danışmanlık değildir. Bilgi için ALO 170.

## Telefona kurma (Android)

1. Uygulamanın adresini Chrome'da aç.
2. Sağ üstteki **⋮** menüsüne dokun → **Ana ekrana ekle** (ya da **Uygulamayı yükle**) → **Ekle**.
3. Ana ekrandaki **Mesai Takip** simgesiyle aç. Bir kez açıldıktan sonra internetsiz de çalışır.

Simgeye basılı tutunca **İşe geldim** ve **Çıkıyorum** kısayolları çıkar.

## Ekranlar

| Ekran | Ne yapar |
|---|---|
| **Özet** | "İşe geldim / Çıkıyorum" düğmeleri; bu hafta, bu ay ve işe girişten beri: çalışma saati, mesai saati, yasal hak, aldığım, FARK ("elden dahil" ve "sadece banka" yan yana). Günde 11 saat ve yılda 270 saat mesai uyarıları. |
| **Kayıt** | Tek gün: tarih, giriş, çıkış ("Şimdi" düğmeli, elle de yazılır: 830 → 08:30), otomatik mola, gün türü, aldığım para, not. Haftayı toplu gir: geçmiş haftaları hızlı girme. |
| **Döküm** | Ay ay, hafta hafta, gün gün: süre − mola = net, mesai saati, tutar; her haftanın hesabı adım adım. |
| **Rapor** | Aylık PDF ve Excel (CSV) raporu; yedek al / paylaş / yükle. |
| **Ayarlar** | İşe giriş tarihi, tarihli maaşlar (banka + elden), sözleşmede mesai dahil, geç çıkış tutarı, resmi tatiller, bütün hesap katsayıları. |
| **Nasıl hesaplanıyor?** | Bütün kurallar sade dille, örnekli. |

## Hesap kuralları (varsayılan, hepsi Ayarlar'dan değiştirilebilir)

- Saat ücreti = aylık maaş ÷ 225 · mesai saat ücreti = saat ücreti × 1,5 · günlük ücret = maaş ÷ 30.
- Hafta Pazartesi–Pazar.
- Otomatik mola (işte kalınan süreye göre): 4 saate kadar 15 dk; 7,5 saate kadar 30 dk; 11 saate kadar 1 saat; 13 saatten az 1,5 saat; 13 saat ve üstü 2 saat.
- Haftalık mesai = (haftalık net − 45) ile (günlerin 11 saati aşan kısımlarının toplamı) arasından büyük olanı.
- Haftalık mesaide 30 dakikaya kadar artık yarım saat, fazlası 1 saat sayılır.
- Pazar: +1,5 günlük ücret; ilk 7,5 saat 45 hesabına katılmaz, aşanı mesai.
- Resmi tatil: +1 günlük ücret (yarım günde +0,5, 13:00 sonrası); saatler pazardaki gibi.
- "Sözleşmede mesai ücrete dahil" açıksa haftalık mesaiden 5,2 saat düşülür.
- Çıkış 01:00'i geçerse "aldığım para" kendiliğinden 3.000 TL dolar (değiştirilebilir).
- Maaşlar tarihlidir; her gün o tarihteki maaşla hesaplanır.

## Dosyalar

| Dosya | Ne |
|---|---|
| `index.html`, `css/`, `js/app.js` | Arayüz |
| `js/calc.js` | Hesap motoru |
| `js/reports.js` | PDF ve CSV raporu (dış kütüphane yok) |
| `sw.js`, `manifest.webmanifest`, `icons/` | Ana ekrana ekleme ve internetsiz çalışma |
| `fonts/` | Red Hat yazı tipleri (SIL Open Font License, `fonts/OFL.txt`) |
| `test/calc.test.js` | Hesap testleri: `node test/calc.test.js` |

Yeni sürüm yayınlarken `sw.js` içindeki `V` değerini bir artır; telefonda "Yeni sürüm hazır" çıkar, veriler silinmez.
