#!/bin/sh
# Docker crea ./data como root al montarlo; aquí se le da al usuario "node" antes de arrancar.
mkdir -p "${DATA_DIR:-/data}"
chown -R node:node "${DATA_DIR:-/data}"
exec su-exec node "$@"
