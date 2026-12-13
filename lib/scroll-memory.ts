'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * 记住每页的滚动位置，离开后再回来时自动回到原处。
 *
 * 为什么需要：文章链接都是 target="_blank"，但在手机上（或 App 内置浏览器里）
 * 切走再切回来，后台页面经常被系统回收后重新加载，于是回到顶部；
 * 站内路由来回时，Next 也会把页面滚到顶部。
 *
 * 做法：滚动时把 { y, 时间 } 记进模块内存 + sessionStorage
 * （sessionStorage 只在本标签页有效，新开标签不会误恢复），
 * 内容渲染完后再滚回去。超过 TTL 的位置不恢复，避免隔天打开还停在半路。
 */

const KEY = 'deepread:scroll';
const TTL = 30 * 60 * 1000;

type Spot = { y: number; t: number };

const memory: Record<string, Spot> = {};

function readStore(): Record<string, Spot> {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

function writeStore(map: Record<string, Spot>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(map));
  } catch {
    /* 隐私模式可能写不了，忽略 */
  }
}

/** @param ready 内容是否已渲染完（数据到位后再恢复，否则页面高度不够会滚不到位） */
export function useScrollMemory(ready: boolean) {
  const pathname = usePathname();

  // 记录滚动位置
  useEffect(() => {
    let ticking = false;
    const save = () => {
      ticking = false;
      const y = Math.round(window.scrollY);
      if (!y) return;
      const spot = { y, t: Date.now() };
      memory[pathname] = spot;
      const map = readStore();
      map[pathname] = spot;
      writeStore(map);
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(save);
    };
    const onHide = () => save();

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);

    return () => {
      save();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [pathname]);

  // 内容就绪后恢复位置
  useEffect(() => {
    if (!ready) return;
    const saved = memory[pathname] ?? readStore()[pathname];
    if (!saved || !saved.y || Date.now() - saved.t > TTL) return;
    const y = saved.y;
    const timer = window.setTimeout(() => window.scrollTo(0, y), 80);
    return () => window.clearTimeout(timer);
  }, [ready, pathname]);
}
