FROM node:22-alpine
WORKDIR /app

# Install backend deps
COPY backend/package.json ./backend/
RUN cd backend && npm install --production

# Copy source
COPY backend ./backend
COPY frontend/dist ./backend/frontend/dist

# Data directory
RUN mkdir -p /app/data

EXPOSE 3001

CMD ["node", "backend/src/server.js"]
