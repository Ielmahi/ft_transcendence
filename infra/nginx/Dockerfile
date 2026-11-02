# ---- stage 1: build the frontend ----
FROM node:22-alpine AS build
WORKDIR /repo

COPY package.json package-lock.json* ./
COPY frontend/package.json frontend/
COPY backend/package.json  backend/
RUN npm install --workspaces --include-workspace-root

COPY frontend/ frontend/
RUN npm run build --workspace=@m3allem/frontend

# ---- stage 2: nginx + ModSecurity (OWASP CRS) serves the build and proxies the API ----
# The image renders /etc/nginx/templates at start-up, generates a self-signed
# cert at $SSL_CERT (the refresh cookie is Secure, so HTTPS is required)
# and runs as the unprivileged nginx user on 8080/8443.
FROM owasp/modsecurity-crs:4-nginx-alpine-202410090410

USER root
# Our server blocks replace the image's default reverse-proxy ones.
COPY infra/nginx/default.conf.template /etc/nginx/templates/conf.d/default.conf.template
COPY infra/nginx/m3allem_proxy.conf    /etc/nginx/templates/includes/m3allem_proxy.conf.template
COPY infra/nginx/modsecurity-exclusions.conf \
     /etc/modsecurity.d/owasp-crs/rules/REQUEST-900-EXCLUSION-RULES-BEFORE-CRS.conf
COPY --from=build /repo/frontend/dist /usr/share/nginx/html
USER nginx
