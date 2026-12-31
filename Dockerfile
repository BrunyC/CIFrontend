# Imagem do painel: build estático do Vite servido pelo nginx (sem root), com
# os cabeçalhos de segurança de security-headers.ts e /api repassado ao gateway.
#
#   docker build -t cardoso/frontend .
#   docker run -p 8080:8080 -e API_UPSTREAM=http://api-gateway:3000 cardoso/frontend
#
# API_UPSTREAM: endereço do api-gateway (sem caminho no final).
# STORAGE_UPSTREAM (opcional): armazenamento S3 para servir as fotos em /storage.
# STORAGE_BUCKET (opcional): o único bucket repassado (padrão cardoso-media).
# NGINX_RESOLVER (opcional): DNS que re-resolve esses nomes a cada 10 s (padrão
# 127.0.0.11, o DNS interno das redes do Docker; fora do Docker, use o da rede).

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
ENV CI=true HUSKY=0
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
RUN npm run build \
  && npm run check:bundle \
  && node scripts/nginx-headers.mjs > security-headers.conf

FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
ENV API_UPSTREAM=http://api-gateway:3000 \
  STORAGE_UPSTREAM= \
  STORAGE_BUCKET=cardoso-media \
  NGINX_RESOLVER=127.0.0.11 \
  NGINX_ENVSUBST_FILTER="_UPSTREAM|RESOLVER"
USER root
RUN mkdir -p /etc/nginx/app/locations && chown -R nginx:nginx /etc/nginx/app
COPY --chmod=755 docker/40-storage-proxy.sh /docker-entrypoint.d/
COPY docker/default.conf.template /etc/nginx/templates/
COPY --from=build /app/security-headers.conf /etc/nginx/app/
COPY --from=build /app/dist /usr/share/nginx/html
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
