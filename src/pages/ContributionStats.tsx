import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, IdCard, RotateCcw, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Navigation from '../components/Navigation';
import Footer from '../components/Footer';
import GitHubConnect from '../components/GitHubConnect';
import ContributorCard from '../components/ContributorCard';
import { useLanguage } from '../contexts/LanguageContext';
import { contributorLogin, isContributorLogin } from '../utils/githubUsername';
import { normalizeHfLogin, validHfLogin } from '../utils/sparkEcosystem';

const recentCardKey = 'devstats.recent-card';
const cardFields = ['contributor', 'period', 'from', 'to', 'hf'] as const;

function cardQuery(params: URLSearchParams) {
  const login = contributorLogin(params.get('contributor') || '');
  const hfLogin = normalizeHfLogin(params.get('hf') || '');
  if (!isContributorLogin(login) && !validHfLogin(hfLogin)) return '';
  const card = new URLSearchParams();
  if (isContributorLogin(login)) card.set('contributor', login);
  if (validHfLogin(hfLogin)) card.set('hf', hfLogin);
  for (const field of ['period', 'from', 'to']) {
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
  const [hfSearch, setHfSearch] = useState('');
  const [recent, setRecent] = useState(savedCard);
  const wasOpen = useRef(false);
  const entry = useRef<HTMLElement>(null);
  const reopen = useRef<HTMLButtonElement>(null);
  const zh = language === 'zh-CN';
  const activeCard = cardQuery(params);
  const login = contributorLogin(search);
  const hfLogin = normalizeHfLogin(hfSearch);
  const validGitHub = isContributorLogin(login);
  const validHf = validHfLogin(hfLogin);
  const canOpen = (validGitHub || validHf) && (!search.trim() || validGitHub) && (!hfSearch.trim() || validHf);
  const recentParams = new URLSearchParams(recent);
  const recentGitHub = recentParams.get('contributor') || '';
  const recentHf = recentParams.get('hf') || '';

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
          <section ref={entry} aria-labelledby="contribution-card-entry" className="relative isolate mb-6 scroll-mt-24 overflow-hidden rounded-2xl border border-violet-300 bg-[#271540] p-5 text-white shadow-sm sm:p-7">
            <img src="/devstats-spark-journey.webp" alt="" aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 -z-20 hidden h-full w-1/2 select-none object-cover object-right md:block" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#271540] via-[#271540]/95 to-[#271540]/45" />
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-300/20 text-violet-100">
                  <IdCard size={23} aria-hidden="true" />
                </span>
                <div>
                  <h2 id="contribution-card-entry" className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    {zh ? '2026 开源贡献回顾' : '2026 Open Source Recap'}
                  </h2>
                  <p className="mt-1 max-w-xl text-sm text-violet-100">
                    {zh ? '填写一个账号即可查看回顾，也可同时填写 GitHub 和 Hugging Face，生成双平台卡片。' : 'Use one account for a personal recap, or enter both for a combined GitHub and Hugging Face card.'}
                  </p>
                </div>
              </div>
              {recent && <button ref={reopen} type="button" onClick={() => openCard(recent)}
                className="inline-flex max-w-full items-center gap-2 rounded-lg border border-violet-300 bg-white px-3 py-2 text-sm font-semibold text-violet-800 transition hover:bg-violet-100">
                <RotateCcw size={15} className="shrink-0" aria-hidden="true" />
                <span>{zh ? '查看上次卡片' : 'Reopen last card'}</span>
                <span className="truncate text-xs">{recentGitHub ? '@' + recentGitHub : 'HF @' + recentHf}</span>
              </button>}
            </div>
            <form className="mt-4 flex flex-col gap-2 sm:max-w-3xl sm:flex-row sm:items-end" onSubmit={(event) => {
              event.preventDefault();
              if (!canOpen) return;
              const next = new URLSearchParams();
              if (validGitHub) next.set('contributor', login);
              if (validHf) next.set('hf', hfLogin);
              const matchesRecent = login === recentGitHub && hfLogin.toLowerCase() === recentHf.toLowerCase();
              openCard(matchesRecent ? recent : next.toString());
            }}>
              <label className="block min-w-0 flex-1 text-sm font-medium text-violet-100">
                GitHub <span className="sr-only">{zh ? '用户名' : 'username'}</span>
                <span className="relative mt-1 block">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" aria-hidden="true" />
                  <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
                    spellCheck={false} autoCapitalize="none" placeholder={zh ? '用户名或资料链接' : 'Username or profile link'}
                    className="w-full rounded-lg border border-violet-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-100" />
                </span>
              </label>
              <label className="block min-w-0 flex-1 text-sm font-medium text-violet-100">
                Hugging Face <span className="sr-only">{zh ? '用户名' : 'username'}</span>
                <span className="relative mt-1 block">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" aria-hidden="true" />
                  <input type="search" value={hfSearch} onChange={(event) => setHfSearch(event.target.value)}
                    spellCheck={false} autoCapitalize="none" placeholder={zh ? '用户名或资料链接' : 'Username or profile link'}
                    className="w-full rounded-lg border border-violet-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-100" />
                </span>
              </label>
              <button type="submit" disabled={!canOpen}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-violet-200 px-4 py-2.5 text-sm font-bold text-violet-950 transition hover:bg-violet-100 disabled:opacity-60">
                {zh ? '查看贡献回顾' : 'View contribution recap'} <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            </form>
            {((search.trim() && !validGitHub) || (hfSearch.trim() && !validHf)) &&
              <p className="mt-2 text-sm text-violet-100" role="status">
                {zh ? '请输入有效的用户名，或粘贴对应平台的个人主页链接。' : 'Enter a valid username or paste a profile link for the selected platform.'}
              </p>}
          </section>
          
          <GitHubConnect leaderboardSearch={validGitHub ? login : ''} />
          <ContributorCard />
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ContributionStats;
