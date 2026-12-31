import { useEffect, useRef, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import './YearbookPoster.css';

async function image(src: string) {
  const asset = new Image();
  asset.src = src;
  await asset.decode();
  return asset;
}

async function renderPoster(en: boolean) {
  const [brand, spark, night, spirit, bookCode, recapCode] = await Promise.all([
    '/yearbook/iflytek.png', '/yearbook/sparkllm.png', '/yearbook/night.webp',
    '/yearbook/spirit.webp', en ? '/yearbook/share-en.png' : '/yearbook/share-zh.png',
    '/devstats-share-qr.png',
  ].map(image));
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1500;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  function label(text: string, x: number, y: number, size: number, color: string | CanvasGradient, width: number, weight = 700) {
    ctx.font = `${weight} ${size}px Arial, "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, width);
  }
  ctx.fillStyle = '#09051c';
  ctx.fillRect(0, 0, 1200, 1500);
  ctx.drawImage(night, 340, 136, 910, 910);
  const shade = ctx.createLinearGradient(340, 0, 660, 0);
  shade.addColorStop(0, '#09051c');
  shade.addColorStop(1, '#09051c00');
  ctx.fillStyle = shade;
  ctx.fillRect(340, 136, 320, 910);
  const dusk = ctx.createLinearGradient(0, 755, 0, 1050);
  dusk.addColorStop(0, '#09051c00');
  dusk.addColorStop(1, '#211047');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 755, 1200, 745);

  const glow = ctx.createRadialGradient(625, 612, 0, 625, 612, 250);
  glow.addColorStop(0, '#fff3ff');
  glow.addColorStop(.13, '#db7effaa');
  glow.addColorStop(1, '#8b3cff00');
  ctx.fillStyle = glow;
  ctx.fillRect(375, 362, 500, 500);
  ctx.drawImage(spirit, 500, 393, 228, 228);
  const violet = ctx.createLinearGradient(50, 220, 550, 446);
  violet.addColorStop(0, '#fff0ff');
  violet.addColorStop(.58, '#e0b4ff');
  violet.addColorStop(1, '#9a7bff');
  label('2026', 55, 430, 226, violet, 515, 900);
  label(en ? 'Open Source' : '讯飞开源', 64, 600, en ? 84 : 110, '#fff9ff', 476);
  label(en ? 'Yearbook' : '社区年鉴', 64, 740, en ? 108 : 110, '#fff9ff', 496);
  label(en ? 'Light a spark with us' : '一起点亮社区星火', 72, 907, 52, '#edc2ff', 795);

  ctx.fillStyle = '#fffaf6';
  ctx.fillRect(0, 0, 1200, 136);
  ctx.drawImage(brand, 64, 31, 236, 74);
  ctx.fillStyle = '#cfc3d6';
  ctx.fillRect(333, 40, 2, 56);
  ctx.drawImage(spark, 365, 32, 72 * spark.width / spark.height, 72);
  label('✦', 1086, 88, 58, '#7438c5', 65);
  ctx.textAlign = 'center';
  for (const [index, qr] of [bookCode, recapCode].entries()) {
    const x = 326 + 548 * index;
    ctx.fillStyle = '#fffafc';
    ctx.beginPath();
    ctx.roundRect(x - 254, 985, 508, 452, 30);
    ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qr, x - 164, 1004, 328, 328);
    const book = en ? 'Explore the yearbook' : '翻开社区年鉴';
    const recap = en ? 'Get your recap' : '生成个人回顾';
    label(index ? recap : book, x, 1390, 42, '#372052', 445);
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png');
  });
}

export default function YearbookPoster({ en }: { en: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const share = en ? 'Share yearbook' : '分享年鉴';
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function open() {
    dialog.current?.showModal();
    if (url || loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const blob = await renderPoster(en);
      if (dialog.current) setUrl(URL.createObjectURL(blob));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return <>
    <button className="yb-action poster-open" onClick={open}><Share2 size={17}/>{share}</button>
    <dialog ref={dialog} className="yb-poster" aria-label={share}>
      <div>
        <strong>{en ? 'Your share poster' : '年鉴分享海报'}</strong>
        <button aria-label={en ? 'Close' : '关闭'} onClick={() => dialog.current?.close()}><X size={20}/></button>
      </div>
      {url && <>
        <img alt={en ? 'Yearbook and personal recap QR codes' : '年鉴与个人回顾双码海报'} src={url}/>
        <a className="yb-action" download={`iFLYTEK-Yearbook-2026-${en ? 'en' : 'zh'}.png`} href={url}>
          <Download size={18}/>{en ? 'Save poster' : '保存海报'}
        </a>
      </>}
      {loading && <p role="status">{en ? 'Creating poster…' : '正在生成海报…'}</p>}
      {failed && <button onClick={open}>{en ? 'Could not create poster. Try again' : '海报生成失败，点击重试'}</button>}
    </dialog>
  </>;
}