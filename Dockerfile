FROM node:20-alpine AS builder

WORKDIR /app

ARG GEMINI_API_KEY
ARG VITE_APP_USERNAME
ARG VITE_APP_PASSWORD

ENV GEMINI_API_KEY=${GEMINI_API_KEY}
ENV VITE_APP_USERNAME=${VITE_APP_USERNAME}
ENV VITE_APP_PASSWORD=${VITE_APP_PASSWORD}

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --production

COPY server.js ./
COPY --from=builder /app/dist ./dist

RUN mkdir -p /data

EXPOSE 80

ENV DATA_DIR=/data
ENV NODE_ENV=production
ENV PORT=80

CMD ["node", "server.js"]
