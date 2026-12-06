#!/bin/sh
# Container entrypoint for Render: nginx serves the built SPA and proxies the
# API paths to the public API host (see render.conf) instead of the private
# docker-compose network. On docker-compose the default config is left alone.
set -e

if [ -f /etc/nginx/conf.d/render.conf ] && [ "$USE_RENDER_CONF" = "1" ]; then
  echo "using render.conf"
  cp /etc/nginx/conf.d/render.conf /etc/nginx/conf.d/default.conf
fi

exec nginx -g 'daemon off;'
