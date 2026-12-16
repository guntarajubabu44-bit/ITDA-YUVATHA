FROM node:22-bookworm-slim AS dependencies

WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json ./server/package.json
COPY client-student/package.json ./client-student/package.json
COPY client-admin/package.json ./client-admin/package.json
RUN npm ci --omit=dev --workspace=@yuvatha/server --include-workspace-root=false

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV PORT=5000
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json ./
COPY server ./server
COPY shared ./shared
RUN mkdir -p /app/server/private-uploads && chown -R node:node /app/server/private-uploads
WORKDIR /app/server
USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
