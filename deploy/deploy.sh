#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

[ -e .env ] || ln -sfn /opt/ips/.env .env

docker compose build
docker compose down --volumes api db
docker compose up -d --remove-orphans --wait --wait-timeout 300
docker compose ps

docker image prune -f
docker builder prune -f --filter until=168h
