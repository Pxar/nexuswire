FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache libc6-compat wget
FROM base AS deps
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --ignore-scripts || npm install --omit=dev
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
RUN addgroup -S nexus && adduser -S nexus -G nexus
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./package.json
COPY server.js ./server.js
COPY public ./public
COPY prisma ./prisma
RUN mkdir -p public/uploads && chown -R nexus:nexus /app
USER nexus
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1
CMD ["node", "server.js"]
