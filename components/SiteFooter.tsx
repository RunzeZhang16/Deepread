import Link from 'next/link';
import { SITE } from '@/lib/site';

/**
 * 全站页脚。
 *
 * 三条硬性要求，别删：
 *   1. ICP 备案号必须出现在每个页面底部，并链接到 https://beian.miit.gov.cn/
 *   2. 公安联网备案通过后，备案号同样要挂底部并链接到 beian.mps.gov.cn
 *   3. 主域名和 www 域名都要能访问、都要能看到备案号
 */
export default function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <nav className="site-footer-nav" aria-label="站点信息">
        <Link href="/privacy">隐私政策</Link>
        <span className="dot" aria-hidden="true">·</span>
        <Link href="/terms">用户协议</Link>
        <span className="dot" aria-hidden="true">·</span>
        <Link href="/report">投诉举报</Link>
        <span className="dot" aria-hidden="true">·</span>
        <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>
      </nav>

      <p className="site-footer-copy">
        © {year} {SITE.operator}
        <span className="dot" aria-hidden="true">·</span>
        {SITE.domain}
      </p>

      <p className="site-footer-filing">
        <a href={SITE.icpUrl} target="_blank" rel="noreferrer noopener">
          {SITE.icp}
        </a>
        {SITE.mps && (
          <>
            <span className="dot" aria-hidden="true">·</span>
            <a href={SITE.mpsUrl} target="_blank" rel="noreferrer noopener">
              {SITE.mps}
            </a>
          </>
        )}
      </p>
    </footer>
  );
}
