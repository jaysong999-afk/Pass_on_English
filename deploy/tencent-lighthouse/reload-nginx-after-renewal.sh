#!/bin/sh
set -eu

containers=$(/usr/bin/docker ps \
  --filter label=com.docker.compose.project=pass-on-english \
  --filter label=com.docker.compose.service=nginx \
  --format '{{.ID}}')

set -- $containers
if [ "$#" -ne 1 ]; then
  echo "Expected exactly one running PassOn English Nginx container; found $#" >&2
  exit 1
fi

exec /usr/bin/docker exec "$1" nginx -s reload
