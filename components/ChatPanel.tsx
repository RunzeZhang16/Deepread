'use client';

import { useEffect, useRef, useState } from 'react';
import type { Article } from '@/lib/store';
import { track } from '@/lib/track';
import AiLabel from '@/components/AiLabel';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
}


function newAid() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {}
  return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function aid(): string {
  if (typeof window === 'undefined') return '';
  let v = localStorage.getItem('dr_aid');
  if (!v) {
    v = newAid();
    localStorage.setItem('dr_aid', v);
  }
  return v;
}

export default function ChatPanel({
  article,
  initialQuestion,
  onClose,
  liveChat = false,
}: {
  article: Article;
  initialQuestion: string;
  onClose: () => void;
  /** 自由追问是否开放。关闭时只展示预生成的问答题。 */
  liveChat?: boolean;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [nextQuestion, setNextQuestion] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const started = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;

    const next: Msg[] = [...messages, { role: 'user', content: q }];
    setMessages(next);
    setInput('');
    setBusy(true);
    setError('');
    setNextQuestion(null);

    try {
      const res = await fetch(`/api/articles/${article.id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next, aid: aid() }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setMessages([...next, { role: 'assistant', content: data.answer }]);
        setRemaining(typeof data.remaining === 'number' ? data.remaining : null);
        setNextQuestion(data.next ?? null);
        if (typeof data.remaining === 'number' && data.remaining <= 0) {
          setBlocked(true);
          setError('感谢您的好奇心，但是这篇文章的对话额度已经用完啦，更多轮次的功能正在开发中，敬请期待');
        }
      } else if (data.code === 'limit') {
        setBlocked(true);
        setRemaining(0);
        setError(data.message ?? '今天的对话次数用完了');
      } else {
        setError(data.message ?? '对话失败');
      }
    } catch (e) {
      setError(e instanceof Error ? `网络错误：${e.message}` : '网络错误');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    track('chat_open', { id: article.id });
    if (initialQuestion) send(initialQuestion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 只滚动对话内部，不要带着整个页面跳
  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  return (
    <aside className="chat-inline" aria-label="和 DeepSeek 对话">
      <div className="chat-head">
        <span className="chat-title">和 DeepSeek 聊这篇</span>
        <button className="chat-close" onClick={onClose} title="收起">
          收起
        </button>
      </div>

      <div className="chat-article">{article.title}</div>

      <div className="chat-body" ref={bodyRef}>
        {messages.length === 0 && !busy && (
          <p className="chat-tip">点下面的问题开始，或者直接输入你想问的。</p>
        )}

        {messages.map((m, i) => (
          <div className={`bubble ${m.role}`} key={i}>
            {m.content}
            {m.role === 'assistant' && <AiLabel variant="chat" />}
          </div>
        ))}

        {busy && <div className="bubble assistant thinking">思考中…</div>}

        {liveChat && nextQuestion && !busy && !blocked && (
          <button
            className="next-q"
            onClick={() => {
              track('next_click', { id: article.id, q: nextQuestion });
              send(nextQuestion);
            }}
          >
            <span>接着问</span>
            {nextQuestion}
          </button>
        )}

        {error && <div className={`chat-error ${blocked ? 'blocked' : ''}`}>{error}</div>}
      </div>

      {liveChat ? (
        <form
          className="chat-input"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={blocked ? '今天的次数用完了，明天再来' : '继续追问…'}
            disabled={busy || blocked}
          />
          <button type="submit" disabled={busy || blocked || !input.trim()}>
            问
          </button>
        </form>
      ) : (
        <p className="chat-locked">
          自由追问暂未开放。点文章下面的问题，答案都准备好了。
        </p>
      )}

      <div className="chat-foot">
        回答只基于这篇文章，可能不完整。
        {liveChat && remaining !== null && !blocked && ` · 今天还可以问 ${remaining} 轮`}
        {liveChat && blocked && ' · 更多轮次开发中，敬请期待'}
        {!liveChat && ' · 摘要与问答均由 AI 生成，仅供参考'}
      </div>
    </aside>
  );
}
