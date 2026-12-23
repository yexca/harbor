FROM --platform=$BUILDPLATFORM node:24-alpine AS web
WORKDIR /src
COPY package.json package-lock.json .npmrc tsconfig.json ./
RUN npm ci
COPY server/web/app.ts ./server/web/
RUN node node_modules/typescript/bin/tsc

FROM --platform=$BUILDPLATFORM golang:1.26-alpine AS build
ARG TARGETOS=linux
ARG TARGETARCH
WORKDIR /src
COPY go.mod ./
COPY server ./server
COPY --from=web /src/server/web/app.js ./server/web/
RUN GOMAXPROCS=2 CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -p 2 -trimpath -ldflags="-s -w" -o /harbor ./server

FROM alpine:3.23
RUN apk add --no-cache ca-certificates \
    && addgroup -g 10001 harbor \
    && adduser -D -H -u 10001 -G harbor harbor \
    && mkdir /data && chown harbor:harbor /data
COPY --from=build /harbor /harbor
USER harbor:harbor
ENV HARBOR_ADDR=:7750 HARBOR_DATA_DIR=/data
EXPOSE 7750
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD ["/harbor", "healthcheck"]
ENTRYPOINT ["/harbor"]
