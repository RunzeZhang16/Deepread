import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: `投诉举报 · ${SITE.name}`,
  description: `向 ${SITE.name} 举报违法不良信息、侵权内容或 AI 输出错误。`,
};

export default function ReportPage() {
  return (
    <div className="wrap doc-page">
      <article className="doc">
        <p className="doc-kicker">投诉举报</p>
        <h1>发现问题，请告诉我们</h1>
        <p className="doc-meta">
          受理范围：违法不良信息 · 侵权内容 · AI 输出错误
        </p>

        <p>
          本站的摘要和回答由 AI 生成，难免出错；我们引用的文章也可能存在权利瑕疵。
          下面这些情况，欢迎直接来信，我们逐条处理。
        </p>

        <h2>一、我们受理哪些举报</h2>
        <ul>
          <li>
            <strong>违法和不良信息</strong>：涉及危害国家安全、暴力、色情、赌博、诈骗、
            侵害未成年人权益等内容；
          </li>
          <li>
            <strong>著作权侵权</strong>：摘要超出了转述的必要范围，或引用方式侵犯了你的权利；
          </li>
          <li>
            <strong>名誉权、隐私权侵权</strong>：内容涉及不实陈述或泄露个人信息；
          </li>
          <li>
            <strong>AI 输出错误</strong>：摘要与原文明显不符、回答包含事实性错误或有害内容。
          </li>
        </ul>

        <h2>二、怎么提交</h2>
        <p>
          发邮件到 <a href={`mailto:${SITE.contact}?subject=举报`}>{SITE.contact}</a>
          ，邮件标题请以「举报」开头，并尽量包含：
        </p>
        <ul>
          <li>涉及的页面链接（或文章标题）；</li>
          <li>具体问题说明，以及你认为违反了哪条规定；</li>
          <li>如果你是权利人，请附上权属证明（例如首发链接、后台截图、授权文件）；</li>
          <li>你的联系方式，便于我们反馈处理结果。</li>
        </ul>
        <p>
          材料不齐的，我们会回信说明还需要什么。<strong>请不要在邮件里附身份证、银行卡等
          敏感信息的完整影像</strong>，需要核验身份时我们会另行说明最小必要的方式。
        </p>

        <h2>三、我们怎么处理</h2>
        <ul>
          <li>收到举报后 <strong>3 个工作日内</strong>确认受理并回复；</li>
          <li>著作权与名誉权投诉，一般在 <strong>7 个工作日内</strong>完成核实，
            成立的先行下架或修改；</li>
          <li>其他举报在 <strong>15 个工作日内</strong>处理完毕并告知结果；</li>
          <li>涉及人身安全、未成年人或正在发生的侵害，我们优先处理。</li>
        </ul>
        <p>
          如果举报不成立，我们会说明理由。对处理结果有异议，可以回信要求复核。
        </p>

        <h2>四、其他渠道</h2>
        <p>
          如果问题涉及网络违法和不良信息，你也可以直接向
          <a href="https://www.12377.cn/" target="_blank" rel="noreferrer noopener">
            中央网信办违法和不良信息举报中心
          </a>
          举报；涉及个人信息权益的，可以向网信、市场监管部门投诉。
        </p>

        <h2>五、相关文档</h2>
        <p>
          处理规则见<Link href="/terms">用户协议</Link>，
          信息处理方式见<Link href="/privacy">隐私政策</Link>。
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
