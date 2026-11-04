FROM node:20-alpine AS runner
WORKDIR /app

# Optymalizacja cache npm
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# Kopiowanie rdzenia i modułów wtyczkowych
COPY core/ ./core/
COPY modules/ ./modules/

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["node", "core/hub-server.js"]

