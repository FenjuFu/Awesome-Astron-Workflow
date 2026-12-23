import { LETTER_PAPER_LABEL, LETTER_SIGNATURE } from './devstatsLetter';

function wrapLine(ctx: CanvasRenderingContext2D, line: string, width: number) {
  const lines: string[] = [];
  let current = '';
  const segments = line.match(/\s+|[\p{Script=Latin}\p{Mark}\p{Number}.'’/_-]+|./gu) ?? [];
  for (const segment of segments) {
    if (ctx.measureText(current + segment).width <= width) {
      current += segment;
      continue;
    }
    if (current.trim()) lines.push(current.trimEnd());
    current = segment.trimStart();
    if (ctx.measureText(current).width <= width) continue;

    // A repository slug or URL may be wider than a whole line.
    current = '';
    for (const character of segment.trimStart()) {
      if (ctx.measureText(current + character).width > width) {
        lines.push(current);
        current = '';
      }
      current += character;
    }
  }
  lines.push(current.trimEnd());
  return lines;
}

export async function renderLetterPng(greeting: string, body: string, language: 'zh-CN' | 'en') {
  const paper = new Image();
  paper.src = '/devstats-letter/paper.jpg';
  const chinese = language === 'zh-CN';
  const family = chinese ? '"Long Cang", "Caveat", "Kaiti SC", KaiTi, serif' : '"Caveat", "Long Cang", cursive';
  const bodyFont = `${chinese ? 28 : 31}px ${family}`;
  const greetingFont = `38px ${family}`;
  const signatureFont = '35px "Caveat", cursive';
  await Promise.all([
    paper.decode(),
    document.fonts.load(bodyFont, body),
    document.fonts.load(greetingFont, greeting),
    document.fonts.load(signatureFont, LETTER_SIGNATURE),
  ]);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const width = 780;
  const margin = 64;
  const textWidth = width - margin * 2;
  ctx.font = greetingFont;
  const greetingLines = wrapLine(ctx, greeting, textWidth);
  ctx.font = bodyFont;
  const paragraphs = body.split(/\n+/).filter((line) => line.trim()).map((line) => wrapLine(ctx, line.trim(), textWidth));
  const greetingHeight = greetingLines.length * 48;
  const lineHeight = 43;
  const paragraphGap = 15;
  const bodyHeight = paragraphs.reduce((height, lines) => height + lines.length * lineHeight + paragraphGap, 0);
  const height = 184 + greetingHeight + bodyHeight + 101;
  const scale = Math.min(2, 8000 / height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fcf4e4';
  ctx.fillRect(0, 0, width, height);
  const zoom = Math.max(width / paper.naturalWidth, height / paper.naturalHeight);
  const photoWidth = paper.naturalWidth * zoom;
  const photoHeight = paper.naturalHeight * zoom;
  ctx.globalAlpha = 0.33;
  ctx.drawImage(paper, (width - photoWidth) / 2, (height - photoHeight) / 2, photoWidth, photoHeight);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = '#a7867777';
  ctx.strokeRect(22.5, 22.5, width - 45, height - 45);
  ctx.fillStyle = '#674667';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(LETTER_PAPER_LABEL, margin, 76);
  ctx.fillRect(margin, 95, 46, 2);

  ctx.font = greetingFont;
  let y = 151;
  for (const line of greetingLines) {
    ctx.fillText(line, margin, y);
    y += 48;
  }
  y += 3;
  ctx.fillStyle = '#392738';
  ctx.font = bodyFont;
  for (const lines of paragraphs) {
    for (const line of lines) {
      ctx.fillText(line, margin, y);
      y += lineHeight;
    }
    y += paragraphGap;
  }
  ctx.textAlign = 'right';
  ctx.font = signatureFont;
  ctx.fillStyle = '#674667';
  ctx.fillText(LETTER_SIGNATURE, width - margin, y + 26);

  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => {
    if (blob) resolve(blob);
    else reject(new Error('Could not encode letter PNG'));
  }, 'image/png'));
}
