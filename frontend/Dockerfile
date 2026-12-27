FROM node:24-alpine AS build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund --omit=dev
COPY shared/ /app/shared/
COPY frontend/ ./
RUN HOSTED=1 npm run build

FROM caddy:2-alpine
COPY frontend/public/ /srv/
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/Linienblick-Netz.html /srv/index.html
