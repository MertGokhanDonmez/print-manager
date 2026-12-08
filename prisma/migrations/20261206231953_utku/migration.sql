-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PrintJob" (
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
    "forUtku" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PrintJob_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PrintJob_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PrintJob_modelFileId_fkey" FOREIGN KEY ("modelFileId") REFERENCES "ModelFile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_PrintJob" ("costTotal", "createdAt", "durationSec", "externalTaskId", "id", "modelFileId", "name", "notes", "piecesProduced", "printerId", "quoteId", "source", "startedAt", "status") SELECT "costTotal", "createdAt", "durationSec", "externalTaskId", "id", "modelFileId", "name", "notes", "piecesProduced", "printerId", "quoteId", "source", "startedAt", "status" FROM "PrintJob";
DROP TABLE "PrintJob";
ALTER TABLE "new_PrintJob" RENAME TO "PrintJob";
CREATE UNIQUE INDEX "PrintJob_externalTaskId_key" ON "PrintJob"("externalTaskId");
CREATE INDEX "PrintJob_printerId_startedAt_idx" ON "PrintJob"("printerId", "startedAt");
CREATE TABLE "new_Quote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "publicToken" TEXT,
    "name" TEXT NOT NULL,
    "customer" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "printerId" INTEGER NOT NULL,
    "modelFileId" INTEGER,
    "plateIndex" INTEGER,
    "isEstimate" BOOLEAN NOT NULL DEFAULT false,
    "forUtku" BOOLEAN NOT NULL DEFAULT false,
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
INSERT INTO "new_Quote" ("breakdownJson", "commissionFixed", "commissionPct", "createdAt", "customer", "depreciationPerHour", "electricityTariff", "failureRiskPct", "id", "isEstimate", "laborHourlyRate", "modelFileId", "multiplierMin", "multiplierNormal", "multiplierPremium", "name", "notes", "packagingCost", "piecesPerPlate", "plateIndex", "platformId", "postMinPerPiece", "powerW", "prepMin", "pricingMode", "printTimeSec", "printerId", "publicToken", "quantity", "roundingMode", "selectedTier", "shippingCost", "status", "targetMarginPct", "totalCost", "unitCost", "unitPrice", "updatedAt", "vatPct", "wastePct", "wearPerHour") SELECT "breakdownJson", "commissionFixed", "commissionPct", "createdAt", "customer", "depreciationPerHour", "electricityTariff", "failureRiskPct", "id", "isEstimate", "laborHourlyRate", "modelFileId", "multiplierMin", "multiplierNormal", "multiplierPremium", "name", "notes", "packagingCost", "piecesPerPlate", "plateIndex", "platformId", "postMinPerPiece", "powerW", "prepMin", "pricingMode", "printTimeSec", "printerId", "publicToken", "quantity", "roundingMode", "selectedTier", "shippingCost", "status", "targetMarginPct", "totalCost", "unitCost", "unitPrice", "updatedAt", "vatPct", "wastePct", "wearPerHour" FROM "Quote";
DROP TABLE "Quote";
ALTER TABLE "new_Quote" RENAME TO "Quote";
CREATE UNIQUE INDEX "Quote_publicToken_key" ON "Quote"("publicToken");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
