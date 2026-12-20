FROM node:20-alpine
WORKDIR /app/app
COPY app/package.json ./
RUN npm install --omit=dev
COPY app/src ./src
COPY config /app/config
ENV CONFIG_DIR=/app/config
CMD ["node", "src/server.js"]
