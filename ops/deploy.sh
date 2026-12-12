#!/usr/bin/env bash
# 服务器上唯一的发布入口：拉代码、构建、换成 compose。
# 构建完成前不替换正在服务的旧容器。
set -euo pipefail

SKIP_PULL=0
for arg in "$@"; do
  case "$arg" in
    --no-pull) SKIP_PULL=1 ;;
  esac
done

cd "$(dirname "$0")/.."
ROOT="$(pwd)"

if ! docker compose version >/dev/null 2>&1; then
  echo "缺少 docker compose 插件。Debian/Ubuntu 上执行：" >&2
  echo "  sudo apt-get install -y docker-compose-v2" >&2
  echo "装不上就手动放二进制到 /usr/local/lib/docker/cli-plugins/docker-compose" >&2
  exit 1
fi

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "当前目录不是 git 仓库。把仓库放在 /opt/deepread 后再运行。" >&2
  exit 1
fi

if [[ ! -f .env ]]; then
  echo "缺少 .env。先执行：cp .env.example .env，再填入密钥和 SITE_URL。" >&2
  exit 1
fi

# 邮件里的链接全靠 SITE_URL。写错只会默默生效，所以这里先叫一声。
if ! grep -qE '^SITE_URL=' .env; then
  echo "警告: .env 里没有 SITE_URL，邮件链接会退到默认域名 https://xdeepread.com" >&2
elif grep -qE '^SITE_URL=https?://[0-9]' .env; then
  echo "警告: SITE_URL 还指向 IP，订阅确认信和退订链接会发错。改成 https://xdeepread.com" >&2
  echo "      证书就绪后直接跑：sudo bash ops/setup-https.sh（会自动改好）" >&2
fi

if [[ ! -f data/deepread.db && ! -f "${DATA_DIR:-}/deepread.db" ]]; then
  echo "提示: 当前目录没有 data/deepread.db。"
  echo "线上库如果在 /opt/deepread/data，请在这个目录运行，或 export DATA_DIR=/opt/deepread/data"
fi

ensure_swap() {
  [[ "$(uname -s)" == "Linux" ]] || return 0
  [[ -r /proc/meminfo ]] || return 0
  if swapon --show --noheadings 2>/dev/null | grep -q .; then
    return 0
  fi
  local mem_kb
  mem_kb="$(awk '/MemTotal/ {print $2}' /proc/meminfo)"
  if (( mem_kb > 3500000 )); then
    return 0
  fi
  if [[ "$(id -u)" -ne 0 ]]; then
    echo "内存约 $((mem_kb / 1024))MB，且没有 swap。构建可能被杀掉。请用 sudo bash ops/deploy.sh" >&2
    return 0
  fi
  echo "添加 2G swap：/swapfile"
  if [[ ! -f /swapfile ]]; then
    fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
    chmod 600 /swapfile
    mkswap /swapfile
  fi
  swapon /swapfile || true
  if [[ -f /etc/fstab ]] && ! grep -q '^/swapfile ' /etc/fstab; then
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
}

port_blocked() {
  local port="$1"
  if ! command -v ss >/dev/null 2>&1; then
    return 1
  fi
  ss -ltn | awk '{print $4}' | grep -Eq "(:${port})$" || return 1
  local names
  names="$(docker ps --filter "publish=${port}" --format '{{.Names}}' 2>/dev/null || true)"
  if [[ -z "$names" ]]; then
    return 0
  fi
  if grep -qv '^deepread-nginx$' <<<"$names"; then
    return 0
  fi
  return 1
}

if port_blocked 80 || port_blocked 443; then
  echo "80 或 443 被占用。如果是宿主机 nginx：sudo systemctl disable --now nginx" >&2
  exit 1
fi

ensure_swap

# sudo 运行时用仓库主人的身份拉代码，避免 root 触发 git 的目录所有权检查。
# --no-pull：服务器连不上 GitHub 时跳过拉取（文件需自行同步，见 ops/README.md）。
if [[ "$SKIP_PULL" == "1" ]]; then
  echo "跳过 git pull（--no-pull）"
elif [[ "$(id -u)" -eq 0 && -d .git ]]; then
  owner="$(stat -c '%U' .git 2>/dev/null || true)"
  if [[ -n "$owner" && "$owner" != "root" ]]; then
    sudo -u "$owner" git pull --ff-only
  else
    git pull --ff-only
  fi
else
  git pull --ff-only
fi

mkdir -p ops/certs ops/certbot data ops/logs

# 网络日志留存 6 个月：安装 logrotate 规则。
# 失败不阻断发布，但会明确告诉运维手工处理。
install_logrotate() {
  [[ "$(uname -s)" == "Linux" ]] || return 0
  if [[ "$(id -u)" -ne 0 ]]; then
    echo "提示: 需 root 才能安装 /etc/logrotate.d/deepread（网络日志留存 6 个月）" >&2
    return 0
  fi
  command -v logrotate >/dev/null 2>&1 || apt-get install -y logrotate >/dev/null 2>&1 || true
  if ! command -v logrotate >/dev/null 2>&1; then
    echo "警告: 没装上 logrotate，日志不会自动轮转和保留" >&2
    return 0
  fi
  sed "s|__ROOT__|${ROOT}|g" ops/logrotate.conf > /etc/logrotate.d/deepread
  chmod 644 /etc/logrotate.d/deepread
  # -d 是 dry run，只校验配置语法，不实际轮转
  if logrotate -d /etc/logrotate.d/deepread >/dev/null 2>&1; then
    echo "日志轮转已安装: /etc/logrotate.d/deepread（${ROOT}/ops/logs，保留 186 天）"
  else
    echo "警告: /etc/logrotate.d/deepread 校验失败，请手工检查" >&2
  fi
}

install_logrotate
if [[ -f ops/certs/fullchain.pem && -f ops/certs/privkey.pem ]]; then
  cp ops/nginx.https.conf ops/nginx.active.conf
  echo "检测到证书，启用 HTTPS"
else
  cp ops/nginx.conf ops/nginx.active.conf
  echo "未发现 ops/certs 下的证书，先用 HTTP（80 端口）"
fi

remove_foreign() {
  local name="$1"
  if ! docker inspect "$name" >/dev/null 2>&1; then
    return 0
  fi
  local project
  project="$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' "$name" 2>/dev/null || true)"
  if [[ "$project" != "deepread" ]]; then
    echo "替换手工启动的容器 ${name}（数据库卷保留）"
    # 删不掉不该拖垮整次发布（容器可能刚好被别人/别的会话停掉了）
    docker rm -f "$name" >/dev/null 2>&1 || true
  fi
}

echo "即将部署：$(git log --oneline -1 2>/dev/null || echo '（读不到 git 信息）')"

# 代码没同步到位时，build 会命中缓存、几秒就完成，然后你会以为发布成功了。
# 用新版本才有的文件做个标记，缺了就叫一声。
for marker in lib/site.ts components/SiteFooter.tsx middleware.ts ops/setup-https.sh; do
  if [[ ! -f "$marker" ]]; then
    echo "警告: 缺少 ${marker}——代码可能没同步到最新，这次构建大概率还是旧代码。" >&2
    echo "      先用 git log --oneline -1 确认 HEAD 是 7e2548a 或更新。" >&2
    break
  fi
done

docker compose build

# 构建完成后再停旧容器，避免 Next 编译的那几分钟站点不可用。
remove_foreign deepread
remove_foreign deepread-nginx
remove_foreign deepread-app

if ! docker compose up -d --no-build --remove-orphans; then
  docker compose logs --tail 80
  exit 1
fi
docker compose ps

# nginx 配置写错时容器会反复重启，站点悄无声息地挂掉。这里主动查一次。
sleep 4
if [[ "$(docker inspect -f '{{.State.Running}}' deepread-nginx 2>/dev/null || true)" != "true" ]]; then
  echo "nginx 没起来——大概率是 ops/nginx.active.conf 写错了。最近日志：" >&2
  docker compose logs --tail 60 nginx >&2
  exit 1
fi

cat <<EOF

站点应能通过 http://服务器IP 打开（不再使用 :3000）。
请到腾讯云安全组关掉 3000，只留 22、80、443。

crontab 改为：
0 19 * * 5 ${ROOT}/ops/run-weekly.sh >> /var/log/deepread.log 2>&1

确认 .env 里 SITE_URL 不带 :3000。备案和证书的步骤见 ops/README.md。
EOF
