#!/usr/bin/env bash
# 上线自检：DNS、证书、跳转、备案号悬挂。
#
# 用法：
#   bash ops/check-domain.sh              # 默认查 xdeepread.com
#   bash ops/check-domain.sh 你的域名
#
# 只读，不改任何东西。每项打印 PASS / FAIL，最后汇总。

set -u

DOMAIN="${1:-xdeepread.com}"
EXPECT_IP="${EXPECT_IP:-124.220.163.131}"
ICP="${ICP:-冀ICP备2026054896号-1}"

pass=0
fail=0

ok()   { printf '  \033[32mPASS\033[0m  %s\n' "$1"; pass=$((pass+1)); }
no()   { printf '  \033[31mFAIL\033[0m  %s\n' "$1"; fail=$((fail+1)); }
head_() { printf '\n%s\n' "$1"; }

head_ "1. DNS 解析"
A_ROOT=$(dig +short "$DOMAIN" A @223.5.5.5 2>/dev/null | head -1)
A_WWW=$(dig +short "www.$DOMAIN" A @223.5.5.5 2>/dev/null | head -1)

if [ "$A_ROOT" = "$EXPECT_IP" ]; then
  ok "$DOMAIN -> $A_ROOT"
else
  no "$DOMAIN -> '${A_ROOT:-空}'（期望 $EXPECT_IP）"
fi

if [ "$A_WWW" = "$EXPECT_IP" ]; then
  ok "www.$DOMAIN -> $A_WWW"
else
  no "www.$DOMAIN -> '${A_WWW:-空}'（期望 $EXPECT_IP；主域名和 www 都必须能访问）"
fi

head_ "2. HTTP 跳转 HTTPS"
# 80 端口应当 301/308 到 https
CODE80=$(curl -s -o /dev/null -m 15 -w '%{http_code}' "http://$DOMAIN/" 2>/dev/null)
if [ "$CODE80" = "301" ] || [ "$CODE80" = "308" ]; then
  ok "http://$DOMAIN/ -> $CODE80"
else
  no "http://$DOMAIN/ 返回 $CODE80（期望 301/308）"
fi

head_ "3. HTTPS 可用性与证书"
CODE_HTTPS=$(curl -s -o /dev/null -m 20 -w '%{http_code}' "https://$DOMAIN/" 2>/dev/null)
if [ "$CODE_HTTPS" = "200" ]; then
  ok "https://$DOMAIN/ -> 200"
else
  no "https://$DOMAIN/ 返回 $CODE_HTTPS"
fi

if command -v openssl >/dev/null 2>&1; then
  EXP=$(echo | openssl s_client -servername "$DOMAIN" -connect "$DOMAIN:443" 2>/dev/null \
        | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
  if [ -n "${EXP:-}" ]; then
    if openssl s_client -servername "$DOMAIN" -connect "$DOMAIN:443" </dev/null 2>/dev/null \
       | openssl x509 -noout -checkend 604800 >/dev/null 2>&1; then
      ok "证书 7 天内不过期（到期：$EXP）"
    else
      no "证书将在 7 天内过期或校验失败（到期：$EXP）"
    fi
  else
    no "取不到证书信息"
  fi
fi

head_ "4. 备案号悬挂（每个页面底部都要有，并链接工信部）"
for p in "/" "/archive" "/privacy" "/terms" "/report"; do
  BODY=$(curl -s -m 20 "https://$DOMAIN$p" 2>/dev/null)
  if printf '%s' "$BODY" | grep -q "$ICP" && printf '%s' "$BODY" | grep -q "beian.miit.gov.cn"; then
    ok "$p 有备案号且链接正确"
  else
    no "$p 缺少备案号或工信部链接"
  fi
done

head_ "5. AI 生成内容标识"
# 首页是客户端拉数据的，SSR 里看不到摘要；改查往期里最新一期（服务端渲染）
ED_LINK=$(curl -s -m 20 "https://$DOMAIN/archive" 2>/dev/null \
          | grep -oE '/archive/[0-9]{4}-[0-9]{2}-[0-9]{2}' | head -1)
if [ -n "${ED_LINK:-}" ]; then
  ED_BODY=$(curl -s -m 20 "https://$DOMAIN$ED_LINK" 2>/dev/null)
  if printf '%s' "$ED_BODY" | grep -q 'data-ai-generated'; then
    ok "$ED_LINK 摘要带 AI 标识"
  else
    no "$ED_LINK 摘要未发现 AI 标识"
  fi
else
  no "还没有出刊，无法验证摘要标识"
fi

head_ "6. 公安备案号（审核通过后才需要）"
MPS=$(curl -s -m 20 "https://$DOMAIN/" 2>/dev/null \
      | grep -oE '[^>]*公网安备[^<]*' | head -1)
if [ -n "${MPS:-}" ]; then
  ok "已悬挂：$MPS"
else
  no "尚未悬挂——公安联网备案通过后填 lib/site.ts 的 SITE.mps"
fi

head_ "7. 后台与索引（/recall /wechat 不能匿名访问）"
for p in "/recall" "/wechat" "/api/candidates"; do
  C=$(curl -s -o /dev/null -m 20 -w '%{http_code}' "https://$DOMAIN$p" 2>/dev/null)
  case "$C" in
    401|403) ok "$p -> $C（已拦住）" ;;
    503)    no "$p -> 503（服务器没配 ADMIN_USER / ADMIN_PASS）" ;;
    200)    no "$p -> 200，任何人可访问！" ;;
    *)      no "$p -> $C" ;;
  esac
done

ROBOTS=$(curl -s -m 20 "https://$DOMAIN/robots.txt" 2>/dev/null)
if printf '%s' "$ROBOTS" | grep -q 'Disallow: /recall'; then
  ok "robots.txt 已屏蔽后台"
else
  no "robots.txt 缺失或未屏蔽 /recall"
fi
if curl -s -m 20 -o /dev/null -w '%{http_code}' "https://$DOMAIN/sitemap.xml" 2>/dev/null | grep -q '^200$'; then
  ok "sitemap.xml 可访问"
else
  no "sitemap.xml 不可访问"
fi
printf '\n结果：%d 项通过，%d 项失败\n' "$pass" "$fail"
[ "$fail" -eq 0 ]
