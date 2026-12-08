#!/bin/sh
set -e
# Veritabanı ve yükleme klasörleri yoksa oluştur (tek kalıcı disk kullanan sunucularda yollar ortam değişkeniyle değişir)
DB_FILE="${DATABASE_URL#file:}"
mkdir -p "$(dirname "$DB_FILE")" "${UPLOAD_DIR:-/app/uploads}"
# Veritabanı şemasını güncelle, ilk kurulumda varsayılan verileri ekle, sunucuyu başlat
prisma migrate deploy --schema prisma/schema.prisma
node prisma/seed.mjs
exec node server.js
