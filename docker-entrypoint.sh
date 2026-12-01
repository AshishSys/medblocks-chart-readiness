#!/bin/sh
# Local .env sets PORT=3000 for bun dev. This container is published on 8080.
# Cloud Run injects its own PORT, which is left unchanged.
if [ "$PORT" = "3000" ]; then
  export PORT=8080
fi
exec bun src/index.ts
