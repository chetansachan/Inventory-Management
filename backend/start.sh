#!/bin/sh
# Container entrypoint: apply pending migrations, then start the API.
set -e

echo "applying migrations"
node dist/db/migrate.js

echo "starting api"
exec node dist/server.js
