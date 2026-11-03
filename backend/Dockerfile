FROM node:22-alpine
WORKDIR /repo

COPY package.json package-lock.json* ./
COPY backend/package.json backend/
RUN npm install --workspaces --include-workspace-root --omit=dev --ignore-scripts

COPY backend/ backend/

# The client is generated output, not source, so it is built here rather than
# committed. Run from the repository root, where npm workspaces hoist the
# client package.
RUN npx prisma generate --schema backend/prisma/schema.prisma

WORKDIR /repo/backend
# A new uploads volume inherits this ownership.
RUN mkdir -p uploads && chown node:node uploads
USER node
EXPOSE 3000
CMD ["npm", "run", "start"]
