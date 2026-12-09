# syntax=docker/dockerfile:1.7
# Builds the dashboard and serves it with nginx, which also proxies /v1 and /widget.js to the gateway.
# Used by backend/docker-compose.yml (service "frontend").

FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
# Empty = same-origin: the browser calls /v1 on this nginx, which forwards to the gateway.
ARG VITE_API_BASE_URL=
ARG VITE_SHOW_DEMO_LOGIN=false
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_SHOW_DEMO_LOGIN=$VITE_SHOW_DEMO_LOGIN
RUN npm run build

FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
