#!/usr/bin/env bash
# Run only from the approved production workflow. Never enable shell tracing.
set -euo pipefail
umask 077

fail() { printf '%s\n' "$1" >&2; exit 1; }
for name in ENHANCE_SSH_HOST ENHANCE_SSH_PORT ENHANCE_SSH_USER ENHANCE_SSH_PRIVATE_KEY ENHANCE_SSH_KNOWN_HOSTS ENHANCE_DEPLOY_PATH; do
  [[ -n "${!name:-}" ]] || fail "Missing required deployment secret: $name"
done

# Restrict values used in SSH config and remote shell commands. Paths containing
# spaces or shell metacharacters are deliberately unsupported.
[[ "$ENHANCE_SSH_HOST" =~ ^[a-zA-Z0-9][a-zA-Z0-9.:-]*$ ]] || fail 'Invalid SSH host.'
[[ "$ENHANCE_SSH_USER" =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ && "$ENHANCE_SSH_USER" != root ]] || fail 'Use a restricted website SSH user.'
[[ "$ENHANCE_SSH_PORT" =~ ^[0-9]{1,5}$ ]] || fail 'Invalid SSH port.'
(( 10#$ENHANCE_SSH_PORT >= 1 && 10#$ENHANCE_SSH_PORT <= 65535 )) || fail 'Invalid SSH port.'
[[ "$ENHANCE_DEPLOY_PATH" =~ ^/[a-zA-Z0-9_./-]+$ ]] || fail 'Use a verified absolute deployment path without spaces.'
case "$ENHANCE_DEPLOY_PATH" in
  /|/home|/root|/var|/srv|/tmp|/etc|/usr|/opt|*/|*//*|*/./*|*/../*|*/.|*/..) fail 'Unsafe deployment path.' ;;
esac

[[ -s dist/index.html && -s dist/images/aaradhya-logo.png ]] || fail 'Production build is missing.'
local_links=$(find dist -type l -print -quit)
[[ -z "$local_links" ]] || fail 'Build must not contain symbolic links.'
private_files=$(find dist -name '.env*' -o -name '.git' -o -name 'node_modules')
[[ -z "$private_files" ]] || fail 'Unexpected private files in build.'
command -v rsync >/dev/null || fail 'rsync is required locally.'

ssh_dir=$(mktemp -d /tmp/aaradhya-deploy.XXXXXXXX)
trap 'rm -rf -- "$ssh_dir"' EXIT
printf '%s\n' "$ENHANCE_SSH_PRIVATE_KEY" > "$ssh_dir/key"
printf '%s\n' "$ENHANCE_SSH_KNOWN_HOSTS" > "$ssh_dir/known_hosts"
cat > "$ssh_dir/config" <<CONFIG
Host enhance-production
  HostName $ENHANCE_SSH_HOST
  Port $ENHANCE_SSH_PORT
  User $ENHANCE_SSH_USER
  IdentityFile $ssh_dir/key
  UserKnownHostsFile $ssh_dir/known_hosts
  GlobalKnownHostsFile /dev/null
  StrictHostKeyChecking yes
  BatchMode yes
  IdentitiesOnly yes
  PasswordAuthentication no
  KbdInteractiveAuthentication no
  ConnectTimeout 20
  ServerAliveInterval 15
  ServerAliveCountMax 3
  LogLevel ERROR
CONFIG
chmod 600 "$ssh_dir/"*

# No remote writes occur before these checks pass. The provider/admin creates
# the marker only after matching this physical directory to the domain's root.
if ! ssh -F "$ssh_dir/config" enhance-production "bash -s -- '$ENHANCE_DEPLOY_PATH'" > "$ssh_dir/preflight.log" 2>&1 <<'REMOTE'
set -euo pipefail
target=$1
command -v rsync >/dev/null || exit 1
[[ -d "$target" && -w "$target" && -x "$target" ]] || exit 1
canonical_target=$(realpath -- "$target") || exit 1
canonical_home=$(realpath -- "$HOME") || exit 1
[[ "$canonical_target" == "$target" && "$target" != "$canonical_home" ]] || exit 1
remote_links=$(find "$target" -type l -print -quit) || exit 1
[[ -z "$remote_links" ]] || exit 1
[[ -f "$target/.aaradhya-deploy-target" ]] || exit 1
marker=$(cat "$target/.aaradhya-deploy-target") || exit 1
[[ "$marker" == 'shravya.com' ]] || exit 1
[[ ! -e "$target/index.html" || -f "$target/index.html" ]] || exit 1
REMOTE
then
  fail 'Remote verification failed. Check SSH access, host key, rsync, canonical path, permissions, symlinks, and domain marker with your provider.'
fi

# Preserve host-managed .htaccess/proxy rules and all old remote files. Upload
# assets first; publish index.html only after all other files transfer successfully.
# No --delete, --inplace, or --copy-links. Do not print secret connection details.
rsync_options=(-rt --checksum --delay-updates --chmod=D755,F644 --protect-args -e "ssh -F $ssh_dir/config")
if ! rsync "${rsync_options[@]}" --exclude=/index.html --exclude=/.htaccess \
  dist/ "enhance-production:$ENHANCE_DEPLOY_PATH/" > "$ssh_dir/upload.log" 2>&1; then
  fail 'Static asset upload failed; index.html was not published. Check server access and available space.'
fi
if ! rsync "${rsync_options[@]}" dist/index.html \
  "enhance-production:$ENHANCE_DEPLOY_PATH/" > "$ssh_dir/index.log" 2>&1; then
  fail 'Publishing index.html failed. Check server access and available space.'
fi
printf '%s\n' 'Production build uploaded. Complete the production browser and enquiry checks.'
