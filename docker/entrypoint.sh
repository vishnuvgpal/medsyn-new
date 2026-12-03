#!/bin/sh
# medask_doctors_app/docker/entrypoint.sh
#
# Render nginx.conf.template with the OTLP Authorization header substituted in,
# then exec nginx as PID 1.
set -eu

OTLP_AUTH_HEADER="$(cat /run/secrets/otlp_auth_header 2>/dev/null || true)"
export OTLP_AUTH_HEADER

# envsubst with an explicit allow-list — only ${OTLP_AUTH_HEADER} is
# substituted. nginx's own $variables ($host, $remote_addr, …) pass through
# untouched.
envsubst '${OTLP_AUTH_HEADER}' \
  < /etc/nginx/conf.d/default.conf.template \
  > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'
