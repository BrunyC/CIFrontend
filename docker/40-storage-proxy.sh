#!/bin/sh
# Repassa /storage ao armazenamento S3 (como o proxy do Vite em dev) quando
# STORAGE_UPSTREAM está definido, ex.: http://seaweedfs:8333. Em produção com
# CDN (MEDIA_PUBLIC_URL/MEDIA_UPLOAD_URL do catalog apontando para ela), deixe vazio.
set -eu

out=/etc/nginx/app/locations/storage.conf
if [ -z "${STORAGE_UPSTREAM:-}" ]; then
  rm -f "$out"
  exit 0
fi

cat > "$out" <<EOF
location /storage/ {
  proxy_pass ${STORAGE_UPSTREAM%/}/;
  proxy_http_version 1.1;
  # Envio direto do navegador (presigned POST, limite de 5 MB na política).
  client_max_body_size 6m;
}
EOF
echo "$0: /storage -> ${STORAGE_UPSTREAM}"
