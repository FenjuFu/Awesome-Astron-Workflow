import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, IdCard, RotateCcw, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Navigation from '../components/Navigation';
import Footer from '../components/Footer';
import GitHubConnect from '../components/GitHubConnect';
import ContributorCard from '../components/ContributorCard';
import { SparkProjectSubmission } from '../components/SparkProjectSubmission';
import { useLanguage } from '../contexts/LanguageContext';
import { contributorLogin, isContributorLogin } from '../utils/githubUsername';

const recentCardKey = 'devstats.recent-card';
const cardFields = ['contributor', 'period', 'from', 'to', 'hf'] as const;

function cardQuery(params: URLSearchParams) {
  const login = contributorLogin(params.get('contributor') || '');
  if (!isContributorLogin(login)) return '';
  const card = new URLSearchParams({ contributor: login });
  for (const field of cardFields.slice(1)) {
    const value = params.get(field);
    if (value) card.set(field, value);
  }
  return card.toString();
}

function savedCard() {
  try {
    return cardQuery(new URLSearchParams(sessionStorage.getItem(recentCardKey) || ''));
  } catch {
    return '';
  }
}

const ContributionStats: React.FC = () => {
  const { t, language } = useLanguage();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [recent, setRecent] = useState(savedCard);
  const wasOpen = useRef(false);
  const entry = useRef<HTMLElement>(null);
  const reopen = useRef<HTMLButtonElement>(null);
  const zh = language === 'zh-CN';
  const activeCard = cardQuery(params);
  const login = contributorLogin(search);
  const recentLogin = new URLSearchParams(recent).get('contributor');

  useEffect(() => {
    if (activeCard) {
      wasOpen.current = true;
      setRecent(activeCard);
      try { sessionStorage.setItem(recentCardKey, activeCard); } catch { /* Browser storage is optional. */ }
    } else if (wasOpen.current) {
      wasOpen.current = false;
      const frame = window.requestAnimationFrame(() => {
        entry.current?.scrollIntoView({ block: 'nearest' });
        reopen.current?.focus({ preventScroll: true });
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [activeCard]);

  function openCard(query: string) {
    const next = new URLSearchParams(params);
    for (const field of [...cardFields, 'addSpark']) next.delete(field);
    new URLSearchParams(query).forEach((value, key) => next.set(key, value));
    setParams(next, { preventScrollReset: true });
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navigation />
      
      <main className="flex-grow pt-20 pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-5">
            <h1 className="text-3xl font-bold text-gray-900">
              {t('nav.devStats')}
            </h1>
          </div>
          <section ref={entry} aria-labelledby="contribution-card-entry" className="mb-6 scroll-mt-24 rounded-2xl border border-violet-200 bg-gradient-to-br from-white to-violet-50 p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-800">
                  <IdCard size={23} aria-hidden="true" />
                </span>
                <div>
                  <h2 id="contribution-card-entry" className="text-lg font-bold text-slate-950">
                    {zh ? '个人贡献卡片' : 'Personal contribution card'}
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {zh ? '输入 GitHub 用户名，查看你的开源贡献回顾。' : 'Enter a GitHub username to view a public contribution recap.'}
                  </p>
                </div>
              </div>
              {recentLogin && <button ref={reopen} type="button" onClick={() => openCard(recent)}
                className="inline-flex max-w-full items-center gap-2 rounded-lg border border-violet-300 bg-white px-3 py-2 text-sm font-semibold text-violet-800 transition hover:bg-violet-100">
                <RotateCcw size={15} className="shrink-0" aria-hidden="true" />
                <span>{zh ? '查看上次卡片' : 'Reopen last card'}</span>
                <span className="truncate text-xs">@{recentLogin}</span>
              </button>}
            </div>
            <form className="mt-4 flex flex-col gap-2 sm:max-w-xl sm:flex-row" onSubmit={(event) => {
              event.preventDefault();
              if (isContributorLogin(login)) {
                openCard(login === recentLogin ? recent : new URLSearchParams({ contributor: login }).toString());
              }
            }}>
              <label className="relative block min-w-0 flex-1">
                <span className="sr-only">{zh ? 'GitHub 用户名' : 'GitHub username'}</span>
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" aria-hidden="true" />
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
                  spellCheck={false} autoCapitalize="none" placeholder={zh ? '输入 GitHub 用户名' : 'Enter GitHub username'}
                  className="w-full rounded-lg border border-violet-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-100" />
              </label>
              <button type="submit" disabled={!isContributorLogin(login)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:opacity-50">
                {zh ? '查看 / 生成卡片' : 'Open or generate card'} <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            </form>
          </section>
          {!params.get('contributor') && <div className="mb-5 max-w-3xl">
            <SparkProjectSubmission login="" zh={language === 'zh-CN'} initiallyOpen={params.get('addSpark') === '1'}
              onVerified={(login) => setParams({ contributor: login, addSpark: '1' }, { preventScrollReset: true })} />
          </div>}
          
          <GitHubConnect leaderboardSearch={search} />
          <ContributorCard />
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ContributionStats;
