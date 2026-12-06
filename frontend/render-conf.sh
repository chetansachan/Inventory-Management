#!/bin/sh
# nginx entrypoint hook (runs before nginx starts).
#
# On Render the API is a separate public service, so the docker-compose config
# that proxies to the private `api` host cannot resolve. When USE_RENDER_CONF=1
# the public-API config takes its place. Without the flag (docker-compose) the
# original config is left untouched.
set -e

if [ "$USE_RENDER_CONF" = "1" ] && [ -f /etc/nginx/conf.d/render.conf ]; then
  echo "render: activating render.conf (public API host)"
  cp /etc/nginx/conf.d/render.conf /etc/nginx/conf.d/default.conf
fi
