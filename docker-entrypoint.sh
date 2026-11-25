#!/bin/sh

echo "=== Docker Entrypoint Debug ==="
echo "VITE_API_BASE: ${VITE_API_BASE}"
echo "Template file exists: $(test -f /usr/share/nginx/html/config.js.template && echo 'YES' || echo 'NO')"

echo "Injecting environment variables..."

# Replace environment variables in config.js
envsubst '${VITE_API_BASE}' < /usr/share/nginx/html/config.js.template > /usr/share/nginx/html/config.js

echo "Generated config.js:"
cat /usr/share/nginx/html/config.js

# Where nginx gets the <head> fragment (title, link-preview tags) for
# index.html. Defaults to the public backend address.
export SITE_HEAD_URL="${SITE_HEAD_URL:-${VITE_API_BASE%/}/api/site-head}"
echo "SITE_HEAD_URL: ${SITE_HEAD_URL}"
export RESOLVER="$(awk '/^nameserver/ { print $2; exit }' /etc/resolv.conf)"
RESOLVER="${RESOLVER:-127.0.0.11}"
envsubst '${SITE_HEAD_URL} ${RESOLVER}' < /etc/nginx/templates-balkar/default.conf.template > /etc/nginx/conf.d/default.conf

echo "Starting nginx..."

# Start nginx
exec nginx -g 'daemon off;'
