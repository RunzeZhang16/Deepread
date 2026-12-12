import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: `用户协议 · ${SITE.name}`,
  description: `使用 ${SITE.name} 的规则。`,
};

export default function TermsPage() {
  return (
    <div className="wrap doc-page">
      <article className="doc">
        <p className="doc-kicker">用户协议</p>
        <h1>使用本站的几条约定</h1>
        <p className="doc-meta">
          版本日期 {SITE.updated}
          <span className="dot" aria-hidden="true">·</span>
          适用站点 {SITE.domain}
        </p>

        <p>
          你访问或使用 {SITE.name}，就表示你读过并同意这份协议。
          如果你不同意，请不要继续使用本站。
        </p>

        <h2>一、我们提供什么</h2>
        <p>
          本站每周挑选若干篇中文长文，为每篇生成一段摘要和两个问题，并允许你就这篇文章
          与 AI 对话。所有内容免费阅读，不需要注册。邮件订阅是可选的附加服务。
        </p>
        <p>
          本站是一个<strong>阅读索引和导读</strong>，不是原文的转载方。每篇文章都指向原始来源，
          请你到原文处阅读全文。
        </p>

        <h2>二、关于 AI 生成的内容</h2>
        <p>
          摘要和对话回答由人工智能生成，页面上带有「AI 生成」标识。
          你理解并同意：
        </p>
        <ul>
          <li>AI 可能出错、遗漏或过度概括，摘要不保证完全准确地反映原文；</li>
          <li>回答仅代表模型的输出，不代表原文作者的观点，也不代表我们的立场；</li>
          <li>
            本站内容不构成医疗、法律、投资、税务等专业建议。涉及重大决定，
            请咨询有资质的专业人士或查阅权威来源；
          </li>
          <li>请不要把 AI 的回答当作事实性引用的来源。</li>
        </ul>

        <h2>三、你需要遵守的</h2>
        <p>使用本站时，你不得：</p>
        <ul>
          <li>用自动化程序批量抓取、镜像或转载本站内容；</li>
          <li>对本站发起攻击、探测漏洞、绕过访问限制或额度限制；</li>
          <li>利用 AI 对话功能生成、传播违法违规信息，或诱导模型输出这类内容；</li>
          <li>输入他人的隐私信息、商业秘密或你不享有权利的内容；</li>
          <li>以任何方式干扰其他用户正常使用本站。</li>
        </ul>
        <p>
          出现上述情形，我们可以限制你使用对话功能，或屏蔽相应访问来源。
        </p>

        <h2>四、内容与知识产权</h2>
        <p>
          本站的选题编排、摘要文本、问题设计、页面设计与代码归我们或相应权利人所有。
          本站基于 <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noreferrer noopener">AGPL-3.0</a> 许可开放源代码，
          「Deepread」名称与标识不在此授权范围内。
        </p>
        <p>
          被索引文章的著作权归原作者或原发布方所有。我们仅使用标题、原文链接，
          以及不超过必要限度的转述性摘要。如果你是权利人，认为本站的使用超出了合理范围，
          请通过<Link href="/report">投诉举报</Link>联系我们，我们会及时处理。
        </p>

        <h2>五、第三方链接</h2>
        <p>
          本站大量链接到外部网站。我们不控制这些网站的内容、隐私做法和可用性，
          也不对其内容负责。你访问外部链接的风险由你自己承担。
        </p>

        <h2>六、服务的变更与中断</h2>
        <p>
          本站由个人维护，可能因为维护、升级、服务器故障、不可抗力或监管要求而暂停或终止，
          我们尽量提前告知但不作保证。我们保留随时调整内容形式、功能和收费模式的权利；
          如引入收费，会提前公示并单独征得你的同意。
        </p>

        <h2>七、责任范围</h2>
        <p>
          本站按「现状」提供。在法律允许的范围内，对于因使用或无法使用本站而产生的
          间接损失、利润损失、数据损失，我们不承担责任。法律不能排除的责任，不因本条而免除。
        </p>

        <h2>八、适用法律与争议解决</h2>
        <p>
          本协议适用中华人民共和国法律。发生争议时，双方应先友好协商；
          协商不成的，任何一方可向本站运营者所在地有管辖权的人民法院提起诉讼。
        </p>

        <h2>九、协议的更新</h2>
        <p>
          我们修改本协议时，会更新页面顶部的版本日期。修改后你继续使用本站，
          即视为接受修改后的协议。
        </p>

        <h2>十、联系我们</h2>
        <p>
          <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>
        </p>
        <p className="doc-filing">
          备案主体：{SITE.operator}
          <span className="dot" aria-hidden="true">·</span>
          <a href={SITE.icpUrl} target="_blank" rel="noreferrer noopener">
            {SITE.icp}
          </a>
        </p>
      </article>
    </div>
  );
}
