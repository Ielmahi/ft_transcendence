# ---- stage 1: build the frontend ----
FROM node:22-alpine AS build
WORKDIR /repo

COPY package.json package-lock.json* ./
COPY frontend/package.json frontend/
COPY backend/package.json  backend/
RUN npm install --workspaces --include-workspace-root

COPY frontend/ frontend/
RUN npm run build --workspace=@m3allem/frontend

# ---- stage 2: nginx serves the build and proxies the API ----
FROM nginx:1.27-alpine

# Self-signed cert for local HTTPS (the refresh cookie is Secure).
RUN apk add --no-cache openssl \
 && mkdir -p /etc/nginx/certs \
 && openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
      -keyout /etc/nginx/certs/privkey.pem -out /etc/nginx/certs/fullchain.pem \
      -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

COPY infra/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/frontend/dist /usr/share/nginx/html
