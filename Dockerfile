# Stage 1: Build frontend
FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install
COPY frontend ./
RUN npm run build

# Stage 2: Production image
FROM node:22-alpine
WORKDIR /app

COPY backend/package.json backend/package-lock.json* ./backend/
RUN cd backend && npm install --production

COPY backend ./backend
COPY --from=frontend-build /app/frontend/dist ./backend/frontend/dist

RUN mkdir -p /app/data

EXPOSE 3001

CMD ["node", "backend/src/server.js"]
