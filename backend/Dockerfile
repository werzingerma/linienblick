FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit --omit=dev

FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS runtime
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

FROM runtime
WORKDIR /app
ENV NODE_ENV=production LISTEN_HOST=0.0.0.0
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY shared ./shared
COPY backend ./backend
COPY worker ./worker
COPY database ./database
COPY frontend/data/city.gz frontend/data/tram.json ./frontend/data/
USER node
CMD ["node","backend/main.ts"]
