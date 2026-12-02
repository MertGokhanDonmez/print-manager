# Proje Durumu

Bambu Lab A1 için 3D baskı maliyet ve yönetim uygulaması.

## Şu anki aşama

Aşama 2 tamam, commit ve push edildi. Sırada Aşama 3 (3MF/G-code ayrıştırma, maliyet hesaplama); örnek dosyalar bekleniyor.

## Aşamalar

- [x] 1. Veri modeli + ayarlar + yazıcı/parça yönetimi
- [x] 2. Filament stoğu
- [ ] 3. Model yükleme, 3MF/G-code ayrıştırma ve maliyet hesaplama
- [ ] 4. Fiyat önerisi ve teklif kaydetme
- [ ] 5. Baskı/satış kayıtları ve otomatik güncellemeler
- [ ] 6. Bakım planı, dashboard, JSON/CSV yedekleme
- [ ] 7. Docker ve README

## Çalıştırma (henüz denenmedi)

```
npm install
npx prisma migrate dev --name init
npm run db:seed
npm test
npm run dev
```

## Bekleyen sorular

5. Giriş şifresi olsun mu? Paylaşım linkleri şifresiz.
6. Teklif PDF/link dili: Türkçe, Çekçe veya İngilizce?
7. A1 alış fiyatı ve tarihi (ömür 5000 saat kabul edildi). Şimdilik fiyat 0, arayüzden girilecek.
9. Aşama 3 için örnek `.gcode.3mf` (çok renkli/çok plate) ve `.gcode` dosyası.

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
- `prisma/seed.ts`: ayarlar, 4 parça türü, A1 yazıcı (150 saat, 100 W, 5000 saat ömür) ve parçaları.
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
