# Proje Durumu

Bambu Lab A1 için 3D baskı maliyet ve yönetim uygulaması.

## Şu anki aşama

Tüm aşamalar (1-7) tamam. Sırada sonraki faz: MQTT LAN modu ve birden çok yazıcı (mimari hazır).

## Aşamalar

- [x] 1. Veri modeli + ayarlar + yazıcı/parça yönetimi
- [x] 2. Filament stoğu
- [x] 3. Model yükleme, 3MF/G-code ayrıştırma ve maliyet hesaplama
- [x] 4. Fiyat önerisi ve teklif kaydetme
- [x] 5. Baskı/satış kayıtları ve otomatik güncellemeler
- [x] 6. Bakım planı, dashboard, JSON/CSV yedekleme
- [x] 7. Docker ve README

## Çalıştırma

Yerel geliştirme:

```
npm install
npx prisma migrate dev
npm run dev
```

Sunucu (Docker): `docker compose up -d --build` (ayrıntı README.md). Docker bu makinede denenemedi; aynı standalone çıktı yerelde derlenip çalıştırılarak doğrulandı.

## Açık kalanlar (kullanıcı sormadan ilerle dedi, varsayılanla çözüldü)

- Giriş şifresi: opsiyonel, `APP_PASSWORD` verilirse açılır. Paylaşım linkleri şifresiz.
- Teklif belgesi ve paylaşım linki dili: Türkçe.
- A1 alış fiyatı: 0, Yazıcı sayfasından girilmeli (girilmezse amortisman 0).
- Bakım aralıkları varsayımdır, Bakım planı sayfasından düzenlenebilir.
- `npm audit` uyarıları (dev araçları, büyük sürüm atlaması gerektiriyor) bilerek ertelendi.

## Alınan kararlar

- Önerilen varsayılanlar onaylandı (2026-12-02):
  - Üretim maliyeti × çarpan; paketleme/kargo çarpansız; komisyon satış fiyatından hesaplanıp kârdan düşülür.
  - KDV açıksa fiyatlar KDV dahil, kâr KDV hariç.
  - Hazırlık plate başına, son işlem adet başına.
  - Yuvarlama hep yukarı.
  - Boş makara 250 g.
- Stack: Next.js 15 (App Router) + React 19 + TypeScript + Tailwind 4, SQLite + Prisma 6, Vitest, zod 3. Daha yeni ana sürümler (Next 16, Prisma 7) API değişikliği nedeniyle bilerek seçilmedi.
- Para alanları Float, durum alanları String (izinli değerler `src/lib/types.ts`).
- Teklifler hesap anındaki girdilerin kopyasını tutar.
- Stok değişimleri `SpoolMovement` defterinde tutulur.
- Sonraki faz için Printer'da MQTT alanları, PrintJob'da `source` ve `externalTaskId`, `src/lib/printers/connector.ts` arayüzü hazır.
- Veritabanı: `data/app.db` (`.env` içinde `DATABASE_URL="file:../data/app.db"`).
- Formlar: ondalıkta virgül ve nokta kabul edilir.
- Varsayım: seed'deki orijinal parçalar 0. saatte takılmış sayılır (parça sayfasından düzenlenebilir).
- "Kayışlar, fanlar, diğer" sabit 0,3 /sa maliyetli parça türü olarak modellendi.
- JSON/CSV yedekleme Aşama 6'ya alındı (tüm tablolar dolunca).
- Derleme/çalıştırma öncesi kullanıcıya sorulacak.
- Bu makinede Docker kurulu değil (Aşama 7 için not).

## Aşama 1 içeriği

- `prisma/schema.prisma`: tüm modeller (sonraki aşamalarınkiler dahil).
- `prisma/seed.mjs` (önceden seed.ts): ayarlar, 4 parça türü, A1 yazıcı (150 saat, 100 W, 5000 saat ömür) ve parçaları.
- `src/lib/cost/wear.ts`, `electricity.ts`: saf fonksiyonlar + Vitest testleri.
- `src/lib/services/parts.ts`: parça değiştirme (gerçek ömür kaydı), ortalama ömrü uygulama.
- Sayfalar: `/` (pano, parça uyarıları), `/ayarlar`, `/yazici`, `/yazici/yeni`, `/yazici/[id]` (parçalar, ilerleme çubuğu, değiştir/düzenle/sil, değişim geçmişi, yazıcı bilgileri), `/yazici/parca-turleri`.

## Aşama 2 içeriği

- `src/lib/cost/filament.ts`: gram fiyatı, fire paylı filament maliyeti (+ test).
- `src/lib/stock.ts`: tartıdan kalan gram, düşük stok eşiği, kalan yüzdesi (+ test).
- `src/lib/services/spools.ts`: `applySpoolDelta` (tüm stok değişimleri buradan, hareket defterine yazar; Aşama 5 baskı kaydı da bunu kullanacak), makara ekleme (INITIAL hareketi), tartım, elle düzeltme, silme (baskı/teklifte kullanılmışsa silinmez, arşivlenir).
- Sayfalar: `/filament` (liste, özet, stok uyarısı, arşiv), `/filament/yeni`, `/filament/[id]` (tartıyla güncelle, elle düzelt, hareketler, düzenle, arşivle, sil). Pano'ya stok uyarıları kartı, menüye Filament eklendi.
- Yoğunluk boşsa tipe göre varsayılan: PLA 1,24, PETG 1,27, ABS 1,04, ASA 1,07, TPU 1,21, PC 1,20; diğerleri 1,24.
- Tip adı büyük harfe çevrilir (pla → PLA).
- Kalan gram eksiye düşebilir (uyarı gösterilir), tartı ile düzeltilir.

## Aşama 3 içeriği

- Gerçek dosyalarla test edildi: kullanıcının bilgisayarındaki 2 adet A1 `.gcode.3mf` ve 1 adet `.gcode` `samples/` klasörüne kopyalandı (git dışı). Küçük olanı `test/fixtures/bambu-a1-plate6.gcode.3mf`, G-code'un başlık+son kısmı `test/fixtures/bambu-a1-single.gcode` olarak teste eklendi.
- `src/lib/parsers/`: `threemf.ts` (slice_info.config: plate, süre, gram, nesne, filament tip/renk/slot; eksikse plate G-code başlığına düşer; küçük resim), `gcode.ts` (Bambu/Orca/Prusa başlıkları; çok renkte renk başına gram yoksa ekstrüzyon oranıyla bölüştürür), `stl.ts` (ikili/ASCII, hacim, alan, gram tahmini).
- Plate başına adet: aynı isimli nesne kopyalarının sayısı (farklı isimli nesneler tek ürünün parçaları sayılır). Elle değiştirilebilir.
- Bambu düz G-code'unda renk başına gram yok (sadece toplam), bu yüzden çok renkte ekstrüzyon oranı kullanılıyor ve uyarı gösteriliyor.
- 4,7 MB G-code 129 ms, 3MF 8 ms'de ayrıştırılıyor.
- `src/lib/cost/calculate.ts`: tüm kalemler ayrı satır (filament+fire, elektrik, yıpranma, amortisman, işçilik, ek malzeme, risk, paketleme, kargo); plate sayısı = adet / plate başına adet (yukarı).
- `src/lib/cost/pricing.ts`: min/normal/premium çarpan, hedef marj, yuvarlama (9/0 ile biten, yukarı), KDV, komisyon (% + sabit), net kâr ve marj.
- `src/lib/cost/quote.ts`: hesaplayıcı durumu; tarayıcıda canlı, sunucuda kayıtta aynı fonksiyon.
- Yükleme: `POST /api/models` (aynı dosya tekrar yüklenirse mevcut kayıt), dosyalar `uploads/models`, küçük resimler `uploads/thumbs`.
- Sayfalar: `/hesapla` (yükleme, son dosyalar), `/hesapla/model/[id]`, `/hesapla/manuel`. Makara otomatik eşleşir (aynı tip, en yakın renk).
- Başarısızlık riski: ayarda "geçmişten hesapla" açık ve en az 5 baskı kaydı varsa geçmiş oran.

## Aşama 4 içeriği

- Teklif kaydetme: hesaplayıcıdaki durum sunucuda zod ile doğrulanır, maliyet yeniden hesaplanır (tarayıcıdaki rakama güvenilmez). Tüm girdiler ve döküm `breakdownJson` içinde saklanır, sonradan ayar değişse de teklif aynı kalır.
- `/teklifler` (durum filtresi), `/teklifler/[id]` (döküm, fiyat seçenekleri, durum, paylaşım linki, sil), `/teklifler/[id]/duzenle` (hesaplayıcıda açar), `/teklifler/[id]/belge` (yazdır/PDF).
- PDF: tarayıcının yazdırma penceresinde "PDF olarak kaydet" ile. Ek kütüphane yok.
- Paylaşım linki `/paylas/<token>`: menüsüz, müşteriye uygun belge. Maliyet, kâr, komisyon bilgisi gösterilmez. Link kaldırılabilir.
- Satış platformları: `/ayarlar/platformlar` (ekle, düzenle, pasif yap, kullanılmıyorsa sil). Seed "Doğrudan satış" %0 ekler.
- Sayfalar `src/app/(app)/` grubuna taşındı (menülü düzen); `/paylas` menüsüz.

## Aşama 5 içeriği

- `src/lib/cost/records.ts` (testli): `jobCost` (gerçek gram × kg fiyatı + elektrik + yıpranma + amortisman; işçilik dahil değil), `saleProfit` (teklifle aynı kurallar: komisyon KDV dahil brütten, kâr KDV hariç gelirden).
- Baskı kaydı (`src/lib/services/jobs.ts`), tek transaction: yazıcı saati artar (parça kullanımı yazıcı saatinden türediği için parçalar da güncellenir), makaralardan gram düşülür (hareket defterine PRINT), satır başı filament maliyeti saklanır.
- Baskı silme: stok ve yazıcı saati geri alınır. Bağlı satış varsa veya baskıdan sonra parça takılmışsa silinmez.
- Başarısız/iptal baskı: gerçekleşen süre ve gram girilir; "durduğu yer %" alanı plandan otomatik doldurur.
- Baskı formu tekliften (`?teklif=`) veya dosyadan (`?model=&plate=`) dolar; makara aynı tip, en yakın renkle eşleşir. Stok yetersizse uyarı verir ama engellemez (gerçek kullanım).
- Satış (`src/lib/services/sales.ts`): tekliften (işçilik ve risk dahil birim üretim maliyeti) veya baskıdan (makine maliyeti / adet) dolar. Teklifle satış yapılınca teklif "Kabul edildi" olur.
- Sayfalar: `/baskilar` (filtre, toplam süre, başarısızlık oranı, kayıp), `/baskilar/yeni`, `/baskilar/[id]`, `/satislar` (tahsilat, net kâr, komisyon, KDV), `/satislar/yeni`, `/satislar/[id]`.
- Başarısızlık riski "geçmişten hesapla" açıkken bu kayıtları kullanır (en az 5 baskı).

## Aşama 6 içeriği

- Bakım (`src/lib/maintenance.ts`, testli): her görev saat ve/veya gün aralığıyla; hangisi önce dolarsa. Aralığın son %10'unda "Yaklaşıyor", geçince "Gecikti". `/yazici/[id]/bakim`: yapıldı işaretle (not ile, geçmiş tutulur), ekle, düzenle, pasif yap, sil.
- Varsayılan bakım görevleri (VARSAYIM, düzenlenebilir): plaka yıkama 50 sa; nozzle silecek/atık 100 sa; kayış gerginliği 200 sa veya 60 gün; Z vida milleri 300 sa veya 90 gün; X/Y raylar 300 sa veya 90 gün; fan/soğutucu temizliği 500 sa. Görevler eklendiği anda yapılmış sayılır. Yeni yazıcıda ve seed'de eklenir.
- Pano: toplam net kâr (bu ay), KDV hariç satış ve marj, kayıtlı baskı süresi, başarısızlık oranı, yazıcı saatleri, filament stoğu, açık teklif; bakım, parça ve stok uyarıları; son 12 ay grafikleri (baskı saati, satış, net kâr, başarısız baskı). Grafikler tek seri, tek eksen, üzerine gelince değer, tablo görünümü var.
- Yedekleme (`/ayarlar`): JSON indir, CSV indir (her tablo bir CSV, zip), JSON veya zip'ten geri yükle. Tablo listesi Prisma şemasından okunur, yeni tablo eklenince otomatik dahil olur. Geri yükleme tek transaction (hata olursa veri değişmez), "EVET" onayı ister. Yüklenen model dosyaları yedeğe dahil değil (`uploads` klasörü ayrıca yedeklenmeli).

## Aşama 7 içeriği

- İsteğe bağlı giriş: `APP_PASSWORD` tanımlıysa middleware tüm sayfaları `/giris`'e yönlendirir, API 401 döner, `/paylas/*` açık. Çerez şifreden türetilen HMAC (şifre değişince oturumlar düşer), 30 gün. Çıkış Ayarlar'da.
- Docker: `Dockerfile` (node 22 slim, openssl, Next standalone, Prisma CLI 6.19.3), `docker-entrypoint.sh` (migrate deploy, seed, sunucu), `docker-compose.yml` (port 3000, `./data` ve `./uploads` volume, TZ Europe/Prague), `.dockerignore`, `.gitattributes` (sh dosyası LF).
- Seed düz JavaScript'e çevrildi (`prisma/seed.mjs`), konteynerde tsx gerekmiyor. Seed tekrar çalışınca var olan veriye dokunmaz.
- README.md: kurulum, ortam değişkenleri, hesap kuralları.
- Düzeltmeler: menüde `print:hidden` sınıfı yapışıktı (alt kenarlık kaybolmuştu); yükleme yolu kontrolü kardeş klasörü de engelliyor.

## İşlem günlüğü

- 2026-12-01: İstekler alındı. Prisma şeması, klasör yapısı ve 9 soru sunuldu (bulut oturumu).
- 2026-12-02: Oturum yerel makineye taşındı (`C:\Users\gokeyn\Development\print-manager`).
- 2026-12-02: `durum.md` oluşturuldu. Bundan sonra her işlem buraya kaydedilecek.
- 2026-12-02: `origin/claude/bambu-lab-cost-app-8brct8` fetch edildi ve bu branch'e geçildi. Branch'te tek commit var (`285842a`): `docs/PLAN.md`.
- 2026-12-02: Plan onaylandı. Aşama 1 dosyaları yazıldı (yapılandırma, şema, seed, lib, bileşenler, sayfalar, testler). Hiçbir komut çalıştırılmadı, commit yapılmadı.
- 2026-12-02: Kullanıcı `npm install` çalıştırdı. 131 paket kuruldu, Prisma Client 6.19.3 üretildi. `npm audit`: 10 açık (2 critical, 6 high, 2 moderate). Critical olan `tinypool` (Vitest, sadece geliştirme). High olanlar: Prisma CLI bağımlılıkları (deepmerge-ts, effect), Next içindeki postcss, zod 3. Hepsinin düzeltmesi ana sürüm yükseltmesi istiyor (Next 16, Prisma 7, zod 4, Vitest 4). Karar bekleniyor.
- 2026-12-02: Kullanıcı `npx prisma migrate dev --name init` çalıştırdı. `data/app.db` oluştu, `prisma/migrations/20261202020611_init` uygulandı, seed otomatik çalıştı (ayrıca `npm run db:seed` gerekmiyor). Not: npm'de Prisma 8.0.0-rc var, en son kararlı ana sürüm 7.x.
- 2026-12-02: Kullanıcı `npm test` çalıştırdı. Vitest 3.2.7: 2 dosya, 20 test, hepsi geçti.
- 2026-12-02: Kullanıcı `npm run dev` çalıştırdı (Next.js 15.5.29). `/`, `/yazici`, `/ayarlar` 200 döndü. Aşama 1 tamam sayıldı. Sürüm yükseltme kararı verilmedi, mevcut sürümlerle devam.
- 2026-12-02: Aşama 2 (filament stoğu) dosyaları yazıldı. Şema değişmedi, migration gerekmiyor. Komut çalıştırılmadı.
- 2026-12-02: Kullanıcı onayıyla `npm test`: 4 dosya, 32 test, hepsi geçti. Dev server logunda hata yok. Aşama 1 ve 2 commit edilip `origin/claude/bambu-lab-cost-app-8brct8` branch'ine push edildi.
- 2026-12-02: Kullanıcı "sormadan son aşamaya kadar bitir" dedi. Açık sorular için varsayılanlar: giriş şifresi opsiyonel (APP_PASSWORD), teklif dili Türkçe, PDF tarayıcı yazdırma ile.
- 2026-12-02: Aşama 3 yazıldı. `fflate` eklendi. tsc temiz, 76 test geçti. Dev server'a gerçek 3MF, G-code ve STL yüklendi, sayfalar 200, ekran görüntüsüyle kontrol edildi. Kontrol sırasında bulunan hata (farklı parçalar adet sayılıyordu) düzeltildi.
- 2026-12-02: Aşama 4 yazıldı. Gerçek kayıt akışı denendi (kayıt, güncelleme, geçersiz ad hatası, paylaşım linki, yanlış token 404). Elle kontrol: 61,57 g × 1,1 × 0,5 + elektrik + yıpranma + %5 risk + 10 paketleme = 51,59 CZK, uygulamayla aynı. Not: PowerShell 5.1 ile metin değiştirince 2 dosyada Türkçe karakter bozuldu, dosyalar yeniden yazıldı.
- 2026-12-02: Aşama 5 yazıldı. 83 test geçti, tsc temiz. Gerçek veritabanında akış denendi: makara ekle, tekliften baskı (saat 150→152, stok 1000→938,43, maliyet 36,25 elle hesapla aynı), satış (kâr 130,80 elle aynı, teklif Kabul edildi), satışlı baskı silme engellendi, silince saat 150 ve stok 1000'e döndü. Test kayıtları temizlendi. Mobil görünüm kontrol edildi (grid'lere grid-cols-1 eklendi).
- 2026-12-02: Aşama 6 yazıldı. 96 test geçti, tsc temiz. Yedek gidiş-dönüş denendi: JSON indir, CSV zip'ten geri yükle, tekrar indir: birebir aynı; JSON'dan geri yükle: aynı. Yanlış onay reddedildi. Grafikler örnek veriyle (8 ay, 23 baskı, 19 satış) ekran görüntüsüyle kontrol edildi, sonra örnek veri yedekten geri yüklenerek temizlendi.
- 2026-12-02: Aşama 7 yazıldı. tsc temiz, 96 test geçti. `npm run build` hatasız (31 route + middleware). Standalone sunucu (`.next/standalone/server.js`) APP_PASSWORD ile 3001'de çalıştırıldı: şifresiz sayfalar /giris'e 307, API 401, paylaşım linki 200, doğru çerezle tüm sayfalar 200, yanlış çerez 307, üretim derlemesinde 3MF yükleme çalıştı. Docker imajı bu makinede Docker olmadığı için denenemedi.
- 2026-12-02: Hata düzeltildi: 14,6 MB'lık .gcode.3mf yüklemesi "Dosya işlenemedi" veriyordu. Sebep: Aşama 7'deki middleware istek gövdesini 10 MB'ta kesiyordu. /api/models ve /api/yedek middleware dışına alındı, giriş kontrolü bu route'ların içinde (requireAuth) yapılıyor. Doğrulandı: dosya yüklendi (6 sa, 90,23 g, beyaz PLA); şifre açık üretim derlemesinde şifresiz yükleme/yedek/küçük resim 401, çerezle 200.
- 2026-12-02: Makara formunda marka ve tip açılır listeye çevrildi (listede yoksa "Diğer (yaz)"). Marka listesi `src/lib/brands.ts`: Çek markaları (Prusament, Fillamentum, Filament PM, Print With Smile, C-TECH), Çekya'da yaygın Avrupa markaları ve diğerleri. Tip listesine Bambu Studio tipleri eklendi (PA, PLA-CF, PETG-CF, PA-CF, PET-CF, PVA, HIPS); yeni tiplerin yoğunluğu girilmezse 1,24 kabul edilir. tsc temiz.
- 2026-12-02: "Şu an kalan (g)" yardım metni netleştirildi (makara hariç sadece filament; tartı için Tartıyla güncelle).
- 2026-12-02: Koyu mod eklendi. Menüde Sistem / Açık / Koyu seçici (tarayıcıda saklanır, Sistem işletim sisteminin temasını izler). Uygulama: `html.dark` altında Tailwind gri, mavi, yeşil, kırmızı, amber skalaları ters çevrilir (CSS değişkenleri, Tailwind'in kendi paletinden üretildi), sayfa dosyalarına dokunmadan tüm ekranlar koyulaşır. Açılışta yanıp sönmeyi önleyen betik `<head>`'de. Yazdırma/PDF her zaman açık renkte. Grafik renkleri tema değişkenlerine bağlandı. tsc temiz, pano ve hesaplama ekranı koyu modda ekran görüntüsüyle kontrol edildi.

- 2026-12-07: "Utku için ❤️" eklendi. Hesaplama ve baskı formunda aç/kapa buton: açıkken filament ve elektrik maliyete eklenmez (yıpranma, amortisman, risk kalır; stok ve yazıcı saati yine güncellenir). Quote ve PrintJob'a `forUtku` alanı (migration `utku`), listelerde ve detaylarda pembe "Utku ❤️" rozeti (koyu mod için pembe skala eklendi). 106 test geçti, tsc temiz, Chrome'da tıklanarak denendi.
- 2026-12-07: Satış formuna "Satış fiyatı önerisi" eklendi: Minimum/Normal/Premium çarpan kartları (teklif varsa teklifin çarpanları ve yuvarlaması, yoksa ayarlar), tıklayınca birim satış fiyatına yazar. Kural hesaplamayla aynı (üretim maliyeti × çarpan + kargo/paketleme). Öneri, birim maliyet elle değişmediyse yuvarlanmamış maliyetle hesaplanır (teklifle birebir aynı fiyat). Birim maliyet 0 ise kartlar gizli.
- 2026-12-08: Railway'e taşıma hazırlığı. Ayarlar'a "Tam yedek (dosyalar dahil)" eklendi: CSV zip + `dosyalar/` altında uploads; geri yüklemede dosyalar da yazılır (yol kök dışına çıkamaz). Dockerfile'dan VOLUME kaldırıldı (Railway yasaklıyor; compose volumes aynen çalışır), entrypoint DB ve upload klasörlerini oluşturur, .dockerignore'a .next-prod eklendi. Prova: tam yedek boş ve şifreli ikinci kopyaya (3001) yüklendi, kayıt sayıları ve 30 dosya birebir; şifresiz istek 307/401. 108 test geçti, tsc temiz. Bu makinede Application Control railway.exe'yi engelliyor; kurulum Railway paneli + GitHub ile.

### 2026-12-02: Çoklu STL ve otomatik tabla/süre
- Hesapla yüklemesi artık birden fazla dosya kabul ediyor (sadece STL; en fazla 100). Çoklu STL `/hesapla/stl?ids=...` sayfasını açar.
- `src/lib/cost/layout.ts`: MaxRects yerleşimi (A1 256×256×256 mm, parça arası boşluk, 90° döndürme), sığmayan parçalar ayrı listelenir. Süre modeli: tabla başı sabit + gram × sn/g. Varsayılan 613 sn + 164,5 sn/g (12 gerçek A1 dilimlemesinden, ort. hata ~%21). Veritabanında en az 4 dilimlenmiş tabla varsa model onlardan kendini ayarlar.
- Hesaplayıcı: parça tablosu (boyut, tahmini g, set başına adet, çıkar), set sayısı, tabla tabla döküm. Tabla sayısı, süre ve gram otomatik; sabit süre ve sn/g elle değiştirilebilir. Fiyat set başına.
- `calculateCost` için `platesOverride`; teklif şemasına `stl.parts`, `spacingMm`, `timeModel` eklendi, kayıtta otomatik hesaplanan süre ve gram saklanır.
- Hesap ekranlarına (model, çoklu STL, dosyasız, teklif düzenle) üstte "← Yeni hesap" butonu: Hesapla başlangıcına döner.
- Test: layout.test.ts (9 test), toplam 105 test geçiyor. 5 gerçek STL ile denendi: 1 set 1 tabla 4 sa 30 dk, 3 set 2 tabla, 10 set 4 tabla.
- 2026-12-02: Bakım takibi görünür yapıldı (özellik vardı ama sadece yazıcı detayındaki "Bakım planı" butonundan açılıyordu). Menüye "Bakım" eklendi: tek yazıcıda doğrudan onun bakım planına gider, birden fazlada yazıcı listesi ve durum rozetleri (gecikti / yaklaşıyor / sorun yok). Yazıcılar sayfasındaki kartlara bakım durumu ve "Bakım planı →" linki eklendi. Bakım sayfasındayken menüde Bakım seçili görünür. tsc temiz.
- 2026-12-03: Yükleme yavaşlığı incelendi. Sunucuda ayrıştırma 14,6 MB dosyada 5 ms, yükleme 0,08 sn; yavaşlık geliştirme modunun (npm run dev) sayfaları ilk açılışta derlemesinden ve düşük bellekten. Çözüm: `npm run hizli` (scripts/start-prod.mjs): kod değiştiyse `.next-prod/` klasörüne derler, sonra derlenmiş sunucuyu 3000'de açar (.env okunur, veritabanı ve yükleme yolları mutlak). next.config distDir NEXT_DIST_DIR ile ayarlanabilir, Docker etkilenmez. Çoklu STL yüklemesi artık 4 dosya paralel. Not: next.config değişikliği çalışan dev sunucusunu yeniden başlattı ve sunucu çöktü; hızlı modla yeniden açıldı. Ölçüm: sayfalar 0,02-0,18 sn, 3MF yükleme 0,08 sn, küçük resim ve CSS 200.
- 2026-12-13: Çok plateli .gcode.3mf için hesapla ekranına "Tüm plateler" kartı: her plate ayrı satır (süre, gram, maliyet, seçili kademeye göre fiyat) ve toplam; toplam için ×min/×normal/×premium fiyat ve kâr. Toplam 1 set sayılır (adet artarsa her plate o kadar), paketleme/kargo ve sipariş başı ekstralar bir kez eklenir, elle girilen filament fiyatı (ör. 0) tüm plate'lere taşınır. Satıra tıklayınca o plate seçilir. src/lib/cost/all-plates.ts + 3 test, toplam 111 test geçiyor.
