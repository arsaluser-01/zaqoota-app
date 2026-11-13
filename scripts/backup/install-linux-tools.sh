#!/usr/bin/env bash
# Disposable GitHub Ubuntu runner only. No source credentials are present here.
set -euo pipefail
source /etc/os-release
test "$ID" = ubuntu
test "$VERSION_ID" = 24.04
sudo apt-get update -qq
sudo apt-get install -y curl ca-certificates gnupg rclone
key_file=$(mktemp)
curl --proto '=https' --tlsv1.2 --fail --silent --show-error \
  https://www.postgresql.org/media/keys/ACCC4CF8.asc -o "$key_file"
fingerprint=$(gpg --batch --show-keys --with-colons "$key_file" | awk -F: '$1 == "fpr" { print $10; exit }')
test "$fingerprint" = B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8
sudo install -D -m 0644 "$key_file" /usr/share/keyrings/zaqoota-pgdg.asc
printf '%s\n' 'deb [signed-by=/usr/share/keyrings/zaqoota-pgdg.asc] https://apt.postgresql.org/pub/repos/apt noble-pgdg main' | sudo tee /etc/apt/sources.list.d/zaqoota-pgdg.list >/dev/null
sudo apt-get update -qq
sudo apt-get install -y postgresql-client-17
echo /usr/lib/postgresql/17/bin >> "$GITHUB_PATH"
/usr/lib/postgresql/17/bin/pg_dump --version
rclone version
