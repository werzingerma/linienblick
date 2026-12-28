FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund --omit=dev
COPY shared/ /app/shared/
COPY frontend/ ./
RUN HOSTED=1 EXTERNAL_SCRIPT=1 npm run build

FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
COPY frontend/public/ /srv/
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/app.js /srv/app.js
COPY --from=build /app/Linienblick-Netz.html /srv/index.html
