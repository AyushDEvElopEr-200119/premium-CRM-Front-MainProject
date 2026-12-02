# syntax=docker/dockerfile:1.7
# The dashboard (Vite build) served by nginx, which forwards /api and /uploads to the backend so the sign-in
# cookie stays on the dashboard's own address.
ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
# Each brand's website, for the page builder's live preview
ARG VITE_SITE_URL_PT=
ARG VITE_SITE_URL_AC=
ARG VITE_SITE_URL_PC=
ENV VITE_SITE_URL_PT=$VITE_SITE_URL_PT VITE_SITE_URL_AC=$VITE_SITE_URL_AC VITE_SITE_URL_PC=$VITE_SITE_URL_PC
RUN npx vite build

FROM nginx:1.29-alpine
ENV PORT=5173 API_URL=http://127.0.0.1:3007
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 5173
HEALTHCHECK --interval=15s --timeout=5s --retries=4 CMD wget -qO- "http://127.0.0.1:${PORT}/" >/dev/null || exit 1
