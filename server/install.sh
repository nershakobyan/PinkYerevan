#!/bin/bash
# Installs or updates the online server of "Yerevan: The Return" on Ubuntu 22.04 or 24.04.
#   curl -fsSL https://raw.githubusercontent.com/nershakobyan/PinkYerevan/main/server/install.sh | bash     (while the repository is public)
# After that "yerevan update" is enough. It also works with a private repository once "yerevan key" is added there.
# It adds: PostgreSQL with the database "yerevan", /opt/yerevan (program), /var/lib/yerevan (journal and backups), /etc/yerevan (settings),
# the user "yerevan", the services yerevan and yerevan-web, and the command "yerevan".
# Everything runs inside main, so a download that breaks off half way does nothing.
main(){
set -euo pipefail
umask 022   # some servers create files that only root may open; the game's own user must read these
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
apt-get update -qq; apt-get install -y -qq git openssh-client curl ca-certificates xz-utils openssl >/dev/null
id yerevan >/dev/null 2>&1 || useradd --system --home /var/lib/yerevan --shell /usr/sbin/nologin yerevan
mkdir -p /opt/yerevan /etc/yerevan
# the database. Only programs on this server that run as the user "yerevan" can open it, so it needs no password
command -v psql >/dev/null && [ -d /etc/postgresql ] || apt-get install -y -qq postgresql >/dev/null
systemctl enable -q postgresql; systemctl start postgresql
for i in $(seq 30); do runuser -u postgres -- psql -Atqc 'select 1' >/dev/null 2>&1 && break; sleep 1; [ "$i" -lt 30 ] || stop "the database did not start"; done
[ "$(runuser -u postgres -- psql -Atqc "select 1 from pg_roles where rolname='yerevan'")" = 1 ] || runuser -u postgres -- createuser yerevan
[ "$(runuser -u postgres -- psql -Atqc "select 1 from pg_database where datname='yerevan'")" = 1 ] || runuser -u postgres -- createdb -O yerevan -E UTF8 -T template0 yerevan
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
A=/opt/yerevan/app
# how this server reads the repository: with its own read-only key, or without one while the repository is public
cat > /opt/yerevan/git.sh <<'G'
K=${YEREVAN_KEYS:-/root/.yerevan}; PRIV=${YEREVAN_SSH:-ssh://git@ssh.github.com:443/nershakobyan/PinkYerevan.git}; PUB=${YEREVAN_REPO:-https://github.com/nershakobyan/PinkYerevan.git}
mkdir -p "$K"; chmod 700 "$K"
[ -s "$K/key" ] || ssh-keygen -q -t ed25519 -N '' -C yerevan-server -f "$K/key"
echo '[ssh.github.com]:443 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl' > "$K/hosts"
export GIT_TERMINAL_PROMPT=0 GIT_SSH_COMMAND="ssh -i $K/key -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=15 -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$K/hosts"
key_works(){ timeout 40 git ls-remote "$PRIV" refs/heads/main 2>/dev/null | grep -q .; }
is_public(){ timeout 40 git ls-remote "$PUB" refs/heads/main 2>/dev/null | grep -q .; }
source_url(){ if key_works; then echo "$PRIV"; elif is_public; then echo "$PUB"; else return 1; fi; }
show_key(){ printf '\nOpen  https://github.com/nershakobyan/PinkYerevan/settings/keys/new\nTitle: server\nKey: copy this whole line\n\n%s\n\nLeave "Allow write access" off and press Add key. Then type   yerevan key   again.\n\n' "$(cat "$K/key.pub")"; }
G
. /opt/yerevan/git.sh
URL=$(source_url) || { show_key; stop "this server may not read the repository yet"; }
# a copy from the first installer can lack files: start that one again
if [ -d $A/.git ] && [ ! -s $A/database.rules.json ]; then rm -rf $A; fi
if [ -d $A/.git ]; then git -C $A fetch -q --depth 1 "$URL" main; git -C $A reset -q --hard FETCH_HEAD
else rm -rf $A; git clone -q --depth 1 --branch main "$URL" $A; fi
for f in database.rules.json server/server.js server/package-lock.json; do [ -s $A/$f ] || stop "the download is not complete, $f is missing"; done
(cd /opt/yerevan/app/server; PATH=/opt/yerevan/node/bin:$PATH npm ci --omit=dev --ignore-scripts --no-audit --no-fund --silent)

# the Windows installer: built by GitHub, kept in the branch "windows" in pieces. The game runs without it, so trouble here only gives a message
windows(){ local n o=/opt/yerevan/download t f; n=$(timeout 40 git ls-remote "$URL" refs/heads/windows | cut -f1); [ -n "$n" ] || return 0; [ "$n" != "$(cat $o/version 2>/dev/null)" ] || return 0
  [ "$(df --output=avail -m /opt/yerevan | tail -1)" -gt 700 ] || { echo "Not enough disk space for the Windows installer"; return 0; }
  t=$(mktemp -d /opt/yerevan/win.XXXX); f=Yerevan-The-Return-Setup.exe
  if git clone -q --depth 1 --branch windows "$URL" "$t/w" && cat "$t"/w/part-* > "$t/$f" && (cd "$t" && sha256sum -c --quiet w/sum); then mkdir -p $o; chmod 755 $o; chmod 644 "$t/$f"; mv "$t/$f" "$o/$f"; echo "$n" > $o/version; echo "Windows installer: new version"; else echo "The Windows installer could not be downloaded, the old one stays"; fi; rm -rf "$t"; }
windows || true

chmod 755 /opt/yerevan /etc/yerevan; chmod -R a+rX /opt/yerevan/node /opt/yerevan/app /opt/yerevan/caddy

say "3/5  Address"
if [ -n "${YEREVAN_HOST:-}" ]; then echo "$YEREVAN_HOST" > /etc/yerevan/host
elif [ ! -s /etc/yerevan/host ]; then
  IP=$(ip -4 route get 1.1.1.1 2>/dev/null | grep -oP 'src \K[0-9.]+' || true)
  case "$IP" in ''|10.*|192.168.*|172.1[6-9].*|172.2[0-9].*|172.3[01].*|100.*|127.*) IP=$(curl -4fsS --max-time 10 https://api.ipify.org);; esac
  [[ "$IP" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || stop "could not find this server's address"
  echo "${IP//./-}.sslip.io" > /etc/yerevan/host; fi   # sslip.io is a free name that always points at the number inside it
HOST=$(cat /etc/yerevan/host); echo "$HOST"
# an inside port that nothing else uses
systemctl stop yerevan 2>/dev/null || true; sleep 1; PORT=
for p in 8080 8081 8082 8090 18080 28080; do (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null || { PORT=$p; break; }; done
[ -n "$PORT" ] || stop "no free port inside this server"
cat > /etc/yerevan/Caddyfile <<C
{
	admin off
	${YEREVAN_CADDY:-}
}
$HOST {
	encode zstd gzip
	# the game itself: only these files, nothing else from the folder
	@game path / /index.html /signin.html /files.json /js/* /img/* /data/*
	handle @game {
		root * /opt/yerevan/app
		@stamped query v=*
		header Cache-Control "no-cache"
		header @stamped Cache-Control "public, max-age=31536000, immutable"
		header X-Content-Type-Options nosniff
		file_server
	}
	@windows path /download/Yerevan-The-Return-Setup.exe
	handle @windows {
		root * /opt/yerevan
		header Cache-Control "no-cache"
		header Content-Disposition attachment
		file_server
	}
	@online path /.ws /health /import
	handle @online {
		reverse_proxy 127.0.0.1:$PORT
	}
	respond 404
}
# the bare number leads to the secure address
http:// {
	redir https://$HOST{uri} 302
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
After=network-online.target postgresql.service
Wants=network-online.target postgresql.service
[Service]
WorkingDirectory=/opt/yerevan/app/server
Environment=NODE_ENV=production PORT=$PORT DATA=/var/lib/yerevan/data PGHOST=/var/run/postgresql PGUSER=yerevan PGDATABASE=yerevan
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
# yerevan status | players | db | import | update | key | logs | backups
db(){ cd /; runuser -u yerevan -- psql -h /var/run/postgresql yerevan "$@"; }
H=$(cat /etc/yerevan/host)
case "${1:-status}" in
  status) systemctl is-active yerevan yerevan-web | paste -sd' ' | sed 's/^/services: /'; curl -fsS --max-time 10 "https://$H/health" && echo || echo "https://$H does not answer yet"; db -Atc "select 'database: '||pg_size_pretty(pg_database_size('yerevan'))||', '||count(*)||' rows' from data";;
  players) db -c "select name, money, last_save::timestamp(0) from players order by last_save desc limit ${2:-50}";;
  db) shift; db "$@";;
  import) K=$(openssl rand -hex 24); (umask 077; echo "$K" > /var/lib/yerevan/data/import.key); chown yerevan:yerevan /var/lib/yerevan/data/import.key; printf '\nOpen this link on your computer and choose the file from Firebase.\nIt works once, for 24 hours. Do not share it.\n\nhttps://%s/import#%s\n\n' "$H" "$K";;
  key) . /opt/yerevan/git.sh; if key_works; then echo "The key works. This server can update from the repository, also when it is private."; else show_key; fi;;
  update) . /opt/yerevan/git.sh; U=$(source_url) || { show_key; exit 1; }; N=$(mktemp); trap 'rm -f "$N"' EXIT
    git -C /opt/yerevan/app fetch -q --depth 1 "$U" main && git -C /opt/yerevan/app show FETCH_HEAD:server/install.sh > "$N" && bash "$N";;
  logs) journalctl -u yerevan -u yerevan-web -n "${2:-60}" --no-pager;;
  backups) ls -lh /var/lib/yerevan/data/backups;;
  *) echo "yerevan status | players | db | import | update | key | logs | backups";;
esac
Y
chmod 755 /usr/local/bin/yerevan
chmod 644 /etc/yerevan/* /etc/systemd/system/yerevan.service /etc/systemd/system/yerevan-web.service
rm -rf /etc/systemd/system/yerevan.service.d /etc/systemd/system/yerevan-web.service.d
systemctl daemon-reload; systemctl enable -q yerevan yerevan-web; systemctl reset-failed yerevan yerevan-web 2>/dev/null || true; systemctl restart yerevan yerevan-web

say "5/5  Check"
up(){ for i in $(seq 20); do curl -fsS --noproxy '*' --max-time 3 "http://127.0.0.1:$PORT/health" >/dev/null 2>&1 && return 0; sleep 1; done; return 1; }
if ! up; then
  # small virtual servers cannot always give a service its own view of the disk. Then run without that; still as the plain user "yerevan"
  if journalctl -u yerevan -n 40 --no-pager 2>/dev/null | grep -qE 'NAMESPACE|status=2(18|2[0-9]|3[0-9])/'; then
    echo "This server does not support every protection. Trying without."
    for u in yerevan yerevan-web; do mkdir -p /etc/systemd/system/$u.service.d; printf '[Service]\nProtectSystem=no\nProtectHome=no\nPrivateTmp=no\nPrivateDevices=no\nProtectKernelTunables=no\nProtectKernelModules=no\nProtectControlGroups=no\nReadWritePaths=\n' > /etc/systemd/system/$u.service.d/plain.conf; done
    systemctl daemon-reload; systemctl restart yerevan yerevan-web; fi
  if ! up; then
    printf '\n----- send a picture of this part -----\n'
    . /etc/os-release; echo "$PRETTY_NAME, $(uname -r), $(systemd-detect-virt 2>/dev/null || true)"; free -m | sed -n 2p; df -h / | tail -1
    systemctl show yerevan -p Result -p ExecMainCode -p ExecMainStatus | paste -sd' '
    journalctl -u yerevan -n 25 --no-pager -o cat | cut -c1-200 | awk '!seen[$0]++'
    printf -- '---------------------------------------\n'; stop "the game server did not start"; fi; fi
echo "Game server: running"
OK=; for i in $(seq 30); do curl -fsS ${YEREVAN_CURL:-} --max-time 5 "https://$HOST/health" >/dev/null 2>&1 && { OK=1; break; }; sleep 2; done
if [ -n "$OK" ]; then say "READY"; echo "Play here:  https://$HOST/"
  [ ! -s /opt/yerevan/download/version ] || echo "Windows:    https://$HOST/download/Yerevan-The-Return-Setup.exe"
  [ "$URL" = "$PRIV" ] || printf '\nThis server still reads the public repository. Before you make it private, type   yerevan key\n'
else journalctl -u yerevan-web -n 8 --no-pager | cut -c1-300; say "The game server runs, but https://$HOST does not answer yet."; echo "Open ports 80 and 443 in your provider's Firewall tab, wait a minute, then type   yerevan status"; fi
}
main "$@"; exit
