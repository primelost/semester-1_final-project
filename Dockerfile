FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/data/items.seed.json ./data/items.seed.json
COPY --from=build /app/data/bookings.seed.json ./data/bookings.seed.json
VOLUME ["/app/data"]
EXPOSE 3001
CMD ["npm", "start"]
