FROM node:22-alpine AS build
WORKDIR /repo

COPY package.json package-lock.json* ./
COPY frontend/package.json frontend/
COPY backend/package.json  backend/
RUN npm install --workspaces --include-workspace-root

COPY frontend/ frontend/
RUN npm run build --workspace=@m3allem/frontend

FROM owasp/modsecurity-crs:4-nginx-alpine-202410090410

USER root
COPY infra/nginx/default.conf.template /etc/nginx/templates/conf.d/default.conf.template
COPY infra/nginx/m3allem_proxy.conf    /etc/nginx/templates/includes/m3allem_proxy.conf.template
COPY infra/nginx/modsecurity-exclusions.conf \
     /etc/modsecurity.d/owasp-crs/rules/REQUEST-900-EXCLUSION-RULES-BEFORE-CRS.conf
COPY --from=build /repo/frontend/dist /usr/share/nginx/html
RUN rm -f /docker-entrypoint.d/01-check-low-port.sh
