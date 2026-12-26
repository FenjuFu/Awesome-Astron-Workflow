import { ArrowDown, ArrowRight, ArrowUpRight, ChevronDown, Download, Flower2, Waves } from 'lucide-react';
import { useState } from 'react';
import Navigation from '../components/Navigation';
import SparkPlayground from '../components/SparkPlayground';
import { useLanguage } from '../contexts/LanguageContext';
import './Playground.css';

const showcaseProjects = [
  {
    name: 'GoodAction Ocean Classroom',
    url: 'https://goodaction-ocean-classroom.vercel.app',
    description: { zh: '在 3D 海岛上收集海漂，学习垃圾分类。', en: 'Explore a 3D island, collect marine litter and learn to sort it.' },
    icon: Waves,
    tone: 'ocean',
  },
  {
    name: 'ScentMate',
    zhName: '气味相投 · ScentMate',
    url: 'https://scent-mate.com/',
    description: { zh: '记录香水与香氛，生成自己的气味名片。', en: 'Keep a fragrance journal and create your own scent profile.' },
    icon: Flower2,
    tone: 'scent',
  },
];

export default function Playground() {
  const { language } = useLanguage();
  const zh = language === 'zh-CN';
  const [christmasOpened, setChristmasOpened] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<'ready' | 'loading' | 'error'>('ready');
  const christmasTitle = zh ? '圣诞消消乐' : 'Christmas Match';
  const christmasUrl = `/christmas-match.html?lang=${language}`;

  async function downloadChristmasMatch() {
    setDownloadStatus('loading');
    try {
      const response = await fetch(christmasUrl, { cache: 'no-cache' });
      const source = await response.text();
      const rootTag = '<html lang="en">';
      const closingTag = '</html>';
      const end = source.lastIndexOf(closingTag);
      if (!response.ok || end === -1 || !source.includes(rootTag)) {
        throw new Error('The Christmas Match document could not be loaded');
      }
      const html = source.slice(0, end + closingTag.length)
        .replace(rootTag, `<html lang="${language}">`);
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `christmas-match.${language}.html`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setDownloadStatus('ready');
    } catch {
      setDownloadStatus('error');
    }
  }

  return (
    <div className="playground-page min-h-screen pt-16">
      <Navigation />
      <main className="mx-auto max-w-7xl space-y-9 px-4 pb-12 pt-6 sm:space-y-12 sm:px-8 sm:pt-8">
        <header className="playground-hero">
          <div className="playground-hero-copy">
            <p className="text-xs font-bold tracking-[0.16em] text-violet-200">Spark X2.6 4B</p>
            <h1 className="mt-3 text-[clamp(1.875rem,8vw,2.625rem)] font-extrabold leading-none tracking-[-0.055em] sm:text-[clamp(2.625rem,6vw,5.5rem)]">
              {zh ? <>Spark <span className="whitespace-nowrap">创作游乐场</span></> : 'Spark Playground'}
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-violet-100 sm:text-lg">
              {zh ? '把一句想法变成可以试玩的网页，或从现成的小游戏和互动作品里找灵感。' : 'Turn an idea into a playable webpage, or find your next idea in the showcase.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#spark-playground" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-violet-950 hover:bg-violet-100 sm:px-5">
                {zh ? '开始创作' : 'Start creating'} <ArrowRight size={17} aria-hidden="true" />
              </a>
              <a href="#playground-showcase" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/30 bg-white/5 px-4 py-2.5 text-sm font-semibold hover:bg-white/10 sm:px-5">
                {zh ? '探索作品' : 'Explore the showcase'} <ArrowDown size={17} aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="playground-hero-art" aria-hidden="true">
            <span className="playground-hero-orbit" />
            <span className="playground-hero-spark">✦</span>
            <span className="playground-hero-star playground-hero-star-top">✧</span>
            <span className="playground-hero-star playground-hero-star-bottom">✦</span>
          </div>
        </header>

        <section id="playground-showcase" aria-labelledby="showcase-heading">
          <h2 id="showcase-heading" className="mb-4 text-2xl font-bold tracking-tight sm:mb-5 sm:text-3xl">{zh ? '作品展示' : 'Showcase'}</h2>
          <div className="playground-showcase">
            <details id="christmas-match" className="playground-christmas" onToggle={event => {
              if (event.currentTarget.open) setChristmasOpened(true);
            }}>
              <summary className="playground-christmas-summary">
                <span aria-hidden="true" className="playground-christmas-art">
                  <span>⭐</span><span>🎁</span><span>🎄</span><span>🔔</span>
                </span>
                <span>
                  <span className="block text-xl font-bold sm:text-2xl">{zh ? '试玩圣诞消消乐' : 'Play Christmas Match'}</span>
                  <span className="mt-1 block text-sm text-emerald-100">{zh ? '3 套棋盘 · 19 种节日图案' : '3 boards · 19 festive tiles'}</span>
                </span>
                <ChevronDown className="playground-christmas-chevron ml-auto shrink-0" size={22} aria-hidden="true" />
              </summary>
              {christmasOpened && <div className="border-t border-emerald-800">
                <div className="flex flex-wrap items-center gap-2 px-4 py-3">
                  <button type="button" onClick={downloadChristmasMatch} disabled={downloadStatus === 'loading'} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-200 px-3 py-2 text-sm font-semibold text-emerald-950 hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:opacity-70">
                    <Download size={16} aria-hidden="true" />
                    {downloadStatus === 'loading'
                      ? (zh ? '正在下载…' : 'Downloading…')
                      : (zh ? '把游戏带回家 · 离线也能玩' : 'Take the game home · Play offline')}
                    <span className="sr-only">{zh ? '（下载 HTML）' : ' (Download HTML)'}</span>
                  </button>
                  <a href={christmasUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 px-2 py-2 text-sm font-medium text-amber-200 underline underline-offset-4">
                    {zh ? '在新标签页打开' : 'Open in a new tab'} <span aria-hidden="true">↗</span>
                  </a>
                </div>
                {downloadStatus === 'error' && <p role="status" className="px-4 pb-3 text-sm text-amber-200">
                  {zh ? '下载失败，请重试。' : 'Download failed. Please try again.'}
                </p>}
                <iframe title={christmasTitle} src={christmasUrl} sandbox="allow-scripts" className="block h-[660px] w-full border-0" />
              </div>}
            </details>
            <ul className="grid gap-3">
              {showcaseProjects.map(({ name, zhName, url, description, icon: Icon, tone }) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noopener noreferrer" className={`playground-project playground-project-${tone}`}>
                    <span className="playground-project-icon"><Icon size={24} aria-hidden="true" /></span>
                    <span className="min-w-0">
                      <span className="block font-bold">{zh && zhName ? zhName : name}</span>
                    <span className="mt-1 block text-pretty text-sm leading-snug text-slate-600">{description[zh ? 'zh' : 'en']}</span>
                    </span>
                    <ArrowUpRight size={19} className="ml-auto shrink-0" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <SparkPlayground />
      </main>
    </div>
  );
}
