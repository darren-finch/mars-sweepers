#!/usr/bin/env bash
# Runs on the machine every minute. Picks up a git push or a changed setting, and
# goes back to the last version if the new one does not start.
set -euo pipefail
exec 9>/run/mars-update.lock
flock -n 9 || exit 0

APP=/opt/mars/app
ETC=/etc/mars
source $ETC/storage.env
cd $APP
export HOME=/root

# The settings hold a secret key, so nobody else may read them, even while they arrive.
rm -f $ETC/settings.new
install -m 600 /dev/null $ETC/settings.new
# Terraform writes the settings after the machine exists, so wait for them at first.
until curl -fsS "${BACKUP_URL%/}/settings.env" -o $ETC/settings.new; do
  if [ -f $ETC/settings.env ]; then
    # Carry on with the settings it has, so a git push still arrives.
    echo "The settings could not be fetched. BACKUP_URL in $ETC/storage.env may be out of date." >&2
    cat $ETC/settings.env >$ETC/settings.new
    break
  fi
  sleep 5
done
branch=$(sed -n 's/^BRANCH=//p' $ETC/settings.new)
processes=$(sed -n 's/^PROCESSES=//p' $ETC/settings.new)
git fetch -q origin "$branch"
old=$(cat $ETC/running 2>/dev/null || true)
new=$(git rev-parse FETCH_HEAD)

settings=same
cmp -s $ETC/settings.new $ETC/settings.env || settings=changed
if [ "$old" = "$new" ] && [ $settings = same ]; then exit 0; fi
# A version that failed is not tried again until something changes.
if [ "$(cat $ETC/failed 2>/dev/null || true)" = "$new" ] && [ $settings = same ]; then exit 0; fi

healthy() {
  for i in $(seq 1 "$processes"); do
    for try in $(seq 1 30); do
      curl -fsS -o /dev/null "http://127.0.0.1:810$i/health" && continue 2
      sleep 1
    done
    return 1
  done
}
start() {
  git reset -q --hard "$1"
  bash infra/vm/setup.sh
  for i in $(seq 1 "$processes"); do systemctl restart "mars@$i"; done
}

# The page alone, or the plans, can change without interrupting anyone.
if [ -n "$old" ] && [ $settings = same ] &&
  ! git diff --name-only "$old" "$new" | grep -qE '^(src|server|infra/vm|package)'; then
  git reset -q --hard "$new"
  bash infra/vm/version.sh
  echo "$new" >$ETC/running
  echo "Now at $new. The servers were left running."
  exit 0
fi

mv $ETC/settings.new $ETC/settings.env
chmod 600 $ETC/settings.env
if start "$new" && healthy; then
  echo "$new" >$ETC/running
  rm -f $ETC/failed
  echo "Now running $new."
else
  echo "$new" >$ETC/failed
  echo "$new did not start." >&2
  if [ -n "$old" ] && [ "$old" != "$new" ]; then
    start "$old"
    healthy || true
    echo "Went back to $old." >&2
  fi
  exit 1
fi
