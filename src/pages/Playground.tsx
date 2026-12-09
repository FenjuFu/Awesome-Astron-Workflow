import { Download } from 'lucide-react';
import { useState } from 'react';
import Navigation from '../components/Navigation';
import SparkPlayground from '../components/SparkPlayground';
import { useLanguage } from '../contexts/LanguageContext';

const showcaseProjects = [
  { name: 'GoodAction Ocean Classroom', url: 'https://goodaction-ocean-classroom.vercel.app' },
];

export default function Playground() {
  const { language } = useLanguage();
  const zh = language === 'zh-CN';
  const [christmasOpened, setChristmasOpened] = useState(false);
  const christmasTitle = zh ? '圣诞消消乐' : 'Christmas Match';
  const christmasUrl = `/christmas-match.html?lang=${language}`;

  return (
    <div className="min-h-screen bg-gray-50 pt-16">
      <Navigation />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="sr-only">Spark X2.6 4B Playground</h1>
        <section aria-labelledby="showcase-heading" className="mb-6 rounded-xl border border-gray-200 bg-white p-5">
          <h2 id="showcase-heading" className="text-lg font-semibold text-gray-900">Showcase</h2>
          <details id="christmas-match" onToggle={event => {
            if (event.currentTarget.open) setChristmasOpened(true);
          }} className="mt-3 overflow-hidden rounded-xl border border-emerald-800 bg-emerald-950 text-amber-50">
            <summary className="cursor-pointer px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-amber-300">
              <span aria-hidden="true">🎄 </span>
              {zh ? '试玩圣诞消消乐' : 'Play Christmas Match'}
              <span className="ml-2 block text-sm font-normal text-emerald-100 sm:inline">
                {zh ? '3 套棋盘 · 19 种节日图案' : '3 boards · 19 festive tiles'}
              </span>
            </summary>
            {christmasOpened && <div className="border-t border-emerald-800">
              <div className="flex flex-wrap items-center gap-2 px-4 py-3">
                <a href={christmasUrl} download={`christmas-match.${language}.html`} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-200 px-3 py-2 text-sm font-semibold text-emerald-950 hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">
                  <Download size={16} aria-hidden="true" />
                  {zh ? '把游戏带回家 · 离线也能玩' : 'Take the game home · Play offline'}
                  <span className="sr-only">{zh ? '（下载 HTML）' : ' (Download HTML)'}</span>
                </a>
                <a href={christmasUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 px-2 py-2 text-sm font-medium text-amber-200 underline underline-offset-4">
                  {zh ? '在新标签页打开' : 'Open in a new tab'} <span aria-hidden="true">↗</span>
                </a>
              </div>
              <iframe title={christmasTitle} src={christmasUrl} sandbox="allow-scripts" className="block h-[660px] w-full border-0" />
            </div>}
          </details>
          <ul className="mt-3 flex flex-wrap gap-3">
            {showcaseProjects.map(({ name, url }) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer" className="text-indigo-700 underline underline-offset-4 hover:text-indigo-900">
                  {name} <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <SparkPlayground />
      </main>
    </div>
  );
}
