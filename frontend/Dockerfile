FROM node:24-alpine AS build

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
# The API spec comes from the backend: docker build --build-context spec=../backend .
COPY --from=spec openapi.json /spec/openapi.json

# Empty means the API is on the same origin, behind the nginx below.
ARG VITE_API_URL=
ENV VITE_API_URL=$VITE_API_URL \
  VITE_API_MOCKS=false \
  ORVAL_SPEC=/spec/openapi.json

RUN pnpm generate && pnpm build

FROM nginx:alpine AS runtime

# Filled in when the container starts, from API_UPSTREAM.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
