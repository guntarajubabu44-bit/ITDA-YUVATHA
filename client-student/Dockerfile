FROM node:22-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json ./server/package.json
COPY client-student/package.json ./client-student/package.json
COPY client-admin/package.json ./client-admin/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY Frontend/package.json ./Frontend/package.json
RUN npm ci --workspace=@yuvatha/client-student --include-workspace-root=false
COPY . .

ARG VITE_API_URL=/api
ARG VITE_SOCKET_URL
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_SOCKET_URL=${VITE_SOCKET_URL}
# Student UI flag: classic (default) or next. Visitors can still switch with ?ui=.
ARG VITE_STUDENT_UI=classic
ARG VITE_HELPLINE_NUMBER
ENV VITE_STUDENT_UI=${VITE_STUDENT_UI}
ENV VITE_HELPLINE_NUMBER=${VITE_HELPLINE_NUMBER}
RUN npm run build --workspace=@yuvatha/client-student

FROM nginx:1.27-alpine AS runtime
COPY deploy/nginx/client-app.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client-student/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
