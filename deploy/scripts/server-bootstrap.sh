#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# One-time Hostinger VPS bootstrap for Sydney Funeral Printing.
#
# Run ONCE as root on a fresh Ubuntu 24.04 LTS box:
#
#   scp deploy/scripts/server-bootstrap.sh root@<VPS_IP>:/tmp/
#   ssh root@<VPS_IP> 'bash /tmp/server-bootstrap.sh'
#
# Installs Docker + Compose v2, Nginx, certbot, fail2ban; creates the `deploy`
# user and /srv/sfp; configures the firewall; hardens SSH; generates the CI
# deploy key. It does NOT touch DNS, request a certificate, or start the app —
# those need values only you have. Follow DEPLOYMENT.md from Phase 4 afterwards.
#
# Idempotent: safe to re-run.
# ─────────────────────────────────────────────────────────────────────────────
set -Eeuo pipefail

DEPLOY_USER="${DEPLOY_USER:-deploy}"
APP_DIR="${APP_DIR:-/srv/sfp}"
SWAP_SIZE="${SWAP_SIZE:-2G}"

log()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m!!  %s\033[0m\n' "$*"; }

if [[ $EUID -ne 0 ]]; then
  echo "Run this as root." >&2
  exit 1
fi

# ── 1. Base packages ─────────────────────────────────────────────────────────
log "Updating the system"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y \
  ca-certificates curl gnupg git ufw fail2ban nginx \
  certbot python3-certbot-nginx unattended-upgrades apt-listchanges

# Security patches apply themselves; this box is unattended between deploys.
dpkg-reconfigure -f noninteractive unattended-upgrades

# ── 2. Swap ──────────────────────────────────────────────────────────────────
# Next.js builds happen in CI, so the VPS never needs much memory — but Node can
# spike, and OOM-killing a container mid-deploy is a miserable failure mode.
if swapon --show | grep -q '/swapfile'; then
  log "Swap already configured"
else
  log "Creating ${SWAP_SIZE} swap"
  fallocate -l "$SWAP_SIZE" /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl -w vm.swappiness=10
  grep -q '^vm.swappiness' /etc/sysctl.conf || echo 'vm.swappiness=10' >> /etc/sysctl.conf
fi

# ── 3. Docker Engine + Compose v2 ────────────────────────────────────────────
# From Docker's own apt repo, NOT Ubuntu's docker.io package — the latter ships
# the deprecated `docker-compose` v1 binary, and deploy.sh needs `docker compose`.
if command -v docker >/dev/null 2>&1; then
  log "Docker already installed ($(docker --version))"
else
  log "Installing Docker Engine + Compose v2"
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
    -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y \
    docker-ce docker-ce-cli containerd.io \
    docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker

# Belt and braces: the compose file sets per-service log limits, but this catches
# any container started by hand.
if [[ ! -f /etc/docker/daemon.json ]]; then
  log "Setting global Docker log rotation"
  cat > /etc/docker/daemon.json <<'JSON'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}
JSON
  systemctl restart docker
fi

# ── 4. Deploy user ───────────────────────────────────────────────────────────
# NOTE: membership of the `docker` group is effectively root. That is acceptable
# here precisely because this host does nothing except run these two containers —
# do not add other workloads or users to it.
if id "$DEPLOY_USER" >/dev/null 2>&1; then
  log "User ${DEPLOY_USER} already exists"
else
  log "Creating ${DEPLOY_USER}"
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
fi
usermod -aG docker "$DEPLOY_USER"

install -d -m 0700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/${DEPLOY_USER}/.ssh"
touch "/home/${DEPLOY_USER}/.ssh/authorized_keys"
chmod 600 "/home/${DEPLOY_USER}/.ssh/authorized_keys"
chown "${DEPLOY_USER}:${DEPLOY_USER}" "/home/${DEPLOY_USER}/.ssh/authorized_keys"

# ── 5. Application directory ─────────────────────────────────────────────────
# Holds ONLY runtime files. No source code is ever checked out here — images are
# built in GitHub Actions and pulled from GHCR.
log "Creating ${APP_DIR}"
install -d -m 0755 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$APP_DIR"
install -d -m 0755 -o "$DEPLOY_USER" -g "$DEPLOY_USER" /srv/backups

# ── 6. Firewall ──────────────────────────────────────────────────────────────
# 22/80/443 only. Container ports are published to 127.0.0.1 in
# docker-compose.yml, but UFW would not protect them anyway: Docker writes its
# own iptables rules ahead of UFW's chain, so binding to loopback is what
# actually keeps 3000 and 5001 off the internet. Both together, by design.
log "Configuring UFW"
ufw --force reset >/dev/null
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp   comment 'SSH'
ufw allow 80/tcp   comment 'HTTP'
ufw allow 443/tcp  comment 'HTTPS'
ufw --force enable
ufw status verbose

# ── 7. SSH hardening ─────────────────────────────────────────────────────────
# Applied as a drop-in so an OS upgrade rewriting sshd_config cannot silently
# revert it.
log "Hardening SSH"
cat > /etc/ssh/sshd_config.d/99-sfp-hardening.conf <<'CONF'
PasswordAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
ChallengeResponseAuthentication no
X11Forwarding no
MaxAuthTries 3
ClientAliveInterval 300
ClientAliveCountMax 2
CONF

# ── 8. fail2ban ──────────────────────────────────────────────────────────────
cat > /etc/fail2ban/jail.d/sshd.local <<'CONF'
[sshd]
enabled  = true
port     = ssh
maxretry = 5
bantime  = 1h
findtime = 10m
CONF
systemctl enable --now fail2ban
systemctl restart fail2ban

# ── 9. CI deploy key ─────────────────────────────────────────────────────────
# A dedicated keypair for GitHub Actions, separate from your personal key, so it
# can be revoked on its own.
CI_KEY="/home/${DEPLOY_USER}/.ssh/github_actions_deploy"
if [[ -f "$CI_KEY" ]]; then
  log "CI deploy key already exists at ${CI_KEY}"
else
  log "Generating CI deploy key"
  sudo -u "$DEPLOY_USER" ssh-keygen -t ed25519 -N '' -C 'github-actions-deploy' -f "$CI_KEY"
  cat "${CI_KEY}.pub" >> "/home/${DEPLOY_USER}/.ssh/authorized_keys"
fi

# ── 10. Restart SSH last ─────────────────────────────────────────────────────
# After the key is in authorized_keys — restarting before that, with password
# auth already disabled, would lock you out of the box.
log "Restarting SSH"
sshd -t
systemctl restart ssh || systemctl restart sshd

# ── Done ─────────────────────────────────────────────────────────────────────
cat <<EOF

═══════════════════════════════════════════════════════════════════════════════
 Bootstrap complete.
═══════════════════════════════════════════════════════════════════════════════

 Docker:  $(docker --version)
 Compose: $(docker compose version --short)
 Nginx:   $(nginx -v 2>&1 | sed 's|nginx version: ||')

 REMAINING MANUAL STEPS (details in DEPLOYMENT.md):

 1. Add YOUR OWN public key so you can still log in as ${DEPLOY_USER}:
      echo 'ssh-ed25519 AAAA... you@laptop' >> /home/${DEPLOY_USER}/.ssh/authorized_keys

 2. Copy this PRIVATE key into the GitHub secret VPS_SSH_KEY (whole file,
    including the BEGIN/END lines):

$(cat "$CI_KEY")

 3. Copy docker-compose.yml and deploy/scripts/deploy.sh into ${APP_DIR}/,
    then create ${APP_DIR}/.env from .env.production.example and
      chmod 600 ${APP_DIR}/.env

 4. Log in to GHCR as ${DEPLOY_USER} with a read:packages PAT:
      sudo -u ${DEPLOY_USER} docker login ghcr.io -u <github-user> --password-stdin

 5. MongoDB Atlas → Network Access → add this server's IP:
      $(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || echo '<could not detect — run: curl https://api.ipify.org>')

 6. Point DNS at that IP, install the Nginx config, then run certbot.

═══════════════════════════════════════════════════════════════════════════════
EOF
