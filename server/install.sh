#!/bin/bash
# Installs or updates the online server of "Yerevan: The Return" on Ubuntu 22.04 or 24.04.
#   curl -fsSL https://raw.githubusercontent.com/nershakobyan/PinkYerevan/main/server/install.sh | bash
# It adds: /opt/yerevan (program), /var/lib/yerevan (players' data), /etc/yerevan (settings),
# the user "yerevan", the services yerevan and yerevan-web, and the command "yerevan".
# Everything runs inside main, so a download that breaks off half way does nothing.
main(){
set -euo pipefail
REPO=${YEREVAN_REPO:-https://github.com/nershakobyan/PinkYerevan.git}
NODE=22.24.0; CADDY=2.11.9
say(){ printf '\n\033[1m%s\033[0m\n' "$*"; }
stop(){ printf '\n\033[31mStopped: %s\033[0m\n' "$*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || stop "run this as root"
command -v apt-get >/dev/null && command -v systemctl >/dev/null || stop "this needs Ubuntu or Debian"
case $(uname -m) in
  x86_64) NA=x64; CA=amd64
    NS=d97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2
    CS=0e85544340290a16ce4bfb76fe7d65e9de1bf3a6e67f5ccfff30b30d27ea4c73e078077b7bf3e58ae60b6b12e44327705287059c775bca5782e8ee85ea7edd75;;
  aarch64) NA=arm64; CA=arm64
    NS=2c80687029b236cb3db838be270e061391b6cee0bf32ac9aa303a3f15c405152
    CS=9e5e76d7888542924de2c25353ae87c5f77e2a22c5b1198633cae13688922282e05383d142599205c88d8d80eee5e967d291214d7abce4835329a191b20dd6e0;;
  *) stop "unknown processor $(uname -m)";;
esac
# never take the web ports away from something that already runs here
if ! systemctl is-active -q yerevan-web; then
  BUSY=$(ss -ltnpH '( sport = :80 or sport = :443 )' | grep -o '"[^"]*"' | sort -u | tr '\n' ' ' || true)
  [ -z "$BUSY" ] || stop "another web server already uses port 80 or 443: $BUSY"
fi

say "1/5  Tools"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq; apt-get install -y -qq git curl ca-certificates xz-utils openssl >/dev/null
id yerevan >/dev/null 2>&1 || useradd --system --home /var/lib/yerevan --shell /usr/sbin/nologin yerevan
mkdir -p /opt/yerevan /etc/yerevan
install -d -o yerevan -g yerevan -m 700 /var/lib/yerevan /var/lib/yerevan/data /var/lib/yerevan/web
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
if [ "$(/opt/yerevan/node/bin/node -v 2>/dev/null)" != "v$NODE" ]; then
  curl -fsSL -o "$T/n" "https://nodejs.org/dist/v$NODE/node-v$NODE-linux-$NA.tar.xz"
  echo "$NS  $T/n" | sha256sum -c --quiet || stop "Node.js download is damaged"
  mkdir "$T/node"; tar xJf "$T/n" -C "$T/node" --strip-components=1; rm -rf /opt/yerevan/node; mv "$T/node" /opt/yerevan/node; fi
if ! /opt/yerevan/caddy version 2>/dev/null | grep -q "^v$CADDY "; then
  curl -fsSL -o "$T/c" "https://github.com/caddyserver/caddy/releases/download/v$CADDY/caddy_${CADDY}_linux_$CA.tar.gz"
  echo "$CS  $T/c" | sha512sum -c --quiet || stop "Caddy download is damaged"
  tar xzf "$T/c" -C "$T" caddy; install -m 755 "$T/caddy" /opt/yerevan/caddy; fi

say "2/5  Game server"
if [ -d /opt/yerevan/app/.git ]; then git -C /opt/yerevan/app fetch -q --depth 1 origin main; git -C /opt/yerevan/app reset -q --hard FETCH_HEAD
else rm -rf /opt/yerevan/app; git clone -q --depth 1 --filter=blob:none --sparse --branch main "$REPO" /opt/yerevan/app; git -C /opt/yerevan/app sparse-checkout set server; fi
(cd /opt/yerevan/app/server; PATH=/opt/yerevan/node/bin:$PATH npm ci --omit=dev --ignore-scripts --no-audit --no-fund --silent)

say "3/5  Address"
if [ -n "${YEREVAN_HOST:-}" ]; then echo "$YEREVAN_HOST" > /etc/yerevan/host
elif [ ! -s /etc/yerevan/host ]; then
  IP=$(ip -4 route get 1.1.1.1 2>/dev/null | grep -oP 'src \K[0-9.]+' || true)
  case "$IP" in ''|10.*|192.168.*|172.1[6-9].*|172.2[0-9].*|172.3[01].*|100.*|127.*) IP=$(curl -4fsS --max-time 10 https://api.ipify.org);; esac
  [[ "$IP" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || stop "could not find this server's address"
  echo "${IP//./-}.sslip.io" > /etc/yerevan/host; fi   # sslip.io is a free name that always points at the number inside it
HOST=$(cat /etc/yerevan/host); echo "$HOST"
cat > /etc/yerevan/Caddyfile <<C
{
	admin off
	${YEREVAN_CADDY:-}
}
$HOST {
	reverse_proxy 127.0.0.1:8080
}
C
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; fi

say "4/5  Services"
SAFE='User=yerevan
Group=yerevan
Restart=always
RestartSec=2
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
LockPersonality=yes
ReadWritePaths=/var/lib/yerevan
LimitNOFILE=16384'
cat > /etc/systemd/system/yerevan.service <<U
[Unit]
Description=Yerevan: The Return, online server
After=network-online.target
Wants=network-online.target
[Service]
WorkingDirectory=/opt/yerevan/app/server
Environment=NODE_ENV=production PORT=8080 DATA=/var/lib/yerevan/data
ExecStart=/opt/yerevan/node/bin/node --max-old-space-size=1200 server.js
$SAFE
[Install]
WantedBy=multi-user.target
U
cat > /etc/systemd/system/yerevan-web.service <<U
[Unit]
Description=Yerevan: The Return, HTTPS
After=network-online.target yerevan.service
Wants=network-online.target
[Service]
Environment=XDG_DATA_HOME=/var/lib/yerevan/web XDG_CONFIG_HOME=/var/lib/yerevan/web
ExecStart=/opt/yerevan/caddy run --config /etc/yerevan/Caddyfile --adapter caddyfile
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE
$SAFE
[Install]
WantedBy=multi-user.target
U
cat > /usr/local/bin/yerevan <<'Y'
#!/bin/bash
# yerevan status | import | update | logs | backups
H=$(cat /etc/yerevan/host)
case "${1:-status}" in
  status) systemctl is-active yerevan yerevan-web | paste -sd' ' | sed 's/^/services: /'; curl -fsS --max-time 10 "https://$H/health" && echo || echo "https://$H does not answer yet"; du -sh /var/lib/yerevan/data | cut -f1 | sed 's/^/data: /';;
  import) K=$(openssl rand -hex 24); (umask 077; echo "$K" > /var/lib/yerevan/data/import.key); chown yerevan:yerevan /var/lib/yerevan/data/import.key; printf '\nOpen this link on your computer and choose the file from Firebase.\nIt works once, for 24 hours. Do not share it.\n\nhttps://%s/import#%s\n\n' "$H" "$K";;
  update) curl -fsSL https://raw.githubusercontent.com/nershakobyan/PinkYerevan/main/server/install.sh | bash;;
  logs) journalctl -u yerevan -u yerevan-web -n "${2:-60}" --no-pager;;
  backups) ls -lh /var/lib/yerevan/data/backups;;
  *) echo "yerevan status | import | update | logs | backups";;
esac
Y
chmod 755 /usr/local/bin/yerevan
systemctl daemon-reload; systemctl enable -q yerevan yerevan-web; systemctl restart yerevan yerevan-web

say "5/5  Check"
for i in $(seq 30); do curl -fsS --max-time 3 http://127.0.0.1:8080/health >/dev/null 2>&1 && break; sleep 1; [ "$i" -lt 30 ] || { journalctl -u yerevan -n 15 --no-pager; stop "the game server did not start"; }; done
echo "Game server: running"
OK=; for i in $(seq 30); do curl -fsS ${YEREVAN_CURL:-} --max-time 5 "https://$HOST/health" >/dev/null 2>&1 && { OK=1; break; }; sleep 2; done
if [ -n "$OK" ]; then say "READY   https://$HOST/health"; echo "Next: type   yerevan import"
else journalctl -u yerevan-web -n 8 --no-pager | cut -c1-300; say "The game server runs, but https://$HOST does not answer yet."; echo "Open ports 80 and 443 in your provider's Firewall tab, wait a minute, then type   yerevan status"; fi
}
main "$@"
