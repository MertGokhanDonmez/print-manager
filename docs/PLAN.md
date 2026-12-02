# Print Manager Planı (taslak, onay bekliyor)

Bambu Lab A1 için 3D baskı maliyet ve yönetim uygulaması.

Stack: Next.js (App Router) + TypeScript + Tailwind, SQLite + Prisma 6, Vitest, zod, fflate (3MF zip), Recharts, @react-pdf/renderer, Docker.

## Prisma şeması (taslak)

SQLite'ta enum yok, durum alanları `String` (TS tarafında union tip). Para alanları `Float`, para birimi cinsinden.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

// Tek kayıt, id = 1
model Settings {
  id                 Int      @id @default(1)
  currency           String   @default("CZK")
  electricityTariff  Float    @default(6)      // para birimi / kWh
  laborHourlyRate    Float    @default(0)
  wastePct           Float    @default(10)
  failureRiskPct     Float    @default(5)
  failureRiskAuto    Boolean  @default(false)  // geçmiş orandan hesapla
  multiplierMin      Float    @default(2)
  multiplierNormal   Float    @default(3)
  multiplierPremium  Float    @default(4)
  roundingMode       String   @default("NONE") // NONE | END_9 | END_0
  vatEnabled         Boolean  @default(false)
  vatPct             Float    @default(21)
  lowStockThresholdG Float    @default(150)
  partWarnPct        Float    @default(80)
  defaultEmptySpoolG Float    @default(250)
  defaultPrepMin     Float    @default(5)
  defaultPostMin     Float    @default(0)
  defaultPackaging   Float    @default(0)
  defaultShipping    Float    @default(0)
  updatedAt          DateTime @updatedAt
}

model Printer {
  id                Int       @id @default(autoincrement())
  name              String
  model             String    @default("Bambu Lab A1")
  purchasePrice     Float
  purchaseDate      DateTime?
  expectedLifeHours Float
  totalHours        Float     @default(150)
  powerW            Float     @default(100)
  archived          Boolean   @default(false)
  // Sonraki faz: LAN modu MQTT
  serialNumber      String?   @unique
  ipAddress         String?
  accessCode        String?
  mqttEnabled       Boolean   @default(false)
  createdAt         DateTime  @default(now())

  parts       Part[]
  maintenance MaintenanceTask[]
  printJobs   PrintJob[]
  quotes      Quote[]
}

// Şablon: Nozzle 0.4, PEI plaka, Hotend, Diğer
model PartType {
  id                Int     @id @default(autoincrement())
  name              String
  category          String  // NOZZLE | PLATE | HOTEND | OTHER
  defaultPrice      Float
  expectedLifeHours Float?
  flatCostPerHour   Float?  // kayış/fan/diğer: 0.3
  useActualAverage  Boolean @default(false)

  parts Part[]
}

// Takılı veya sökülmüş parça örneği
model Part {
  id                Int       @id @default(autoincrement())
  printerId         Int
  partTypeId        Int
  price             Float
  expectedLifeHours Float?
  flatCostPerHour   Float?
  installedAt       DateTime  @default(now())
  installedAtHours  Float
  removedAt         DateTime?
  removedAtHours    Float?
  actualLifeHours   Float?
  active            Boolean   @default(true)
  notes             String?

  printer  Printer  @relation(fields: [printerId], references: [id])
  partType PartType @relation(fields: [partTypeId], references: [id])

  @@index([printerId, active])
}

model Spool {
  id           Int       @id @default(autoincrement())
  brand        String
  material     String    // PLA, PETG, TPU...
  colorName    String
  colorHex     String?
  price        Float
  initialG     Float     @default(1000)
  remainingG   Float
  emptySpoolG  Float     @default(250)
  densityGcm3  Float     @default(1.24)
  diameterMm   Float     @default(1.75)
  purchaseDate DateTime?
  lowStockG    Float?    // boşsa ayarlardaki eşik
  archived     Boolean   @default(false)
  notes        String?
  createdAt    DateTime  @default(now())

  movements      SpoolMovement[]
  quoteFilaments QuoteFilament[]
  jobFilaments   PrintJobFilament[]
}

// Stok hareket defteri
model SpoolMovement {
  id         Int       @id @default(autoincrement())
  spoolId    Int
  deltaG     Float
  reason     String    // INITIAL | PRINT | WEIGH | MANUAL
  printJobId Int?
  note       String?
  createdAt  DateTime  @default(now())

  spool    Spool     @relation(fields: [spoolId], references: [id])
  printJob PrintJob? @relation(fields: [printJobId], references: [id])
}

model ModelFile {
  id          Int      @id @default(autoincrement())
  name        String
  fileName    String
  storagePath String
  fileType    String   // GCODE_3MF | GCODE | STL
  sizeBytes   Int
  sha256      String
  isEstimate  Boolean  @default(false)
  volumeCm3   Float?
  rawMetadata String?  // JSON
  createdAt   DateTime @default(now())

  plates    ModelPlate[]
  quotes    Quote[]
  printJobs PrintJob[]
}

model ModelPlate {
  id             Int     @id @default(autoincrement())
  modelFileId    Int
  plateIndex     Int
  printTimeSec   Int
  totalFilamentG Float
  objectCount    Int?
  thumbnailPath  String?

  modelFile ModelFile       @relation(fields: [modelFileId], references: [id], onDelete: Cascade)
  filaments PlateFilament[]

  @@unique([modelFileId, plateIndex])
}

model PlateFilament {
  id        Int     @id @default(autoincrement())
  plateId   Int
  slotIndex Int
  material  String
  colorHex  String?
  usedG     Float
  usedM     Float?

  plate ModelPlate @relation(fields: [plateId], references: [id], onDelete: Cascade)
}

model SalesPlatform {
  id              Int     @id @default(autoincrement())
  name            String  @unique
  commissionPct   Float   @default(0)
  commissionFixed Float   @default(0)
  active          Boolean @default(true)

  quotes Quote[]
  sales  Sale[]
}

model Quote {
  id             Int      @id @default(autoincrement())
  publicToken    String?  @unique
  name           String
  customer       String?
  status         String   @default("DRAFT") // DRAFT | SENT | ACCEPTED | REJECTED
  printerId      Int
  modelFileId    Int?
  plateIndex     Int?
  isEstimate     Boolean  @default(false)

  // Girdiler (hesap anındaki kopya, ayar değişse de teklif sabit kalır)
  printTimeSec        Int
  quantity            Int    @default(1)
  piecesPerPlate      Int    @default(1)
  prepMin             Float
  postMinPerPiece     Float
  laborHourlyRate     Float
  wastePct            Float
  electricityTariff   Float
  powerW              Float
  wearPerHour         Float
  depreciationPerHour Float
  failureRiskPct      Float
  packagingCost       Float
  shippingCost        Float
  platformId          Int?
  commissionPct       Float
  commissionFixed     Float
  vatPct              Float?
  pricingMode         String // MULTIPLIER | MARGIN
  multiplierMin       Float
  multiplierNormal    Float
  multiplierPremium   Float
  targetMarginPct     Float?
  roundingMode        String

  // Sonuçlar
  unitCost      Float
  totalCost     Float
  selectedTier  String? // MIN | NORMAL | PREMIUM | MARGIN | CUSTOM
  unitPrice     Float?
  breakdownJson String

  notes     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  printer   Printer        @relation(fields: [printerId], references: [id])
  modelFile ModelFile?     @relation(fields: [modelFileId], references: [id])
  platform  SalesPlatform? @relation(fields: [platformId], references: [id])
  filaments QuoteFilament[]
  extras    QuoteExtra[]
  printJobs PrintJob[]
  sales     Sale[]
}

model QuoteFilament {
  id         Int     @id @default(autoincrement())
  quoteId    Int
  spoolId    Int?
  slotIndex  Int?
  material   String
  colorHex   String?
  grams      Float
  pricePerKg Float

  quote Quote  @relation(fields: [quoteId], references: [id], onDelete: Cascade)
  spool Spool? @relation(fields: [spoolId], references: [id])
}

model QuoteExtra {
  id       Int     @id @default(autoincrement())
  quoteId  Int
  name     String
  cost     Float
  perPiece Boolean @default(true)

  quote Quote @relation(fields: [quoteId], references: [id], onDelete: Cascade)
}

model PrintJob {
  id             Int      @id @default(autoincrement())
  printerId      Int
  quoteId        Int?
  modelFileId    Int?
  name           String
  startedAt      DateTime
  durationSec    Int
  status         String   // SUCCESS | FAILED | CANCELLED
  piecesProduced Int      @default(1)
  costTotal      Float
  source         String   @default("MANUAL") // MANUAL | QUOTE | MQTT
  externalTaskId String?  @unique            // MQTT task id
  notes          String?
  createdAt      DateTime @default(now())

  printer        Printer            @relation(fields: [printerId], references: [id])
  quote          Quote?             @relation(fields: [quoteId], references: [id])
  modelFile      ModelFile?         @relation(fields: [modelFileId], references: [id])
  filaments      PrintJobFilament[]
  spoolMovements SpoolMovement[]
  sales          Sale[]
}

model PrintJobFilament {
  id         Int   @id @default(autoincrement())
  printJobId Int
  spoolId    Int
  grams      Float
  cost       Float

  printJob PrintJob @relation(fields: [printJobId], references: [id], onDelete: Cascade)
  spool    Spool    @relation(fields: [spoolId], references: [id])
}

model Sale {
  id              Int      @id @default(autoincrement())
  printJobId      Int?
  quoteId         Int?
  platformId      Int?
  soldAt          DateTime
  quantity        Int
  unitPrice       Float
  revenue         Float
  shippingCharged Float    @default(0)
  shippingCost    Float    @default(0)
  packagingCost   Float    @default(0)
  commission      Float    @default(0)
  vatAmount       Float    @default(0)
  costBasis       Float
  profit          Float
  customer        String?
  notes           String?
  createdAt       DateTime @default(now())

  printJob PrintJob?      @relation(fields: [printJobId], references: [id])
  quote    Quote?         @relation(fields: [quoteId], references: [id])
  platform SalesPlatform? @relation(fields: [platformId], references: [id])
}

model MaintenanceTask {
  id              Int       @id @default(autoincrement())
  printerId       Int
  name            String
  description     String?
  intervalHours   Float?
  intervalDays    Int?
  lastDoneAt      DateTime?
  lastDoneAtHours Float?
  active          Boolean   @default(true)

  printer Printer          @relation(fields: [printerId], references: [id])
  logs    MaintenanceLog[]
}

model MaintenanceLog {
  id          Int      @id @default(autoincrement())
  taskId      Int
  doneAt      DateTime @default(now())
  doneAtHours Float
  note        String?

  task MaintenanceTask @relation(fields: [taskId], references: [id], onDelete: Cascade)
}
```

## Klasör yapısı

```
prisma/            schema.prisma, migrations/, seed.ts
src/app/           App Router sayfaları (Türkçe URL)
  page.tsx         pano
  hesapla/         dosya yükleme + maliyet
  teklifler/[id]/  teklif listesi/detay
  paylas/[token]/  herkese açık teklif
  filament/  yazici/[id]/  bakim/  baskilar/  satislar/  ayarlar/
  api/             upload, pdf, export, import
src/components/    ui/, forms/, charts/
src/lib/cost/      saf maliyet/fiyat fonksiyonları + testler
src/lib/parsers/   threemf.ts, gcode.ts, stl.ts + testler + fixtures/
src/lib/services/  baskı kaydı, stok, parça saatleri (transaction)
src/lib/printers/  PrinterConnector arayüzü (sonraki faz MQTT için)
data/  uploads/    Docker volume'ları
```

## Açık sorular

1. Çarpan neye uygulanıyor? Öneri: üretim maliyeti (filament, elektrik, yıpranma, amortisman, işçilik, ek malzeme, risk) × çarpan. Paketleme/kargo çarpansız eklenir. Komisyon satış fiyatından hesaplanıp net kârdan düşülür.
2. KDV/DPH: açıksa öneri fiyatlar KDV dahil, kâr KDV hariç hesaplanır.
3. İşçilik: hazırlık plate başına, son işlem adet başına.
4. Yuvarlama: hep yukarı mı (247 → 249 / 250)?
5. Giriş şifresi gerekli mi? Paylaşım linkleri şifresiz.
6. Teklif PDF/link dili: Türkçe mi, Çekçe/İngilizce mi?
7. A1 alış fiyatı, tarihi, beklenen ömür saati (öneri 5000 saat)?
8. Varsayılan boş makara ağırlığı 250 g uygun mu?
9. Örnek dosyalar: çok renkli/çok plate'li bir `.gcode.3mf` ve düz bir `.gcode`.
