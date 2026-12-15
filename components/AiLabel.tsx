/**
 * AI 生成内容的显式标识。
 *
 * 依据《人工智能生成合成内容标识办法》（2025 年 9 月 1 日施行）：
 * 服务提供者应当在生成合成内容附近或交互界面中，添加用户能够明显感知的文字标识。
 *
 * 同时带上 data-ai-* 属性，作为网页语境下的隐式标识；将来做导出、分享图、
 * 邮件正文时，同一组属性可以复用成文件元数据。
 */

type Variant = 'summary' | 'chat' | 'intro';

const TEXT: Record<Variant, string> = {
  summary: '本摘要由 AI 生成，仅供参考',
  chat: '以上回答由 AI 生成，仅供参考',
  intro: '本期主题与按语由 AI 生成，仅供参考',
};

export default function AiLabel({
  variant = 'summary',
  model = 'DeepSeek',
}: {
  variant?: Variant;
  model?: string;
}) {
  return (
    <span
      className={`ai-label ai-label-${variant}`}
      role="note"
      data-ai-generated="true"
      data-ai-provider={model}
      data-ai-service="Deepread"
    >
      <span className="ai-label-mark" aria-hidden="true">AI</span>
      <span className="ai-label-text">{TEXT[variant]}</span>
    </span>
  );
}
