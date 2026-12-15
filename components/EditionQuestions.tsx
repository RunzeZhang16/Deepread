'use client';

import { useState } from 'react';
import ChatPanel from '@/components/ChatPanel';
import type { Article } from '@/lib/store';
import { track } from '@/lib/track';

/** 期数页上的问题入口：展示方式与首页一致，点开后读预生成答案或继续追问 */
export default function EditionQuestions({
  article,
  liveChat = false,
}: {
  article: Article;
  liveChat?: boolean;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [chat, setChat] = useState<string | null>(null);

  if (!article.questions?.length) return null;

  return (
    <>
      <div className="pick-qs">
        {article.questions.slice(0, 2).map((q, qi) => (
          <button
            key={q}
            type="button"
            data-n={String(qi + 1).padStart(2, '0')}
            onClick={() => {
              track('question_click', { id: article.id, q });
              setPending(q);
            }}
          >
            <span>{q}</span>
          </button>
        ))}
      </div>

      {pending && (
        <div className="ask-confirm">
          <span>要不要让 DeepSeek 帮你想想这个问题？</span>
          <div className="ask-actions">
            <button
              className="yes"
              type="button"
              onClick={() => {
                setChat(pending);
                setPending(null);
              }}
            >
              好，问一下
            </button>
            <button className="no" type="button" onClick={() => setPending(null)}>
              不用，我去读原文
            </button>
          </div>
        </div>
      )}

      {chat && (
        <ChatPanel
          key={chat}
          article={article}
          initialQuestion={chat}
          onClose={() => setChat(null)}
          liveChat={liveChat}
        />
      )}
    </>
  );
}
