FROM node:24-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit --omit=dev

FROM node:24-alpine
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
