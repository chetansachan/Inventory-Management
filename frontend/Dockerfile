FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Config used when the container runs on Render (API at a public host, no
# docker-compose network). The hook below activates it when USE_RENDER_CONF=1.
COPY render.conf /etc/nginx/conf.d/render.conf
COPY render-conf.sh /docker-entrypoint.d/99-render-conf.sh
RUN chmod +x /docker-entrypoint.d/99-render-conf.sh
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80