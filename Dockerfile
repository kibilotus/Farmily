# ───────────────────────────────────────────────
#  우리들의 작은 시골마을 — 운영용 이미지
#  1단계: 프론트엔드 빌드 + 네이티브 모듈 컴파일
#  2단계: 실행에 필요한 것만 담은 가벼운 이미지
# ───────────────────────────────────────────────
FROM node:22-bookworm-slim AS build
WORKDIR /app

# better-sqlite3 네이티브 빌드에 필요한 도구
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY server/package.json server/package.json
COPY web/package.json web/package.json
RUN npm ci

COPY . .
# 스프라이트 생성 + 폰트 복사 + 프론트엔드 번들
RUN npm run build \
 && npm prune --omit=dev \
 && rm -rf web/src web/public tools/sprites/*.mjs .git

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=4000 \
    DATABASE_FILE=/data/farmily.sqlite
WORKDIR /app

RUN mkdir -p /data && chown -R node:node /data

COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/server ./server
COPY --from=build --chown=node:node /app/web/dist ./web/dist
COPY --from=build --chown=node:node /app/tools ./tools

USER node
EXPOSE 4000
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/src/index.js"]
