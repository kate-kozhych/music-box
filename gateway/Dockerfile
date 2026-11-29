# syntax=docker/dockerfile:1
FROM node:24-alpine AS spa
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM nginx:1.28-alpine
COPY gateway/nginx.conf /etc/nginx/conf.d/default.conf
COPY gateway/spa-headers.conf /etc/nginx/snippets/spa-headers.conf
COPY --from=spa /app/frontend/dist/ /usr/share/nginx/html/
EXPOSE 80
RUN chmod -R a+rX /usr/share/nginx/html /etc/nginx/conf.d /etc/nginx/snippets
