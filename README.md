# Print Manager

Bambu Lab A1 için 3D baskı maliyet hesaplama ve yönetim uygulaması. Kendi sunucunuzda çalışır, Türkçe, mobil uyumlu. Varsayılan para birimi CZK (Ayarlar'dan değişir).

## Neler var

- **Hesapla**: Bambu Studio'dan `.gcode.3mf` veya `.gcode` yükleyin; süre, gram, filament tipi, renkler (AMS slotları), plate ve nesne sayısı otomatik okunur. `.stl` yüklenirse gram hacimden tahmin edilir (infill ve duvar sayısıyla), süre elle girilir ve "TAHMİN" olarak işaretlenir. Dosyasız elle hesap da yapılabilir. Tüm değerler düzenlenebilir, makara seçilerek kg fiyatı alınır.
- **Maliyet kalemleri**: filament + fire payı, elektrik, parça yıpranması, yazıcı amortismanı, işçilik (hazırlık ve son işlem), ek malzeme, paketleme, kargo, platform komisyonu (% + sabit), başarısızlık riski, KDV.
- **Fiyat**: minimum / normal / premium çarpan, hedef kâr marjı, özel fiyat, 9 veya 0 ile biten yuvarlama, her seçenek için net kâr ve marj. Bir plate'te birden çok adet basılınca birim maliyet düşer.
- **Teklifler**: kaydet, düzenle, durum takibi, yazdır / PDF, müşteriye paylaşım linki (maliyet görünmez).
- **Filament stoğu**: makaralar, baskıda otomatik düşüm, tartıyla güncelleme (boş makara ağırlığı düşülür), düşük stok uyarısı, hareket geçmişi.
- **Yazıcı ve parçalar**: toplam saat, parça ömür çubukları, %80'de uyarı, değişim kaydı ve gerçek ömür, beklenen ömrü gerçek ortalamaya güncelleme.
- **Bakım planı**: X saatte / X günde bir görevler, yaklaşan ve geciken görevler panoda.
- **Baskı ve satış kayıtları**: başarılı / başarısız (kısmi süre ve gram) baskılar yazıcı saatini, parça ömrünü ve stoğu günceller; satışlarda gerçek kâr.
- **Pano**: toplamlar, başarısızlık oranı, son 12 ay grafikleri, uyarılar.
- **Yedekleme**: JSON ve CSV (zip) dışa / içe aktarma.

## Docker ile kurulum (sunucu)

```bash
git clone <repo-adresi> print-manager
cd print-manager
mkdir -p data uploads
# İsteğe bağlı giriş şifresi:
echo "APP_PASSWORD=guclu-bir-sifre" > .env
docker compose up -d --build
```

Tarayıcıda `http://sunucu-ip:3000` açın.

- Veritabanı `./data/app.db`, yüklenen dosyalar `./uploads` klasöründe kalır. İkisini birlikte yedekleyin.
- Konteyner her açılışta veritabanı şemasını günceller (`prisma migrate deploy`) ve ilk kurulumda varsayılanları ekler (A1 yazıcı, 150 saat, varsayılan parçalar ve bakım görevleri, "Doğrudan satış" platformu). Varsayılanlar var olan veriyi değiştirmez.
- Konteyner `node` kullanıcısıyla (uid 1000) çalışır. `data` ve `uploads` klasörlerine yazamazsa: `sudo chown -R 1000:1000 data uploads`.
- `APP_PASSWORD` boşsa giriş istenmez. Uygulamayı internete açacaksanız şifre verin ve HTTPS arkasında `COOKIE_SECURE=true` yapın. Paylaşım linkleri (`/paylas/...`) şifresiz açılır.
- Güncelleme: `git pull && docker compose up -d --build`.

## Geliştirme (yerel)

Node.js 20 veya üstü gerekir.

```bash
npm install
cp .env.example .env
npx prisma migrate dev        # veritabanını oluşturur ve seed çalıştırır
npm run dev                   # http://localhost:3000
```

Diğer komutlar:

| Komut | Ne yapar |
|---|---|
| `npm test` | Birim testleri (maliyet, fiyat, ayrıştırıcılar, bakım, yedek biçimi) |
| `npm run typecheck` | TypeScript kontrolü |
| `npm run build` | Üretim derlemesi (`.next/standalone`) |
| `npm run db:seed` | Varsayılan verileri ekler (eksik olanları) |

Ortam değişkenleri:

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `DATABASE_URL` | `file:../data/app.db` | SQLite dosyası (prisma/ klasörüne göre) |
| `UPLOAD_DIR` | `./uploads` | Yüklenen model dosyaları ve küçük resimler |
| `APP_PASSWORD` | boş | Tanımlıysa tüm sayfalar şifre ister |
| `COOKIE_SECURE` | `false` | HTTPS arkasında `true` |

## Hesap kuralları

- Fire payı sadece filamente uygulanır. Elektrik = W × saat × tarife.
- Yıpranma = aktif parçaların (fiyat / ömür) toplamı × saat; ömrü olmayan parçalar sabit saatlik tutarla (ör. kayış, fan: 0,3 CZK/sa).
- Hazırlık süresi plate başına, son işlem süresi adet başına.
- Başarısızlık riski üretim maliyetine yüzde olarak eklenir. Ayarlarda "geçmişten hesapla" açıksa en az 5 baskı kaydından sonra gerçek oran kullanılır.
- Çarpan sadece üretim maliyetine uygulanır; paketleme ve kargo üzerine eklenir.
- KDV açıksa fiyatlar KDV dahildir, kâr KDV hariç gelirden hesaplanır. Komisyon KDV dahil tutardan alınır.
- Yuvarlama her zaman yukarıdır.
- Gerçekleşen baskı maliyeti (baskı kaydında): gerçek gram + elektrik + yıpranma + amortisman (işçilik hariç).

## Notlar

- Bambu düz `.gcode` dosyalarında renk başına gram yazmaz; çok renkli dosyada toplam gram ekstrüzyon oranıyla dağıtılır ve uyarı gösterilir. Kesin değer için `.gcode.3mf` kullanın.
- `.gcode.3mf` dosyasında sadece dilimlenmiş plate'ler bulunur. Tüm plate'leri görmek için Bambu Studio'da "Tüm plate'leri dilimle" sonrası dışa aktarın.
- Sonraki faz için hazır: yazıcı tablosunda seri no / IP / erişim kodu alanları ve `src/lib/printers/connector.ts` arayüzü (LAN modu MQTT ile canlı durum ve otomatik baskı kaydı), birden çok yazıcı desteği.

## Günlük kullanım (hızlı mod)

`npm run dev` geliştirme modudur: her sayfa ilk açılışta derlenir, yavaş ve çok bellek kullanır.
Günlük kullanım için `npm run hizli`: kod değiştiyse önce derler (1-2 dk), sonra derlenmiş sunucuyu
http://localhost:3000 adresinde açar. Derleme `.next-prod/` klasörüne yapılır.
