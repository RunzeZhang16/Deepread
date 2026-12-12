# 部署

公网只走 80（有证书后走 443）。应用容器不映射 3000。容器名是 `deepread`，周五的定时任务用 `docker exec deepread` 进容器跑脚本。脚本打在镜像里，改脚本要重新部署。

数据库在仓库的 `data/deepread.db`，挂进容器的 `/app/data`。服务器上把仓库放在 `/opt/deepread`，这样路径和现在的数据目录一致。

## 第一次切换

在服务器上：

```bash
cd /opt/deepread
git pull
cp .env.example .env          # 还没有 .env 时。填入密钥
# SITE_URL=https://xdeepread.com      域名解析和证书之后再改
# ADMIN_USER=admin                    后台口令，不填则 /recall 和 /wechat 返回 503
# ADMIN_PASS=$(openssl rand -base64 24)
# 授权码里如果有 $，写成 $$
sudo bash ops/deploy.sh
```

`deploy.sh` 会：内存不足时加 2G swap、拉代码、构建镜像，构建完成后再停掉以前 `docker run` 的旧容器，然后用 compose 启动应用和 nginx。

然后做两件手工的事：

1. 腾讯云安全组只留 **22、80、443**，关掉 **3000**。
2. 把 crontab 换成仓库里的脚本（**先删掉旧的那行 `/opt/deepread/deploy/run-daily.sh`，否则周五会跑两次**）：

```
0 19 * * 5 /opt/deepread/ops/run-weekly.sh >> /var/log/deepread.log 2>&1
```

如果 80 端口被宿主机 nginx 占着，部署脚本会停下来。执行 `sudo systemctl disable --now nginx` 后再跑一次。

## 以后每次发布

```bash
cd /opt/deepread
sudo bash ops/deploy.sh
```

## 证书（域名解析生效之后）

一条命令做完：

```bash
cd /opt/deepread
git pull
sudo bash ops/setup-https.sh
```

它会依次：检查解析是否指向本机 → 签主域名 + www 的双域名证书 → 放进 `ops/certs/` →
把 `.env` 里的 `SITE_URL` 从 IP 改成 `https://xdeepread.com` → 发布 → 跑 `check-domain.sh` 自检。

邮箱默认从 `.env` 的 `MAIL_TO` / `SMTP_USER` 猜，猜不到就传 `--email`：

```bash
sudo bash ops/setup-https.sh --email you@example.com
```

可以反复跑。证书还在有效期内会跳过签发，只做复制和发布。

**续期**：certbot 的 systemd 定时器会自动续期。脚本会装一个全局钩子
`/etc/letsencrypt/renewal-hooks/deploy/deepread.sh`，每次续完把新证书拷到
`ops/certs/` 并 `nginx -s reload`。重跑 `setup-https.sh` 会重新写这个钩子。

手工步骤（不想用脚本时）与上面等价：签证书 → `cp` 两个 pem 到 `ops/certs/` →
改 `SITE_URL` → `sudo bash ops/deploy.sh`。

## 备份

周五流水线最后一步会调用 `ops/backup.sh`，在容器里执行 `VACUUM INTO`，保留最近 8 份，文件在 `data/backups/`。

这份备份和数据库在同一块磁盘上。要再拷到别的机器，在 `.env` 里加：

```
BACKUP_RSYNC_DEST=user@另一台机器:/var/backups/deepread
```

手动备份：`bash ops/backup.sh`

## 常用命令

```bash
docker compose ps
docker compose logs -f app
sudo tail -50 /var/log/deepread.log
sudo bash /opt/deepread/ops/run-weekly.sh
docker exec deepread npm run stats
```

## 访问日志与留存

nginx 的访问日志写到宿主机 `ops/logs/`，不进 docker 的 stdout——
docker 的 json-file 只看大小不看天数，无法保证「留存 6 个月」。

```bash
ls -lh /opt/deepread/ops/logs/                 # access.log / error.log
sudo logrotate -d /etc/logrotate.d/deepread    # 只校验，不轮转
sudo logrotate -f /etc/logrotate.d/deepread    # 手动轮一次
```

规则由 `ops/deploy.sh` 自动安装到 `/etc/logrotate.d/deepread`：每天轮转，
保留 186 天，轮转后压缩（`access.log-20261212.gz` 这种命名）。
Debian/Ubuntu 自带 `cron.daily/logrotate`，不用另加 crontab。

应用容器的日志（`docker compose logs app`）只做排障用，上限 20m × 30 个，
按大小轮转。需要审计的请求日志以 nginx 那份为准。

## 自由追问开关

`.env` 里的 `ENABLE_LIVE_CHAT`：

| 值 | 行为 |
|---|---|
| 不填 / 其他值 | 只返回预生成好的问答题（`article.answers`），**不调模型**；未命中的问题返回 403 |
| `1` | 开启实时追问，每次调模型 |

默认关闭。个人备案主体下办不了生成式 AI 应用登记和算法备案，
所以这是默认状态；拿到企业主体并完成登记后再打开。
注意：关闭不等于模型没参与——摘要是提前用模型生成的，页面上仍带 AI 标识。

## 服务器连不上 GitHub 时

腾讯云到 GitHub 偶尔会 TLS 失败或超时。这时 `ops/deploy.sh` 会卡在 `git pull`。

两条出路：

**① 本地用 bundle 同步（不依赖服务器出网）**

```bash
# 本地
git bundle create /tmp/upd.bundle <服务器当前commit>..main
scp /tmp/upd.bundle ubuntu@服务器:/tmp/

# 服务器
cd /opt/deepread
sudo -u ubuntu git checkout -- .
sudo -u ubuntu git fetch /tmp/upd.bundle main:refs/remotes/bundle/main
sudo -u ubuntu git reset --hard bundle/main
```

**② 跳过拉取，直接构建**

```bash
sudo bash ops/deploy.sh --no-pull
```

前提是文件已经同步到位（scp 或 bundle）。
