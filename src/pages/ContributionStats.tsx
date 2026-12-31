import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, RotateCcw, Search, Sparkles } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Navigation from '../components/Navigation';
import Footer from '../components/Footer';
import GitHubConnect from '../components/GitHubConnect';
import ContributorCard from '../components/ContributorCard';
import { useLanguage } from '../contexts/LanguageContext';
import { contributorLogin, isContributorLogin } from '../utils/githubUsername';
import { normalizeHfLogin, validHfLogin } from '../utils/sparkEcosystem';
import './ContributionStats.css';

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
    <div className="devstats-page min-h-screen flex flex-col">
      <Navigation />

      <main className="flex-grow pt-20 pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <a className="devstats-yearbook" href={`https://yearbook.awesome-astron-workflow.dev/?lang=${zh ? 'zh' : 'en'}`}>
            <span className="devstats-match" aria-hidden="true"><i/></span>
            <span>
              <strong>{zh ? '一起点亮社区星火' : 'Light a spark with the community'}</strong>
              <span>{zh ? '翻开 2026 讯飞开源年鉴' : 'Open the 2026 iFLYTEK Open Source Yearbook'} <ArrowUpRight size={16}/></span>
            </span>
          </a>
          <section ref={entry} aria-labelledby="contribution-card-entry" className="cc-card-entry devstats-edition scroll-mt-24">
            <header className="devstats-intro">
              <div className="devstats-name">
                <Sparkles size={16} aria-hidden="true" />{t('nav.devStats')}
              </div>
              <h1 id="contribution-card-entry" className="devstats-heading">
                <span className="devstats-year">2026</span>
                <span>{zh ? '开源贡献回顾' : 'Open Source Recap'}</span>
              </h1>
              <p className="devstats-description">
                {zh ? '填一个账号即可查看贡献卡片和年度来信，也可以合并两个平台的记录。' : 'Use either account to view your contribution card and year-end letter, or combine activity from both platforms.'}
              </p>
            </header>

            <figure className="devstats-artwork" aria-hidden="true">
              <img src="/illustrations/devstats-2026-editorial.webp"
                srcSet="/illustrations/devstats-2026-editorial-768.webp 768w, /illustrations/devstats-2026-editorial.webp 1200w"
                sizes="(max-width: 800px) calc(100vw - 76px), (max-width: 1280px) 46vw, 560px"
                alt="" width={1200} height={900}
                decoding="async" fetchPriority="high" />
            </figure>

            <form className="devstats-lookup" onSubmit={(event) => {
              event.preventDefault();
              if (!canOpen) return;
              const next = new URLSearchParams();
              if (validGitHub) next.set('contributor', login);
              if (validHf) next.set('hf', hfLogin);
              const matchesRecent = login === recentGitHub && hfLogin.toLowerCase() === recentHf.toLowerCase();
              openCard(matchesRecent ? recent : next.toString());
            }}>
              <div className="devstats-fields">
                <label className="devstats-field">
                  GitHub <span className="sr-only">{zh ? '用户名' : 'username'}</span>
                  <span className="devstats-input">
                    <Search size={16} aria-hidden="true" />
                    <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
                      spellCheck={false} autoCapitalize="none" placeholder={zh ? '用户名或资料链接' : 'Username or profile link'}
                      aria-invalid={Boolean(search.trim() && !validGitHub) || undefined}
                      aria-describedby={search.trim() && !validGitHub ? 'devstats-account-error' : undefined} />
                  </span>
                </label>
                <label className="devstats-field">
                  Hugging Face <span className="sr-only">{zh ? '用户名' : 'username'}</span>
                  <span className="devstats-input">
                    <Search size={16} aria-hidden="true" />
                    <input type="search" value={hfSearch} onChange={(event) => setHfSearch(event.target.value)}
                      spellCheck={false} autoCapitalize="none" placeholder={zh ? '用户名或资料链接' : 'Username or profile link'}
                      aria-invalid={Boolean(hfSearch.trim() && !validHf) || undefined}
                      aria-describedby={hfSearch.trim() && !validHf ? 'devstats-account-error' : undefined} />
                  </span>
                </label>
              </div>
              {((search.trim() && !validGitHub) || (hfSearch.trim() && !validHf)) && (
                <p className="devstats-account-error" id="devstats-account-error" role="status">
                  {zh ? '请输入有效的用户名，或粘贴对应平台的个人主页链接。' : 'Enter a valid username or paste a profile link for the selected platform.'}
                </p>
              )}
              <div className="devstats-actions">
                <button type="submit" disabled={!canOpen} className="devstats-open">
                  {zh ? '查看贡献回顾' : 'View contribution recap'} <ArrowUpRight size={17} aria-hidden="true" />
                </button>
                {recent && (
                  <button ref={reopen} type="button" onClick={() => openCard(recent)} className="devstats-reopen">
                    <RotateCcw size={15} aria-hidden="true" />
                    <span>{zh ? '查看上次卡片' : 'Reopen last card'}</span>
                    <span className="truncate">{recentGitHub ? '@' + recentGitHub : 'HF @' + recentHf}</span>
                  </button>
                )}
              </div>
            </form>
          </section>

          <div className="devstats-ledger">
            <GitHubConnect leaderboardSearch={validGitHub ? login : ''} />
          </div>
          <ContributorCard />
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ContributionStats;
