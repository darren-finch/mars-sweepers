#!/usr/bin/env bash
# Makes the machine match this version of the repo. Safe to run again at any time.
set -euo pipefail

NODE_VERSION=24.24.0
APP=/opt/mars/app
ETC=/etc/mars
setting() { sed -n "s/^$1=//p" $ETC/settings.env; }
host=$(setting SITE_HOST)
processes=$(setting PROCESSES)
export DEBIAN_FRONTEND=noninteractive

# Node, straight from nodejs.org and checked against its published sums.
if [ "$(node --version 2>/dev/null || true)" != "v$NODE_VERSION" ]; then
  arch=$(uname -m | sed 's/aarch64/arm64/; s/x86_64/x64/')
  name="node-v$NODE_VERSION-linux-$arch.tar.gz"
  tmp=$(mktemp -d)
  curl -fsSL "https://nodejs.org/dist/v$NODE_VERSION/$name" -o "$tmp/$name"
  curl -fsSL "https://nodejs.org/dist/v$NODE_VERSION/SHASUMS256.txt" | grep " $name\$" >"$tmp/sum"
  (cd "$tmp" && sha256sum -c --quiet sum)
  tar -xzf "$tmp/$name" -C /usr/local --strip-components=1 --no-same-owner
  rm -rf "$tmp"
fi

# Caddy serves the page and looks after the HTTPS certificate.
if ! command -v caddy >/dev/null; then
  apt-get install -y gpg curl
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key |
    gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt >/etc/apt/sources.list.d/caddy-stable.list
  chmod 644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi

# Oracle's Ubuntu blocks every port but SSH on the machine itself, whatever the
# network rules say.
if [ -f /etc/iptables/rules.v4 ]; then
  for port in 80 443; do
    iptables -C INPUT -p tcp --dport $port -j ACCEPT 2>/dev/null ||
      iptables -I INPUT 1 -p tcp --dport $port -j ACCEPT
  done
  netfilter-persistent save
fi

id mars &>/dev/null || useradd --system --home-dir /var/lib/mars --shell /usr/sbin/nologin mars
install -d -o mars -g mars -m 750 /var/lib/mars
cd $APP
npm ci --omit=dev --ignore-scripts --no-audit --no-fund

# What the page needs to find the co-op servers. Only public values belong here, and
# never SUPABASE_SERVICE_KEY. The servers read that one from settings.env themselves.
install -d -m 755 $ETC/public
node >$ETC/public/config.json - "$processes" "$(setting SUPABASE_URL)" "$(setting SUPABASE_KEY)" "https://$host" <<'JS'
const [processes, supabaseUrl, supabaseKey, site] = process.argv.slice(2);
const servers = Array.from({ length: +processes }, (_, i) => ({ id: `${i + 1}`, name: `Home ${i + 1}`, url: `/s${i + 1}` }));
console.log(JSON.stringify({ site, servers, supabaseUrl, supabaseKey }));
JS
chmod 755 $ETC
chmod 644 $ETC/public/config.json
bash infra/vm/version.sh

{
  echo "$host {"
  echo "  encode zstd gzip"
  for i in $(seq 1 "$processes"); do
    echo "  handle_path /s$i/* {"
    echo "    reverse_proxy 127.0.0.1:810$i"
    echo "  }"
  done
  cat <<'CADDY'
  handle /config.json {
    root * /etc/mars/public
    header Cache-Control no-store
    # The Windows app reads this from its own address.
    header Access-Control-Allow-Origin "*"
    file_server
  }
  handle /version.json {
    root * /etc/mars/public
    header Cache-Control no-store
    file_server
  }
  # Only the game itself. The plans, tests and server code stay private.
  @game path / /index.html /styles.css /src/* /media/*
  handle @game {
    root * /opt/mars/app
    # File names never change, so browsers must ask whether theirs is current.
    header Cache-Control no-cache
    file_server
  }
  handle {
    respond "Not found" 404
  }
}
CADDY
} >/etc/caddy/Caddyfile.new
if ! cmp -s /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile; then
  caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile.new
  mv /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile
  systemctl enable caddy
  systemctl reload-or-restart caddy
fi

cat >/etc/systemd/system/mars@.service <<'UNIT'
[Unit]
Description=Mars Sweepers co-op server %i
After=network-online.target
Wants=network-online.target

[Service]
User=mars
WorkingDirectory=/opt/mars/app
EnvironmentFile=/etc/mars/settings.env
EnvironmentFile=/etc/mars/storage.env
Environment=SERVER_ID=%i COOP_HOST=127.0.0.1 COOP_PORT=810%i DATA_DIR=/var/lib/mars/worlds-%i
ExecStart=/usr/local/bin/node server/index.js
Restart=always
RestartSec=2
# Stopping saves every open world first.
TimeoutStopSec=60
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
ReadWritePaths=/var/lib/mars

[Install]
WantedBy=multi-user.target
UNIT

cat >/etc/systemd/system/mars-update.service <<'UNIT'
[Unit]
Description=Pull the latest Mars Sweepers
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/bin/bash /opt/mars/app/infra/vm/update.sh
UNIT

cat >/etc/systemd/system/mars-update.timer <<'UNIT'
[Unit]
Description=Check for a new Mars Sweepers every minute

[Timer]
OnBootSec=1min
OnUnitInactiveSec=1min

[Install]
WantedBy=timers.target
UNIT

systemctl daemon-reload
for unit in $(systemctl list-units --plain --no-legend 'mars@*' | awk '{print $1}'); do
  i=${unit#mars@}
  i=${i%.service}
  [ "$i" -le "$processes" ] || systemctl disable --now "$unit"
done
for i in $(seq 1 "$processes"); do systemctl enable "mars@$i"; done
systemctl enable --now mars-update.timer
