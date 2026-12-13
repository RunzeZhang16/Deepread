import { NextResponse, type NextRequest } from 'next/server';

/**
 * 后台访问控制。
 *
 * 背景：/recall 和 /wechat 原来直接暴露在公网，任何人都能翻召回池、
 * 改候选池、生成公众号稿。对应的写接口同样没保护。
 *
 * 方案：HTTP Basic 认证，口令从环境变量读，没配置就一律拒绝（fail closed）。
 * 浏览器访问会自动弹登录框，curl 用 -u 即可。
 *
 * 需要的环境变量（.env）：
 *   ADMIN_USER=你的用户名
 *   ADMIN_PASS=你的口令（建议 20 位以上随机串，只用 ASCII）
 */

/** 后台页面 */
const ADMIN_PAGES = [/^\/recall(\/|$)/, /^\/wechat(\/|$)/];

/** 后台接口 */
const ADMIN_APIS = [
  /^\/api\/candidates(\/|$)/,
  /^\/api\/feeds(\/|$)/,
  /^\/api\/wechat$/,
];

/**
 * 文章接口里对公众开放的只有这几种形态：
 *   GET  /api/articles              首页列表
 *   GET  /api/articles/:id          单篇
 *   POST /api/articles/:id/chat     对话
 * 其余（新增文章、改、删、生成摘要）都要口令。
 */
function isPublicArticleRoute(pathname: string, method: string): boolean {
  if (pathname === '/api/articles') return method === 'GET';
  if (/^\/api\/articles\/[^/]+$/.test(pathname)) return method === 'GET';
  if (/^\/api\/articles\/[^/]+\/chat$/.test(pathname)) return method === 'POST';
  return false;
}

/** 定长比较，避免按字符逐位泄露时序信息 */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method;

  const needsAuth =
    ADMIN_PAGES.some((re) => re.test(pathname)) ||
    ADMIN_APIS.some((re) => re.test(pathname)) ||
    (pathname.startsWith('/api/articles') && !isPublicArticleRoute(pathname, method));

  if (!needsAuth) return NextResponse.next();

  const user = process.env.ADMIN_USER ?? '';
  const pass = process.env.ADMIN_PASS ?? '';

  // 没配口令就关闭，而不是放行
  if (user === '' || pass === '') {
    return new NextResponse(
      '后台未启用：服务器缺少 ADMIN_USER / ADMIN_PASS 环境变量。',
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const header = req.headers.get('authorization') ?? '';
  if (header.startsWith('Basic ')) {
    let decoded = '';
    try {
      decoded = atob(header.slice(6));
    } catch {
      decoded = '';
    }
    const idx = decoded.indexOf(':');
    if (idx > 0) {
      const ok = safeEqual(decoded.slice(0, idx), user) && safeEqual(decoded.slice(idx + 1), pass);
      if (ok) {
        const res = NextResponse.next();
        res.headers.set('Cache-Control', 'no-store');
        return res;
      }
    }
  }

  // 只有顶层文档导航才回 401——浏览器会据此弹登录框。
  // 预取、RSC 请求、接口调用一律回 403，不带 WWW-Authenticate，
  // 否则访客随便打开一页都可能被弹登录窗（Next 会预取 /recall）。
  const accept = req.headers.get('accept') ?? '';
  const isDocumentNav =
    accept.includes('text/html') &&
    !req.headers.get('next-router-prefetch') &&
    !req.headers.get('rsc');

  if (isDocumentNav) {
    return new NextResponse('需要登录', {
      status: 401,
      headers: {
        'WWW-Authenticate': 'Basic realm="Deepread", charset="UTF-8"',
        'Cache-Control': 'no-store',
      },
    });
  }

  return new NextResponse('需要登录', {
    status: 403,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export const config = {
  matcher: [
    '/recall',
    '/recall/:path*',
    '/wechat',
    '/wechat/:path*',
    '/api/candidates',
    '/api/candidates/:path*',
    '/api/feeds',
    '/api/feeds/:path*',
    '/api/wechat',
    '/api/articles',
    '/api/articles/:path*',
  ],
};
