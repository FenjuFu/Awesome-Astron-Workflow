export const DEVSTATS_URL = 'https://www.awesome-astron-workflow.dev/DevStats';
export const DEVSTATS_QR = '/devstats-share-qr.png';
export const DEVSTATS_DISPLAY_URL = 'awesome-astron-workflow.dev/DevStats';

export function devstatsShareLabel(locale: string) {
  return locale === 'zh-CN' ? '扫码查看你的贡献回顾' : 'Scan for your own recap';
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
  const height = 98 * scale;
  const qrSize = 82 * scale;
  ctx.save();
  ctx.fillStyle = '#f2e8f5';
  ctx.strokeStyle = '#c6adc9';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10 * scale);
  ctx.fill();
  ctx.stroke();

  const font = 'system-ui, "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#38283e';
  ctx.font = '750 ' + 16 * scale + 'px ' + font;
  ctx.fillText(devstatsShareLabel(locale), x + 15 * scale, y + 37 * scale, width - 118 * scale);
  ctx.fillStyle = '#654780';
  ctx.font = '550 ' + 11 * scale + 'px ' + font;
  ctx.fillText(DEVSTATS_DISPLAY_URL, x + 15 * scale, y + 60 * scale, width - 118 * scale);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, x + width - qrSize - 9 * scale, y + (height - qrSize) / 2, qrSize, qrSize);
  ctx.restore();
}
