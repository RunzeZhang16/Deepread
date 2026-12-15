#!/usr/bin/env node
// 生成默认分享图（1200×630）。每期自己的封面仍由 make-cover.mjs 生成。
//
// 文字全部转成路径再栅格化，容器里没有系统字体也能出图。

import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';
import sharp from 'sharp';

const W = 1200;
const H = 630;
const PAPER = '#faf8f4';
const INK = '#1c1917';
const MUTED = '#8a8378';
const ACCENT = '#a8442e';
const LINE = '#e0d8ca';

const serif = opentype.loadSync(path.join(process.cwd(), 'public', 'fonts', 'NotoSerifSC-Regular.otf'));
const sans = opentype.loadSync(path.join(process.cwd(), 'public', 'fonts', 'NotoSansSC-Regular.otf'));

/** 逐字排布，返回 path 数据和总宽度 */
function textPath(text, x, y, size, font, letterSpacing = 0) {
  let cursor = x;
  const parts = [];
  for (const ch of text) {
    parts.push(font.getPath(ch, cursor, y, size).toPathData(2));
    cursor += font.getAdvanceWidth(ch, size) + letterSpacing;
  }
  return { d: parts.join(' '), width: cursor - x - letterSpacing };
}

const cx = W / 2;
const baseY = H / 2 + 8;
const diamondY = baseY - 170;
const wordY = baseY + 25;
const ruleY = wordY + 70;
const tagY = ruleY + 55;

const wordSize = 140;
const word = textPath('Deepread', 0, 0, wordSize, serif, -2);
const tagSize = 24;
const tag = textPath('精选优质媒体文章', 0, 0, tagSize, sans, 5);

const ruleW = 160;

const parts = [];
parts.push(`<rect width="${W}" height="${H}" fill="${PAPER}"/>`);
parts.push(`<rect x="0" y="0" width="8" height="${H}" fill="${ACCENT}"/>`);
parts.push(
  `<rect x="${cx - 6}" y="${diamondY - 6}" width="12" height="12" fill="none" stroke="${ACCENT}" stroke-width="1.3" transform="rotate(45 ${cx} ${diamondY})"/>`
);
parts.push(`<path d="${textPath('Deepread', cx - word.width / 2, wordY, wordSize, serif, -2).d}" fill="${INK}"/>`);
parts.push(
  `<line x1="${cx - ruleW / 2}" y1="${ruleY}" x2="${cx + ruleW / 2}" y2="${ruleY}" stroke="${LINE}" stroke-width="1"/>`
);
parts.push(`<path d="${textPath('精选优质媒体文章', cx - tag.width / 2, tagY, tagSize, sans, 5).d}" fill="${MUTED}"/>`);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${parts.join('')}</svg>`;

const out = path.join(process.cwd(), 'public', 'og-default.png');
fs.mkdirSync(path.dirname(out), { recursive: true });
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(out);
console.log(out);
