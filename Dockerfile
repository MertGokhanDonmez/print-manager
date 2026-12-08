# Print Manager: Next.js standalone + Prisma (SQLite)

FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate && npm run build

FROM base AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL="file:/app/data/app.db" \
    UPLOAD_DIR=/app/uploads

# Migration için Prisma CLI (package-lock'taki sürümle aynı)
RUN npm install -g prisma@6.19.3 && npm cache clean --force

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY docker-entrypoint.sh ./

RUN mkdir -p /app/data /app/uploads && chown -R node:node /app && chmod +x docker-entrypoint.sh
USER node
# VOLUME satırı yok: kalıcı klasörler docker-compose (volumes) veya barındırma servisinin diski ile bağlanır
EXPOSE 3000
CMD ["./docker-entrypoint.sh"]
