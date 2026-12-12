/**
 * 站点合规信息的唯一来源。
 *
 * 这里的文案都要和工信部备案系统、公安备案系统里登记的**逐字一致**，
 * 改的时候只改这个文件，不要在页面里另写一份。
 */

export interface SiteConfig {
  name: string;
  domain: string;
  url: string;

  /** 工信部 ICP 备案号。 */
  icp: string;
  icpUrl: string;

  /**
   * 公安联网备案号。审核通过后填这里，例如：
   *   mps: '冀公网安备 13010002000000号'
   * 保持 null 时页脚不渲染这一项。
   */
  mps: string | null;
  mpsUrl: string;

  /** 备案主体全称。个人备案就填身份证上的姓名，公司就填营业执照上的名称。 */
  operator: string;

  /** 投诉举报、内容纠错、个人信息权利请求，全部走这个邮箱。 */
  contact: string;

  /** 隐私政策和用户协议的版本日期。改条款时一起改。 */
  updated: string;
}

export const SITE: SiteConfig = {
  name: 'Deepread',
  domain: 'xdeepread.com',
  url: 'https://xdeepread.com',

  // 河北管局按「非广东」口径，要求挂服务备案号，所以带 -1 后缀。
  icp: '冀ICP备2026054896号-1',
  icpUrl: 'https://beian.miit.gov.cn/',

  mps: null,
  mpsUrl: 'https://beian.mps.gov.cn/',

  operator: 'Deepread',

  contact: 'hi@xdeepread.com',

  updated: '2025-12-12',
};
