FROM golang:1.26-alpine AS build
WORKDIR /src
ENV CGO_ENABLED=0 GOWORK=off
COPY go.mod go.sum ./
RUN go mod download
COPY . .
ARG VERSION=dev
RUN go build -trimpath -ldflags="-s -w -X main.version=${VERSION}" -o /out/buzzradar ./cmd/buzzradar

FROM alpine:3.22
RUN adduser -D -u 10001 radar && mkdir -p /data && chown radar /data
COPY --from=build /out/buzzradar /usr/local/bin/buzzradar
USER radar
ENV BUZZRADAR_DB=/data/buzzradar.db BUZZRADAR_ADDR=:8080
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=6 CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
ENTRYPOINT ["buzzradar"]
