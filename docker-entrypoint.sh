#!/bin/sh
set -e
# Veritabanı şemasını güncelle, ilk kurulumda varsayılan verileri ekle, sunucuyu başlat
prisma migrate deploy --schema prisma/schema.prisma
node prisma/seed.mjs
exec node server.js
