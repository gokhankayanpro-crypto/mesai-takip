# Maaş ve Mesai

Ay sonunda eline ne geçeceğini ve mesai hakkını gösteren telefon uygulaması (PWA). Eski **Mesai Takip** ile **Maaş Hesaplama** burada birleşti; ikisi de artık aynı hesabı kullanır.
Hesap açılmaz, sunucu yoktur, internet gerekmez. **Bütün kayıtlar yalnızca telefonda saklanır**; bu depoda kişisel bilgi yoktur.

Adres: https://gokhankayanpro-crypto.github.io/mesai-takip/

> Tahmini hesaptır, hukuki danışmanlık değildir. Bilgi için ALO 170.

## Telefona kurma (Android)

1. Uygulamanın adresini Chrome'da aç.
2. Sağ üstteki **⋮** menüsüne dokun, **Ana ekrana ekle** (ya da **Uygulamayı yükle**) seç, **Ekle**'ye dokun.
3. Ana ekrandaki **Maaş Mesai** simgesiyle aç. Bir kez açıldıktan sonra internetsiz de çalışır.

Simgeye basılı tutunca **İşe geldim** ve **Çıkıyorum** kısayolları çıkar.

## Ekranlar

| Ekran | Ne yapar |
|---|---|
| **Özet** | Bu ay eline geçecek para, tek büyük sayıyla; altında banka, elden, mesai ve kesinti çubuğu. "İşe geldim / Çıkıyorum" düğmesi, gece parasına ne kadar kaldığı, ayın günleri. |
| **Kayıt** | Ayın günleri hafta hafta. Tek gün (giriş, çıkış, mola, gün türü, aldığın para, not) ya da haftayı toplu gir. |
| **Bordro** | Brüt, SGK, işsizlik, gelir ve damga vergisi, net. Bankaya yatan parayı kontrol etme, avans ve ek ödeme, yeni yıl maaşı, çalışma sınırları, PDF ve Excel raporu. |
| **Ayarlar** | Maaş, çalışma saatleri, gece parası, resmî tatiller, hesap kuralları, yedek, görünüm, "Nasıl hesaplanıyor?" |

Eski Maaş Hesaplama kaydı aynı telefondaysa ilk açılışta kendiliğinden alınır; eski kayda dokunulmaz. Eski yedek dosyaları ve `MAASYEDEK:` yazısı da geri yüklenir. [Ay Sonu](https://gokhankayanpro-crypto.github.io/maas-hesaplama/) ekranı bu uygulamanın özetini ödemeler ve gaz faturasıyla birlikte gösterir.

## Hesap kuralları (hepsi Ayarlar'dan değiştirilebilir)

- Ay sonunda eline geçen = maaş + mesai parası + ek ödeme − ücretsiz gün − avans. Maaş ayı 30 gündür.
- Bordro: SGK %14, işsizlik %1, yıl içinde biriken matraha göre gelir vergisi dilimleri, damga vergisi; asgari ücret kadarı vergisizdir.
- Saat ücreti = aylık maaş ÷ 225; mesai saati = saat ücreti × 1,5; günlük ücret = maaş ÷ 30.
- Hafta Pazartesi'den Pazar'a.
- Mola (işte kalınan süreye göre): 4 saate kadar 15 dk; 7,5 saate kadar 30 dk; 11 saate kadar 1 saat; 13 saatten az 1,5 saat; 13 saat ve üstü 2 saat.
- Haftalık mesai = (haftalık net − 45) ile (günlerin 11 saati aşan kısımlarının toplamı) arasından büyük olanı.
- Haftalık mesaide 30 dakikaya kadar artık yarım saat, fazlası 1 saat sayılır.
- Pazar: +1,5 günlük ücret; ilk 7,5 saat 45 hesabına katılmaz, aşanı mesai.
- Resmî tatil: +1 günlük ücret (yarım günde +0,5, 13:00 sonrası); saatler pazardaki gibi.
- "Sözleşmemde mesai maaşa dahil" açıksa haftalık mesaiden 5,2 saat düşülür.
- Çıkış, Ayarlar'daki gece saatini geçerse o güne gece parası kendiliğinden yazılır.
- Maaşlar tarihlidir; her gün o tarihteki maaşla hesaplanır.

## Yılbaşında ne güncellenir?

`js/calc.js` içindeki `YILLAR` tablosu: net asgari ücret (`mw`), SGK tavan katsayısı (`tav`) ve gelir vergisi dilimleri (`b`). Dilimler Resmî Gazete'de yayımlanana kadar yılın yanında `tahmini: true` durur; uygulama da "tahmini" der. Resmî tebliğ çıkınca sayıları düzelt, `tahmini` sözcüğünü kaldır, testleri çalıştır, `sw.js` içindeki `V` değerini artır.

## Dosyalar

| Dosya | Ne |
|---|---|
| `index.html`, `css/`, `js/app.js` | Arayüz |
| `js/calc.js` | Hesap motoru (mesai, bordro, yıllık değerler) |
| `js/reports.js` | PDF ve CSV raporu (dış kütüphane yok) |
| `sw.js`, `manifest.webmanifest`, `icons/` | Ana ekrana ekleme ve internetsiz çalışma |
| `fonts/` | Sofia Sans yazı tipleri (SIL Open Font License, `fonts/OFL.txt`) |
| `test/calc.test.js` | Hesap testleri: `node test/calc.test.js` |
| `test/ekran.test.js` | Ekran testleri (Playwright): `NODE_PATH=$(npm root -g) node test/ekran.test.js` |

Yeni sürüm yayınlarken `sw.js` içindeki `V` değerini bir artır; telefonda "Yeni sürüm hazır" çıkar, veriler silinmez.
