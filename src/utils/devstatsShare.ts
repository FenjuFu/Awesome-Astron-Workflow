import { devstatsTheme as theme } from './devstatsTheme';

export const DEVSTATS_URL = 'https://www.awesome-astron-workflow.dev/DevStats';
export const DEVSTATS_QR = '/devstats-share-qr.png';
export const DEVSTATS_SHARE_HEIGHT = 139;
export const DEVSTATS_DISPLAY_URL = 'awesome-astron-workflow.dev/DevStats';

export function devstatsShareLabel(locale: string) {
  return locale === 'zh-CN' ? '扫码查看你的贡献回顾' : 'Scan for your own recap';
}

export function downloadDevStatsPng(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

export async function loadDevStatsQr() {
  const image = new Image();
  image.src = DEVSTATS_QR;
  await image.decode();
  return image;
}

export function drawDevStatsShare(
  ctx: CanvasRenderingContext2D, qr: HTMLImageElement, locale: string,
  x: number, y: number, width: number, scale = 1,
) {
  const height = DEVSTATS_SHARE_HEIGHT * scale;
  const qrSize = 123 * scale;
  const textWidth = width - qrSize - 36 * scale;
  ctx.save();
  ctx.fillStyle = theme.lavender;
  ctx.strokeStyle = theme.frame;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10 * scale);
  ctx.fill();
  ctx.stroke();

  const font = 'system-ui, "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.ink;
  ctx.font = '750 ' + 16 * scale + 'px ' + font;
  ctx.fillText(devstatsShareLabel(locale), x + 15 * scale, y + 57 * scale, textWidth);
  ctx.fillStyle = theme.violet;
  ctx.font = '550 ' + 11 * scale + 'px ' + font;
  ctx.fillText(DEVSTATS_DISPLAY_URL, x + 15 * scale, y + 80 * scale, textWidth);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, x + width - qrSize - 9 * scale, y + (height - qrSize) / 2, qrSize, qrSize);
  ctx.restore();
}
