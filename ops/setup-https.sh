#!/usr/bin/env bash
# 一条命令做完「域名解析之后」剩下的全部事情：
#   1. 检查解析是否已经指向这台机器
#   2. 签 Let's Encrypt 证书（主域名 + www 一起签）
#   3. 把证书放进 ops/certs/，并装上自动续期的部署钩子
#   4. 把 .env 里的 SITE_URL 从 IP 改成正式域名
#   5. 发布，然后跑一遍上线自检
#
# 用法：
#   git pull
#   sudo bash ops/setup-https.sh
#   sudo bash ops/setup-https.sh --email me@example.com     # 不传就从 .env 的 MAIL_TO / SMTP_USER 猜
#   sudo bash ops/setup-https.sh --force                    # 解析还没生效也强行签（通常必失败）
#
# 可以反复跑：证书还在有效期内就跳过签发，只做复制、发布和自检。

set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"

DOMAIN="xdeepread.com"
WWW="www.$DOMAIN"
EXPECT_IP="${EXPECT_IP:-124.220.163.131}"
EMAIL=""
FORCE=0

usage() {
  sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --email)
      [[ $# -ge 2 ]] || { echo "--email 后面要跟一个邮箱" >&2; exit 2; }
      EMAIL="$2"; shift 2 ;;
    --email=*) EMAIL="${1#*=}"; shift ;;
    --force)   FORCE=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "未知参数：$1（用 --help 看用法）" >&2; exit 2 ;;
  esac
done

info()  { printf '\033[36m==>\033[0m %s\n' "$1"; }
warn()  { printf '\033[33m[!]\033[0m %s\n' "$1" >&2; }
die()   { printf '\033[31m[x]\033[0m %s\n' "$1" >&2; exit 1; }

# ---------- 前置条件 ----------

[[ "$(uname -s)" == "Linux" ]] || die "这个脚本要在服务器上跑（当前系统：$(uname -s)）"
[[ "$(id -u)" -eq 0 ]] || die "需要 root：sudo bash ops/setup-https.sh"
[[ -f .env ]] || die "缺少 .env。先 cp .env.example .env 并填好密钥。"
command -v curl >/dev/null 2>&1 || die "缺少 curl"

if [[ -z "$EMAIL" ]]; then
  EMAIL="$(grep -E '^(MAIL_TO|SMTP_USER)=' .env 2>/dev/null | head -1 | cut -d= -f2- || true)"
  EMAIL="${EMAIL//[$'\r\n' ]/}"
fi
[[ -n "$EMAIL" && "$EMAIL" == *@* ]] || die "没拿到邮箱。用 --email you@example.com 指定。"

# ---------- 1. 解析检查 ----------

resolve_a() {
  local host="$1"
  if command -v dig >/dev/null 2>&1; then
    dig +short "$host" A @223.5.5.5 2>/dev/null | head -1
  elif command -v getent >/dev/null 2>&1; then
    getent ahostsv4 "$host" 2>/dev/null | awk '{print $1; exit}'
  fi
}

public_ip() {
  local ip
  for u in https://api.ipify.org https://ifconfig.me/ip https://ipinfo.io/ip; do
    ip="$(curl -fsS -m 6 "$u" 2>/dev/null | tr -d '[:space:]' || true)"
    if [[ "$ip" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]; then echo "$ip"; return 0; fi
  done
  return 1
}

info "检查 DNS"
A_ROOT="$(resolve_a "$DOMAIN" || true)"
A_WWW="$(resolve_a "$WWW" || true)"
SELF_IP="$(public_ip || echo "$EXPECT_IP")"

printf '    %-16s -> %s\n' "$DOMAIN" "${A_ROOT:-（空）}"
printf '    %-16s -> %s\n' "$WWW" "${A_WWW:-（空）}"
printf '    %-16s    %s\n' "本机公网 IP" "$SELF_IP"

if [[ "$A_ROOT" != "$SELF_IP" || "$A_WWW" != "$SELF_IP" ]]; then
  if [[ "$FORCE" -eq 1 ]]; then
    warn "解析和本机 IP 对不上，但 --force 要求继续。证书签发大概率会失败。"
  else
    die "解析还没指到这台机器。等 DNS 生效（或加 --force 强行继续）。"
  fi
fi

# ---------- 2. 站点得先能在 80 端口应答（ACME 校验靠它） ----------

if [[ "$(curl -s -o /dev/null -m 5 -w '%{http_code}' http://127.0.0.1/ 2>/dev/null || echo 000)" == "000" ]]; then
  info "80 端口没有服务在应答，先跑一次发布（HTTP 模式）"
  bash ops/deploy.sh --no-pull
  sleep 3
fi

CODE80="$(curl -s -o /dev/null -m 8 -w '%{http_code}' "http://$DOMAIN/" 2>/dev/null || echo 000)"
[[ "$CODE80" != "000" ]] || die "http://$DOMAIN 打不开，ACME 校验过不了。先修好站点再重试。"
info "http://$DOMAIN 返回 $CODE80"

# ---------- 3. 签证书 ----------

command -v certbot >/dev/null 2>&1 || {
  info "安装 certbot"
  apt-get update -qq && apt-get install -y -qq certbot
}

# 续期后自动同步证书并重载 nginx，否则 90 天后站点会挂。
# 用全局 renewal-hooks/deploy 而不是 --deploy-hook：不管证书是这次签的还是以前
# 手工签的，续期后都会执行，也不会被 certbot 重写 renewal 配置时弄丢。
HOOK_DIR=/etc/letsencrypt/renewal-hooks/deploy
mkdir -p "$HOOK_DIR"
cat > "$HOOK_DIR/deepread.sh" <<HOOK
#!/usr/bin/env bash
set -e
cp /etc/letsencrypt/live/$DOMAIN/fullchain.pem $ROOT/ops/certs/fullchain.pem
cp /etc/letsencrypt/live/$DOMAIN/privkey.pem $ROOT/ops/certs/privkey.pem
chmod 600 $ROOT/ops/certs/privkey.pem
docker exec deepread-nginx nginx -s reload || true
HOOK
chmod +x "$HOOK_DIR/deepread.sh"
info "续期钩子已装好：$HOOK_DIR/deepread.sh"

info "申请证书（$DOMAIN + $WWW）"
certbot certonly --webroot -w "$ROOT/ops/certbot" \
  -d "$DOMAIN" -d "$WWW" \
  --email "$EMAIL" --agree-tos --no-eff-email \
  --non-interactive --keep-until-expiring

# ---------- 4. 装证书 ----------

mkdir -p ops/certs
LIVE="/etc/letsencrypt/live/$DOMAIN"
[[ -f "$LIVE/fullchain.pem" && -f "$LIVE/privkey.pem" ]] || die "证书文件不存在：$LIVE"
cp "$LIVE/fullchain.pem" ops/certs/fullchain.pem
cp "$LIVE/privkey.pem" ops/certs/privkey.pem
chmod 600 ops/certs/privkey.pem
info "证书已放入 ops/certs/"

# ---------- 5. 改 SITE_URL ----------

if grep -qE '^SITE_URL=' .env; then
  OLD="$(grep -E '^SITE_URL=' .env | head -1 | cut -d= -f2-)"
  sed -i "s|^SITE_URL=.*|SITE_URL=https://$DOMAIN|" .env
  info "SITE_URL: $OLD -> https://$DOMAIN"
else
  printf '\nSITE_URL=https://%s\n' "$DOMAIN" >> .env
  info "SITE_URL 已写入 .env"
fi

# ---------- 6. 发布 ----------

info "重新发布（会自动切到 HTTPS 配置）"
bash ops/deploy.sh --no-pull

# ---------- 7. 自检 ----------

echo
info "上线自检"
CHECK_FAILED=0
bash ops/check-domain.sh "$DOMAIN" || CHECK_FAILED=1

echo
if [[ "$CHECK_FAILED" -eq 0 ]]; then
  printf '\033[32m全部通过。\033[0m 证书续期由 certbot 的 systemd 定时器自动处理，\n'
  printf '续期后会通过 /etc/letsencrypt/renewal-hooks/deploy/deepread.sh 同步证书并重载 nginx。\n'
  exit 0
fi

warn "有检查项没通过，逐条看上面标红的部分。"
printf '  第 1–4 项（DNS、HTTPS 跳转、证书、备案号悬挂）必须全绿。\n'
printf '  第 5–7 项依赖出刊内容、公安备案号和后台口令，没齐的时候红是正常的。\n'
exit 1
