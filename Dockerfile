# medask_doctors_app/Dockerfile
#
# One-stage nginx image for the MedAsk doctors SPA. The Vite build runs OUTSIDE
# Docker on the operator host (make build-medask-web runs `pnpm run build` first
# — this app is pnpm, unlike web/ and medask_admin_app/) — the dist/ output is
# architecture-independent and is COPIED in below.
# Building the bundle in-container would force QEMU on Apple Silicon and crash
# esbuild (`fatal error: lfstack.push`). Same rationale as web/Dockerfile.
#
# nginx.conf.template is rendered at container start by docker/entrypoint.sh
# (envsubst ${OTLP_AUTH_HEADER} from /run/secrets/otlp_auth_header). The bundle
# never carries the credential. Platform selection stays at the docker build
# command because the legacy release builder does not define TARGETPLATFORM.
FROM nginx:alpine

RUN apk add --no-cache gettext

COPY dist/ /usr/share/nginx/html
COPY nginx.conf.template /etc/nginx/conf.d/default.conf.template
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 5173

ENTRYPOINT ["/entrypoint.sh"]
