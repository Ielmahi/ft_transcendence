# ---- stage 1: build the SPA. Thrown away. ----
FROM node:22-alpine AS build
WORKDIR /repo

COPY package.json package-lock.json* ./
COPY frontend/package.json frontend/
COPY backend/package.json  backend/
# --omit=optional strips Rollup's platform binary and breaks the build.
RUN npm install --workspaces --include-workspace-root

COPY frontend/ frontend/
RUN npm run build --workspace=@m3allem/frontend

# ---- stage 2: nginx with ModSecurity and CRS compiled in ----
# Engine settings come from environment variables; see docker-compose.yml.
FROM owasp/modsecurity-crs:4.25-nginx-alpine-lts

# Replaces the image's own config. envsubst only substitutes names present in
# the environment, so nginx variables survive.
COPY infra/nginx/default.conf /etc/nginx/templates/conf.d/default.conf.template

# CRS loads rules/*.conf alphabetically; RESPONSE-999 lands last.
COPY infra/modsecurity/exclusions.conf \
     /etc/modsecurity.d/owasp-crs/rules/RESPONSE-999-EXCLUSION-RULES-AFTER-CRS.conf

COPY --from=build /repo/frontend/dist /usr/share/nginx/html

USER root
RUN mkdir -p /var/www/uploads && chown -R nginx:nginx /var/www/uploads
USER nginx
