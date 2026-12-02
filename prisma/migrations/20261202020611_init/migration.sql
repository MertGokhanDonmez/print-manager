-- CreateTable
CREATE TABLE "Settings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "currency" TEXT NOT NULL DEFAULT 'CZK',
    "electricityTariff" REAL NOT NULL DEFAULT 6,
    "laborHourlyRate" REAL NOT NULL DEFAULT 0,
    "wastePct" REAL NOT NULL DEFAULT 10,
    "failureRiskPct" REAL NOT NULL DEFAULT 5,
    "failureRiskAuto" BOOLEAN NOT NULL DEFAULT false,
    "multiplierMin" REAL NOT NULL DEFAULT 2,
    "multiplierNormal" REAL NOT NULL DEFAULT 3,
    "multiplierPremium" REAL NOT NULL DEFAULT 4,
    "roundingMode" TEXT NOT NULL DEFAULT 'NONE',
    "vatEnabled" BOOLEAN NOT NULL DEFAULT false,
    "vatPct" REAL NOT NULL DEFAULT 21,
    "lowStockThresholdG" REAL NOT NULL DEFAULT 150,
    "partWarnPct" REAL NOT NULL DEFAULT 80,
    "defaultEmptySpoolG" REAL NOT NULL DEFAULT 250,
    "defaultPrepMin" REAL NOT NULL DEFAULT 5,
    "defaultPostMin" REAL NOT NULL DEFAULT 0,
    "defaultPackaging" REAL NOT NULL DEFAULT 0,
    "defaultShipping" REAL NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Printer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "model" TEXT NOT NULL DEFAULT 'Bambu Lab A1',
    "purchasePrice" REAL NOT NULL DEFAULT 0,
    "purchaseDate" DATETIME,
    "expectedLifeHours" REAL NOT NULL DEFAULT 5000,
    "totalHours" REAL NOT NULL DEFAULT 150,
    "powerW" REAL NOT NULL DEFAULT 100,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "serialNumber" TEXT,
    "ipAddress" TEXT,
    "accessCode" TEXT,
    "mqttEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PartType" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "defaultPrice" REAL NOT NULL DEFAULT 0,
    "expectedLifeHours" REAL,
    "flatCostPerHour" REAL,
    "useActualAverage" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "Part" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "printerId" INTEGER NOT NULL,
    "partTypeId" INTEGER NOT NULL,
    "price" REAL NOT NULL,
    "expectedLifeHours" REAL,
    "flatCostPerHour" REAL,
    "installedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "installedAtHours" REAL NOT NULL,
    "removedAt" DATETIME,
    "removedAtHours" REAL,
    "actualLifeHours" REAL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    CONSTRAINT "Part_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Part_partTypeId_fkey" FOREIGN KEY ("partTypeId") REFERENCES "PartType" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Spool" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brand" TEXT NOT NULL,
    "material" TEXT NOT NULL,
    "colorName" TEXT NOT NULL,
    "colorHex" TEXT,
    "price" REAL NOT NULL,
    "initialG" REAL NOT NULL DEFAULT 1000,
    "remainingG" REAL NOT NULL,
    "emptySpoolG" REAL NOT NULL DEFAULT 250,
    "densityGcm3" REAL NOT NULL DEFAULT 1.24,
    "diameterMm" REAL NOT NULL DEFAULT 1.75,
    "purchaseDate" DATETIME,
    "lowStockG" REAL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "SpoolMovement" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "spoolId" INTEGER NOT NULL,
    "deltaG" REAL NOT NULL,
    "reason" TEXT NOT NULL,
    "printJobId" INTEGER,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SpoolMovement_spoolId_fkey" FOREIGN KEY ("spoolId") REFERENCES "Spool" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SpoolMovement_printJobId_fkey" FOREIGN KEY ("printJobId") REFERENCES "PrintJob" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ModelFile" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "isEstimate" BOOLEAN NOT NULL DEFAULT false,
    "volumeCm3" REAL,
    "rawMetadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ModelPlate" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "modelFileId" INTEGER NOT NULL,
    "plateIndex" INTEGER NOT NULL,
    "printTimeSec" INTEGER NOT NULL,
    "totalFilamentG" REAL NOT NULL,
    "objectCount" INTEGER,
    "thumbnailPath" TEXT,
    CONSTRAINT "ModelPlate_modelFileId_fkey" FOREIGN KEY ("modelFileId") REFERENCES "ModelFile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlateFilament" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "plateId" INTEGER NOT NULL,
    "slotIndex" INTEGER NOT NULL,
    "material" TEXT NOT NULL,
    "colorHex" TEXT,
    "usedG" REAL NOT NULL,
    "usedM" REAL,
    CONSTRAINT "PlateFilament_plateId_fkey" FOREIGN KEY ("plateId") REFERENCES "ModelPlate" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SalesPlatform" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "commissionPct" REAL NOT NULL DEFAULT 0,
    "commissionFixed" REAL NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "Quote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "publicToken" TEXT,
    "name" TEXT NOT NULL,
    "customer" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "printerId" INTEGER NOT NULL,
    "modelFileId" INTEGER,
    "plateIndex" INTEGER,
    "isEstimate" BOOLEAN NOT NULL DEFAULT false,
    "printTimeSec" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "piecesPerPlate" INTEGER NOT NULL DEFAULT 1,
    "prepMin" REAL NOT NULL,
    "postMinPerPiece" REAL NOT NULL,
    "laborHourlyRate" REAL NOT NULL,
    "wastePct" REAL NOT NULL,
    "electricityTariff" REAL NOT NULL,
    "powerW" REAL NOT NULL,
    "wearPerHour" REAL NOT NULL,
    "depreciationPerHour" REAL NOT NULL,
    "failureRiskPct" REAL NOT NULL,
    "packagingCost" REAL NOT NULL,
    "shippingCost" REAL NOT NULL,
    "platformId" INTEGER,
    "commissionPct" REAL NOT NULL,
    "commissionFixed" REAL NOT NULL,
    "vatPct" REAL,
    "pricingMode" TEXT NOT NULL,
    "multiplierMin" REAL NOT NULL,
    "multiplierNormal" REAL NOT NULL,
    "multiplierPremium" REAL NOT NULL,
    "targetMarginPct" REAL,
    "roundingMode" TEXT NOT NULL,
    "unitCost" REAL NOT NULL,
    "totalCost" REAL NOT NULL,
    "selectedTier" TEXT,
    "unitPrice" REAL,
    "breakdownJson" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Quote_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Quote_modelFileId_fkey" FOREIGN KEY ("modelFileId") REFERENCES "ModelFile" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Quote_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "SalesPlatform" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteFilament" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quoteId" INTEGER NOT NULL,
    "spoolId" INTEGER,
    "slotIndex" INTEGER,
    "material" TEXT NOT NULL,
    "colorHex" TEXT,
    "grams" REAL NOT NULL,
    "pricePerKg" REAL NOT NULL,
    CONSTRAINT "QuoteFilament_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "QuoteFilament_spoolId_fkey" FOREIGN KEY ("spoolId") REFERENCES "Spool" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteExtra" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quoteId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "cost" REAL NOT NULL,
    "perPiece" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "QuoteExtra_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PrintJob" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "printerId" INTEGER NOT NULL,
    "quoteId" INTEGER,
    "modelFileId" INTEGER,
    "name" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "piecesProduced" INTEGER NOT NULL DEFAULT 1,
    "costTotal" REAL NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "externalTaskId" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PrintJob_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PrintJob_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PrintJob_modelFileId_fkey" FOREIGN KEY ("modelFileId") REFERENCES "ModelFile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PrintJobFilament" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "printJobId" INTEGER NOT NULL,
    "spoolId" INTEGER NOT NULL,
    "grams" REAL NOT NULL,
    "cost" REAL NOT NULL,
    CONSTRAINT "PrintJobFilament_printJobId_fkey" FOREIGN KEY ("printJobId") REFERENCES "PrintJob" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PrintJobFilament_spoolId_fkey" FOREIGN KEY ("spoolId") REFERENCES "Spool" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Sale" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "printJobId" INTEGER,
    "quoteId" INTEGER,
    "platformId" INTEGER,
    "soldAt" DATETIME NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" REAL NOT NULL,
    "revenue" REAL NOT NULL,
    "shippingCharged" REAL NOT NULL DEFAULT 0,
    "shippingCost" REAL NOT NULL DEFAULT 0,
    "packagingCost" REAL NOT NULL DEFAULT 0,
    "commission" REAL NOT NULL DEFAULT 0,
    "vatAmount" REAL NOT NULL DEFAULT 0,
    "costBasis" REAL NOT NULL,
    "profit" REAL NOT NULL,
    "customer" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Sale_printJobId_fkey" FOREIGN KEY ("printJobId") REFERENCES "PrintJob" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Sale_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Sale_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "SalesPlatform" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MaintenanceTask" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "printerId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "intervalHours" REAL,
    "intervalDays" INTEGER,
    "lastDoneAt" DATETIME,
    "lastDoneAtHours" REAL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "MaintenanceTask_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MaintenanceLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "taskId" INTEGER NOT NULL,
    "doneAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "doneAtHours" REAL NOT NULL,
    "note" TEXT,
    CONSTRAINT "MaintenanceLog_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "MaintenanceTask" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Printer_serialNumber_key" ON "Printer"("serialNumber");

-- CreateIndex
CREATE INDEX "Part_printerId_active_idx" ON "Part"("printerId", "active");

-- CreateIndex
CREATE INDEX "Part_partTypeId_idx" ON "Part"("partTypeId");

-- CreateIndex
CREATE INDEX "SpoolMovement_spoolId_idx" ON "SpoolMovement"("spoolId");

-- CreateIndex
CREATE UNIQUE INDEX "ModelPlate_modelFileId_plateIndex_key" ON "ModelPlate"("modelFileId", "plateIndex");

-- CreateIndex
CREATE UNIQUE INDEX "SalesPlatform_name_key" ON "SalesPlatform"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Quote_publicToken_key" ON "Quote"("publicToken");

-- CreateIndex
CREATE UNIQUE INDEX "PrintJob_externalTaskId_key" ON "PrintJob"("externalTaskId");

-- CreateIndex
CREATE INDEX "PrintJob_printerId_startedAt_idx" ON "PrintJob"("printerId", "startedAt");

-- CreateIndex
CREATE INDEX "Sale_soldAt_idx" ON "Sale"("soldAt");
