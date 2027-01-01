#!/bin/sh
# Repassa /storage/<bucket das fotos> ao armazenamento S3 (como o proxy do Vite
# em dev) quando STORAGE_UPSTREAM está definido, ex.: http://seaweedfs:8333. Em
# produção com CDN (MEDIA_PUBLIC_URL/MEDIA_UPLOAD_URL do catalog apontando para
# ela), deixe vazio.
#
# SÓ o bucket das fotos (STORAGE_BUCKET, padrão cardoso-media) passa, e só para
# ver (GET/HEAD) e enviar (POST pré-assinado). Os outros buckets do mesmo
# armazenamento (XML fiscais, anexos, exportações da conta) não têm rota.
set -eu

out=/etc/nginx/app/locations/storage.conf
if [ -z "${STORAGE_UPSTREAM:-}" ]; then
  rm -f "$out"
  exit 0
fi

bucket="${STORAGE_BUCKET:-cardoso-media}"
upstream="${STORAGE_UPSTREAM%/}"

cat > "$out" <<EOF
# Envio direto do navegador: POST pré-assinado na raiz do bucket.
# Destino em variável para o nginx re-resolver o nome (ver o resolver do
# default.conf); por isso o caminho é reescrito antes (/storage/x -> /x).
location = /storage/${bucket} {
  limit_except POST { deny all; }
  include /etc/nginx/app/security-headers.conf;
  set \$storage_upstream ${upstream};
  rewrite ^/storage(/.*)\$ \$1 break;
  proxy_pass \$storage_upstream;
  proxy_http_version 1.1;
  # Limite de 5 MB na política do envio; aqui só um teto.
  client_max_body_size 6m;
}

# Fotos: só leitura (GET inclui HEAD).
location /storage/${bucket}/ {
  limit_except GET { deny all; }
  include /etc/nginx/app/security-headers.conf;
  set \$storage_upstream ${upstream};
  rewrite ^/storage(/.*)\$ \$1 break;
  proxy_pass \$storage_upstream;
  proxy_http_version 1.1;
}

# Qualquer outro bucket: 404 (e não a página do app).
location /storage/ {
  include /etc/nginx/app/security-headers.conf;
  return 404;
}
EOF
echo "$0: /storage/${bucket} -> ${upstream}/${bucket}"
