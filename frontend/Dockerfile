FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund --omit=dev
COPY shared/ /app/shared/
COPY frontend/ ./
RUN HOSTED=1 EXTERNAL_SCRIPT=1 npm run build

# Build the same Caddy release with patched Go and transport dependencies.
FROM golang:1.27.5-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS server
WORKDIR /build
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    go mod init linienblick.local/web && \
    go get github.com/caddyserver/caddy/v2/cmd/caddy@v2.11.9 github.com/klauspost/compress@v1.20.2 golang.org/x/net@v0.65.0 && \
    CGO_ENABLED=0 go build -p 4 -trimpath -ldflags="-s -w" -o /caddy github.com/caddyserver/caddy/v2/cmd/caddy

FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
RUN apk upgrade --no-cache
COPY --from=server /caddy /usr/bin/caddy
COPY frontend/public/ /srv/
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/app.js /srv/app.js
COPY --from=build /app/Linienblick-Netz.html /srv/index.html
