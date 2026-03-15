# ── SPA build stage ─────────────────────────────────────────────────────────
FROM node:22-alpine AS spa-builder

WORKDIR /spa

COPY spa/package.json spa/package-lock.json* ./
COPY spa/.npmrc* ./
RUN npm ci --legacy-peer-deps && npm install react-is --legacy-peer-deps

COPY spa/tsconfig.json spa/tsconfig.app.json spa/tsconfig.node.json ./
COPY spa/vite.config.ts spa/index.html ./
COPY spa/src/ ./src/
RUN npm run build

# ── API build stage ────────────────────────────────────────────────────────
FROM node:22-alpine AS api-builder

WORKDIR /app

COPY api/package.json api/package-lock.json* ./
RUN npm ci

COPY api/tsconfig.json ./
COPY api/src/ ./src/
RUN npm run build

# ── Production stage ────────────────────────────────────────────────────────
FROM node:22-alpine AS runner

WORKDIR /app

RUN addgroup --system --gid 1001 nodejs \
 && adduser  --system --uid 1001 hono

COPY api/package.json api/package-lock.json* ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=api-builder /app/dist ./dist
COPY --from=spa-builder /spa/dist ./public

USER hono

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["node", "dist/index.js"]
