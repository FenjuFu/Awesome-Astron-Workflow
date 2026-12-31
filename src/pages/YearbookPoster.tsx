import { useEffect, useRef, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { achievements } from './yearbookAchievements';
import './YearbookPoster.css';

async function image(src: string) {
  const asset = new Image();
  asset.src = src;
  await asset.decode();
  return asset;
}

type PosterProps = {
  en: boolean;
  stars: number[];
  merges: number[];
  downloads: number[];
  issues: string;
  cutoff: string;
};

async function renderPoster({ en, stars, merges, downloads, issues, cutoff }: PosterProps) {
  const [brand, spark, cover, bookCode, recapCode] = await Promise.all([
    '/yearbook/iflytek.png', '/yearbook/sparkllm.png', '/recap-personas/editorial-2026/explorer.webp',
    en ? '/yearbook/share-en.png' : '/yearbook/share-zh.png', '/devstats-share-qr.png',
  ].map(image));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const ink = '#241c36';
  const plum = '#6136ad';
  const muted = '#655876';
  const font = (size: number, weight = 700) =>
    `${weight} ${size}px Arial, "PingFang SC", "Microsoft YaHei", sans-serif`;
  const fmt = (n: number) => n.toLocaleString('en-US');
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const groups = ['SparkLLM', 'Astron Agent', 'SkillHub', 'Astron RPA', '讯飞开源'];

  // Measure using the same font that draws each line, before allocating the full canvas.
  ctx.font = font(34, 500);
  function wrap(title: string) {
    const lines: string[] = [];
    let line = '';
    for (const token of title.match(/[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*|./gu) ?? []) {
      if (ctx.measureText(line + token).width > 772 && line && !/^[，。、）”」：]/.test(token)) {
        lines.push(line.trimEnd());
        line = '';
      }
      line += line ? token : token.trimStart();
    }
    return [...lines, line.trimEnd()];
  }
  const sections = groups.map(project => {
    const rows = achievements.flatMap(([date, name, zh, , english, category]) => {
      if (category === 'download') return [];
      const isOpenGood = category === 'opengood';
      if ((isOpenGood ? '讯飞开源' : name) !== project) return [];
      const title = en ? english : zh;
      const lines = wrap(isOpenGood ? 'HER Hack-Astron · ' + title : title);
      return [{ date, lines, height: Math.max(98, lines.length * 48 + 42) }];
    });
    return { project, rows, height: 132 + sum(rows.map(row => row.height)) };
  });
  const milestoneCount = sum(sections.map(section => section.rows.length));
  const archiveTop = 2240;
  const footerTop = archiveTop + sum(sections.map(section => section.height + 32));
  canvas.width = 1200;
  canvas.height = footerTop + 604;
  const paper = ctx.createLinearGradient(0, 0, 1200, 2300);
  paper.addColorStop(0, '#fff9ef');
  paper.addColorStop(.6, '#f2eafa');
  paper.addColorStop(1, '#f7f1f6');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  function label(text: string, x: number, y: number, size: number, color = ink, weight = 700) {
    ctx.font = font(size, weight);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  function panel(x: number, y: number, width: number, height: number, fill = '#fffdfb') {
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#dbcee6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 26);
    ctx.fill();
    ctx.stroke();
  }
  ctx.drawImage(brand, 64, 42, 236, 74);
  ctx.fillStyle = '#cfc3d6';
  ctx.fillRect(333, 51, 2, 56);
  ctx.drawImage(spark, 365, 43, 72 * spark.width / spark.height, 72);
  label('2026', 56, 328, 164, plum, 900);
  label(en ? 'Open Source' : '讯飞开源', 64, 439, en ? 78 : 88);
  label(en ? 'Yearbook' : '社区年鉴', 64, 544, 88);
  ctx.save();
  ctx.translate(874, 360);
  ctx.rotate(.035);
  ctx.fillStyle = '#d4bee7';
  ctx.fillRect(-288, -193, 550, 418);
  ctx.fillStyle = 'white';
  ctx.fillRect(-275, -209, 550, 418);
  ctx.drawImage(cover, -264, -198, 528, 396);
  ctx.restore();

  label(en ? 'GitHub activity' : '开源贡献', 64, 699, 51);
  ctx.textAlign = 'right';
  label(cutoff, 1136, 697, 28, muted, 500);
  ctx.textAlign = 'left';
  const metrics = [
    [fmt(sum(stars)), 'Stars', '新增 Star'],
    [fmt(sum(merges)), 'Merged PRs', '合并 PR'],
    [issues, 'Issues opened', '新建 Issue'],
    ['15', 'Repositories', '跟踪仓库'],
  ];
  metrics.forEach(([value, english, chinese], index) => {
    const x = 64 + 272 * index;
    panel(x, 744, 256, 165);
    label(value, x + 18, 821, 57, plum);
    label(en ? english : chinese, x + 18, 877, 29, muted);
  });
  function bars(values: number[], y: number, title: string, color: string) {
    panel(64, y, 1072, 289);
    label(title, 92, y + 52, 35);
    const peak = Math.max(...values);
    ctx.textAlign = 'center';
    values.forEach((value, index) => {
      const x = 137 + index * 84;
      const height = Math.round(value / peak * 119);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x - 25, y + 223 - height, 50, height, 6);
      ctx.fill();
      label(fmt(value), x, y + 211 - height, 25, muted);
      const month = en ? new Date(2026, index).toLocaleString('en-US', { month: 'short' }) : (index + 1) + '月';
      label(month, x, y + 264, 26, muted, 500);
    });
    ctx.textAlign = 'left';
  }
  bars(stars, 936, en ? 'Monthly stars' : '每月新增 Star', '#794bbd');
  bars(merges, 1247, en ? 'Monthly merged PRs' : '每月合并 PR', '#c06da4');

  label(en ? 'Spark downloads' : '星火模型下载', 64, 1630, 49);
  ctx.textAlign = 'right';
  label('Spark-X2.5 / X2.6 · 2026.12.31 UTC', 1136, 1628, 28, muted, 500);
  ctx.textAlign = 'left';
  panel(64, 1671, 1072, 315);
  const labels = en
    ? ['All channels + HF community · downloads / pulls', 'Hugging Face · official and community', 'Hugging Face · XHToken models']
    : ['全渠道及 HF 社区 · 下载与拉取', 'Hugging Face · 官方与社区衍生模型', 'Hugging Face · XHToken 官方模型'];
  downloads.forEach((value, index) => {
    const y = 1746 + 96 * index;
    label(labels[index], 94, y, 32, muted, 500);
    ctx.textAlign = 'right';
    label(fmt(value), 1102, y, 47, plum);
    ctx.textAlign = 'left';
  });
  if (en) {
    label('199 Astron Agent contributors', 70, 2037, 33, muted);
    label('Prize money allocated by contribution', 70, 2079, 30, muted, 500);
  } else {
    label('Astron Agent 199位贡献者按贡献分配荣誉奖金', 70, 2052, 33, muted);
  }
  ctx.textAlign = 'right';
  label('¥21,600', 1127, 2054, 46, plum);
  ctx.textAlign = 'left';
  label(en ? `${milestoneCount} milestones` : `年度里程碑 · ${milestoneCount} 项`, 64, 2185, 56);

  let top = archiveTop;
  for (const { project, rows, height } of sections) {
    panel(64, top, 1072, height);
    label(project === '讯飞开源' && en ? 'iFLYTEK Open Source' : project, 102, top + 74, 45, plum);
    ctx.textAlign = 'right';
    label(en ? rows.length + ' milestones' : rows.length + ' 项', 1096, top + 73, 30, muted);
    ctx.textAlign = 'left';
    let y = top + 108;
    for (const row of rows) {
      ctx.fillStyle = '#e7deef';
      ctx.fillRect(100, y, 998, 2);
      row.date.split('—').forEach((date, i) => {
        label((i ? '– ' : '') + date, 102, y + 54 + i * 33, 27, plum);
      });
      row.lines.forEach((line, i) => label(line, 310, y + 57 + i * 48, 34, ink, 500));
      y += row.height;
    }
    top += height + 32;
  }
  label(en ? 'Light a spark with us' : '一起点亮社区星火', 66, footerTop + 66, 49, plum);
  ctx.textAlign = 'center';
  for (const [index, qr] of [bookCode, recapCode].entries()) {
    const x = 326 + 548 * index;
    panel(x - 260, footerTop + 108, 520, 442);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qr, x - 164, footerTop + 125, 328, 328);
    const book = en ? 'Explore the yearbook' : '翻开社区年鉴';
    const recap = en ? 'Get your recap' : '生成个人回顾';
    label(index ? recap : book, x, footerTop + 505, 40, ink);
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png');
  });
}

export default function YearbookPoster(props: PosterProps) {
  const { en } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const share = en ? 'Share yearbook' : '分享年鉴';
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function open() {
    dialog.current?.showModal();
    preview.current?.scrollTo(0, 0);
    if (url || loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const blob = await renderPoster(props);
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
        <strong>{en ? 'Yearbook · Full report' : '年鉴分享长图'}</strong>
        <button aria-label={en ? 'Close' : '关闭'} onClick={() => dialog.current?.close()}><X size={20}/></button>
      </div>
      {url && <>
        <div className="poster-scroll" ref={preview} tabIndex={0}><img onLoad={() => preview.current?.scrollTo(0, 0)} alt={en ? 'Yearbook and personal recap QR codes' : '年鉴与个人回顾双码海报'} src={url}/></div>
        <a className="yb-action" download={`iFLYTEK-Yearbook-2026-${en ? 'en' : 'zh'}.png`} href={url}>
          <Download size={18}/>{en ? 'Save full poster' : '保存长图'}
        </a>
      </>}
      {loading && <p role="status">{en ? 'Creating poster…' : '正在生成海报…'}</p>}
      {failed && <button onClick={open}>{en ? 'Could not create poster. Try again' : '海报生成失败，点击重试'}</button>}
    </dialog>
  </>;
}