import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAPER = '#faf8f4';
const IMAGE_RE = /^(\d{4}-\d{2}-\d{2})\.png$/;

/**
 * 每期封面（data/covers 里由 npm run cover 生成）的公开版本。
 *
 * 封面本身 900×383，这里补成社交平台常用的 1200×630，
 * 保持原图居中、上下留白，避免被裁掉品牌字。
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const match = IMAGE_RE.exec(file);
  if (!match) {
    return new Response('Not Found', { status: 404 });
  }

  const edition = match[1];
  const source = path.join(process.cwd(), 'data', 'covers', `${edition}.png`);
  let cover: Buffer;
  try {
    cover = await fs.readFile(source);
  } catch {
    return new Response('Not Found', { status: 404 });
  }

  const image = await sharp(cover)
    .resize(1200, 630, { fit: 'contain', background: PAPER })
    .png({ compressionLevel: 9 })
    .toBuffer();

  return new Response(new Uint8Array(image), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
    },
  });
}
