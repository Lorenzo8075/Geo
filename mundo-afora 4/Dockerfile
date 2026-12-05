# Build stage: generates map data and compiles the phone/TV pages.
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Runtime: just the server, the built pages and the game data.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY --from=build /app/dist ./dist
COPY --from=build /app/data/world.json /app/data/brazil.json ./data/
EXPOSE 3000
CMD ["node", "server/index.js"]
