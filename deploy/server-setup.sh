#!/usr/bin/env bash
# One-time preparation of a fresh Hetzner server (Ubuntu 24.04), run as root:
#   bash server-setup.sh
# Installs Docker, a firewall and automatic security updates, and schedules the nightly backup.
set -euo pipefail

apt-get update
apt-get -y upgrade
apt-get -y install ca-certificates curl git ufw unattended-upgrades fail2ban sqlite3

# Docker from Docker's own repository
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get -y install docker-ce docker-ce-cli containerd.io docker-compose-plugin

# Firewall: only SSH and the website
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443
ufw --force enable

# Security updates install themselves
dpkg-reconfigure -f noninteractive unattended-upgrades

# SSH: keys only (the key was added when the server was created in Hetzner)
sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/' /etc/ssh/sshd_config
systemctl reload ssh || systemctl reload sshd

# Folder for the site's data, owned by the user the app runs as (uid 1000 = "node" in the image)
mkdir -p /opt/site/data/uploads
chown -R 1000:1000 /opt/site/data

# Nightly backup at 03:30
cat > /etc/cron.d/site-backup <<'CRON'
30 3 * * * root /opt/site/deploy/backup.sh >> /var/log/site-backup.log 2>&1
CRON

echo "Gata. Urmează: copiați codul în /opt/site, completați /opt/site/deploy/.env, apoi: cd /opt/site/deploy && docker compose up -d --build"
