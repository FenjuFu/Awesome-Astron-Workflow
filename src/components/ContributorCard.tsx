import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, Download, Link2, Loader2, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { contributorLogin, isContributorLogin } from '../utils/githubUsername';
import './ContributorCard.css';

type Period = '2026' | 'all' | 'custom';
type Kind = 'commit' | 'pr' | 'issue';
type Counts = Record<Kind, number>;
type Point = Counts & { key: string };
type Activity = { kind: Kind; repo: string; date: string; title: string; url: string };
type CardData = {
  profile: { login: string; name: string; avatar: string };
  from: string | null;
  to: string;
  complete: boolean;
  scopeCount: number;
  total: number;
  counts: Counts;
  activeDays: number;
  longestStreak: number;
  repoCount: number;
  chart: { unit: 'day' | 'month' | 'quarter' | 'year'; buckets: Point[] };
  first: Activity | null;
  latest: Activity | null;
  topRepos: { repo: string; count: number }[];
  collaborators: {
    top: { login: string; threads: number }[];
    checked: number;
    sampled: number;
    total: number;
    complete: boolean;
  };
};

const kinds: Kind[] = ['commit', 'pr', 'issue'];
const utcToday = () => new Date().toISOString().slice(0, 10);
const sum = (point: Counts) => point.commit + point.pr + point.issue;
const fallbackAvatar = 'https://github.com/identicons/github.png';

const labels = {
  en: {
    title: 'Contribution card', year: '2026 in review', all: 'ALL TIME', custom: 'Custom', period: 'Time range',
    from: 'From', to: 'To', apply: 'Apply', close: 'Close', save: 'Save image', copy: 'Copy link',
    saving: 'Creating PNG…', saved: 'PNG downloaded', copied: 'Link copied', exportError: 'The image could not be saved. Try again.',
    copyError: 'Copy the selected link', loading: 'Gathering public GitHub activity…',
    missing: 'GitHub user not found.', unavailable: 'GitHub data is temporarily unavailable. Try again.',
    retry: 'Retry', invalid: 'Choose a valid start and end date.', summary: 'Contribution journey',
    total: 'Public contributions', active: 'Active days', streak: 'Best streak', repos: 'Repositories',
    journey: 'Activity over time', highlights: 'First & latest contributions', projects: 'Top repositories',
    collaborators: 'Top 3 collaborators', empty: 'No public contributions in this period.',
    emptyCollaborators: 'No collaborators found in the public threads checked.',
    partial: 'GitHub returned partial results. These figures cover the records retrieved.',
    partialCollaboration: 'Some thread activity could not be retrieved.',
    source: 'Source: public GitHub activity in the DevStats repository set.',
    dates: 'Dates in UTC', scope: (count: number) => count + ' repositories tracked',
    time: (from: string | null, to: string) => from ? from + ' – ' + to : 'Through ' + to,
    sample: (checked: number, sampled: number, total: number) => checked + ' of ' + sampled + ' recent threads checked · ' + total + ' authored in this period',
    methods: 'Ranked by distinct PRs and issues with a public comment or review.',
    threads: (n: number) => n + (n === 1 ? ' shared thread' : ' shared threads'),
    commit: 'Commits', pr: 'PRs opened', issue: 'Issues opened',
  },
  zh: {
    title: '贡献卡片', year: '2026 年度回顾', all: 'ALL TIME', custom: '自定义', period: '统计时间',
    from: '开始日期', to: '结束日期', apply: '应用', close: '关闭', save: '保存图片', copy: '复制链接',
    saving: '正在生成 PNG…', saved: 'PNG 已下载', copied: '链接已复制', exportError: '未能保存图片，请重试。',
    copyError: '请复制已选中的链接', loading: '正在读取 GitHub 公开贡献…',
    missing: '未找到该 GitHub 用户。', unavailable: '暂时无法获取 GitHub 数据，请重试。',
    retry: '重试', invalid: '请选择有效的起止日期。', summary: '贡献旅程',
    total: '公开贡献', active: '活跃天数', streak: '最长连续天数', repos: '参与仓库',
    journey: '贡献节奏', highlights: '首条与最近贡献', projects: '贡献最多的仓库',
    collaborators: 'Top 3 协作者', empty: '这个时间段没有公开贡献。',
    emptyCollaborators: '已核对的公开讨论中未找到协作者。',
    partial: 'GitHub 返回的数据不完整，图表仅统计已取得的记录。',
    partialCollaboration: '部分讨论的互动记录未能获取。',
    source: '数据来自 DevStats 统计范围内的 GitHub 公开贡献。',
    dates: '日期按 UTC', scope: (count: number) => '统计范围 ' + count + ' 个仓库',
    time: (from: string | null, to: string) => from ? from + ' 至 ' + to : '截至 ' + to,
    sample: (checked: number, sampled: number, total: number) => '已核对最近 ' + sampled + ' 条中的 ' + checked + ' 条 · 期间共发起 ' + total + ' 条',
    methods: '按对方评论或审阅过的不同 PR 与 Issue 数量排名。',
    threads: (n: number) => n + ' 条共同讨论',
    commit: '提交', pr: '发起 PR', issue: '发起 Issue',
  },
};

type CardLabels = typeof labels.en;

function chartLabel(value: string, unit: CardData['chart']['unit'], locale: string, wide: boolean) {
  if (unit === 'day') return wide ? value : value.slice(-2);
  if (unit !== 'month') return value;
  return new Intl.DateTimeFormat(locale, { month: 'short', ...(wide ? { year: 'numeric' } : {}), timeZone: 'UTC' })
    .format(new Date(value + '-01T00:00:00Z'));
}

function JourneyChart({ chart, text, locale }: { chart: CardData['chart']; text: CardLabels; locale: string }) {
  const max = Math.max(1, ...chart.buckets.map(sum));
  const labelEvery = Math.ceil(chart.buckets.length / 12);
  return (
    <section className="cc-journey">
      <h4>{text.journey}</h4>
      <div className="cc-chart" role="list" aria-label={text.journey}>
        {chart.buckets.map((point, index) => {
          const accessible = [chartLabel(point.key, chart.unit, locale, true), ...kinds.map((kind) => text[kind] + ' ' + point[kind])].join(' · ');
          return (
            <div className="cc-column" title={accessible} role="listitem" aria-label={accessible} key={point.key}>
              <div className="cc-track" aria-hidden="true">
                {kinds.map((kind) => <i key={kind} data-kind={kind} style={{ height: (100 * point[kind] / max) + '%' }} />)}
              </div>
              <span aria-hidden="true">{index % labelEvery === 0 ? chartLabel(point.key, chart.unit, locale, false) : ''}</span>
            </div>
          );
        })}
      </div>
      <div className="cc-legend">
        {kinds.map((kind) => <div key={kind}><i data-kind={kind} /><span>{text[kind]}</span></div>)}
      </div>
    </section>
  );
}

function CardFaces({ card, period, locale, text }: { card: CardData; period: Period; locale: string; text: CardLabels }) {
  const title = period === '2026' ? text.year : period === 'all' ? text.all : text.summary;
  const format = new Intl.NumberFormat(locale);
  const metrics = [[text.total, card.total], [text.active, card.activeDays], [text.streak, card.longestStreak], [text.repos, card.repoCount]] as const;
  const milestones = [card.first, card.latest].filter((item): item is Activity => Boolean(item));
  return (
    <>
      <article className="cc-face cc-front" aria-label={text.summary}>
        <div className="cc-front-hero">
          <img className="cc-art" src="/devstats-spark-journey.webp" alt="" />
          <div className="cc-hero-text">
            <div className="cc-brand"><Sparkles size={16} aria-hidden="true" /> Astron DevStats</div>
            <div className="cc-edition">{title}</div>
          </div>
          <div className="cc-identity">
            <img className="cc-avatar" src={card.profile.avatar || fallbackAvatar} crossOrigin="anonymous" alt=""
              onError={(event) => { if (event.currentTarget.src !== fallbackAvatar) event.currentTarget.src = fallbackAvatar; }} />
            <div>
              <h3 title={card.profile.name}>{card.profile.name}</h3>
              <span>@{card.profile.login}</span>
            </div>
          </div>
        </div>
        <div className="cc-front-body">
          <p className="cc-period-caption">{text.time(card.from, card.to)} · {text.dates}</p>
          <dl className="cc-metrics">
            {metrics.map(([label, count]) => (
              <div key={label}><dt>{label}</dt><dd>{format.format(count)}</dd></div>
            ))}
          </dl>
          {card.total > 0
            ? <JourneyChart chart={card.chart} text={text} locale={locale} />
            : <p className="cc-empty">{text.empty}</p>}
          <footer className="cc-footer">{text.scope(card.scopeCount)} · awesome-astron-workflow.dev</footer>
        </div>
      </article>

      <article className="cc-face cc-back" aria-label={text.highlights}>
        <div className="cc-back-heading">
          <div className="cc-brand"><Sparkles size={16} aria-hidden="true" /> Astron DevStats</div>
          <span>@{card.profile.login}</span>
        </div>
        <section className="cc-breakdown">
          <div className="cc-mix" aria-hidden="true">
            {kinds.map((kind) => card.counts[kind] > 0 && <i data-kind={kind} style={{ flexGrow: card.counts[kind] }} key={kind} />)}
          </div>
          <div className="cc-legend">
            {kinds.map((kind) => <div key={kind}><i data-kind={kind} /><span>{text[kind]}</span><strong>{format.format(card.counts[kind])}</strong></div>)}
          </div>
        </section>
        <section className="cc-section">
          <h4>{text.highlights}</h4>
          {milestones.length ? <ul className="cc-timeline">
            {milestones.map((item) => <li key={item.url}>
              <a href={item.url} target="_blank" rel="noreferrer">
                <span className="cc-row-sub"><time>{item.date}</time> · {item.repo}</span>
                <span className="cc-row-title">{item.title || text[item.kind]} <ArrowUpRight size={11} /></span>
              </a>
            </li>)}
          </ul> : <p className="cc-empty">{text.empty}</p>}
        </section>
        {card.topRepos.length > 0 && <section className="cc-section">
          <h4>{text.projects}</h4>
          <ul className="cc-repos">
            {card.topRepos.map(({ repo, count }) => (
              <li key={repo}>
                <a href={'https://github.com/' + repo} target="_blank" rel="noreferrer" title={repo}>{repo}</a>
                <div className="cc-repo-bar" aria-hidden="true"><i style={{ width: (100 * count / card.topRepos[0].count) + '%' }} /></div>
                <strong>{format.format(count)}</strong>
              </li>
            ))}
          </ul>
        </section>}
        <section className="cc-section cc-collaborators">
          <h4>{text.collaborators}</h4>
          {card.collaborators.top.length ? <ol>
            {card.collaborators.top.map(({ login, threads }, index) => (
              <li key={login}>
                <span className="cc-rank">{index + 1}</span>
                <a href={'https://github.com/' + login} target="_blank" rel="noreferrer">@{login}</a>
                <span>{text.threads(threads)}</span>
              </li>
            ))}
          </ol> : <p className="cc-empty">{text.emptyCollaborators}</p>}
          <p className="cc-method">{text.sample(card.collaborators.checked, card.collaborators.sampled, card.collaborators.total)}<br />{text.methods}</p>
        </section>
        <footer className="cc-footer">
          {text.source}
          {!card.collaborators.complete && <><br />{text.partialCollaboration}</>}
          {!card.complete && <><br />{text.partial}</>}
        </footer>
      </article>
    </>
  );
}

async function downloadFaces(container: HTMLDivElement, login: string, period: Period, from: string, to: string) {
  await document.fonts.ready;
  await Promise.all([...container.querySelectorAll('img')].map((image) => image.decode().catch(() => undefined)));
  const { toCanvas } = await import('html-to-image');
  const nodes = [...container.children];
  const images = await Promise.all(nodes.map((node) => toCanvas(node as HTMLElement, { pixelRatio: 3 })));
  const margin = 52;
  const canvas = document.createElement('canvas');
  canvas.width = images.reduce((total, image) => total + image.width, margin * 3);
  canvas.height = Math.max(...images.map((image) => image.height)) + margin * 2;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.fillStyle = '#120d1e';
  context.fillRect(0, 0, canvas.width, canvas.height);
  let x = margin;
  for (const image of images) {
    context.drawImage(image, x, margin);
    x += image.width + margin;
  }
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error('PNG unavailable')), 'image/png');
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'astron-devstats-' + login + '-' + (period === 'custom' ? from + '_' + to : period) + '.png';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

type CardState =
  | { key: string; data: CardData }
  | { key: string; error: 'missing' | 'unavailable' | 'invalid' };

function CardDialog({ login }: { login: string }) {
  const { language } = useLanguage();
  const locale = language === 'zh-CN' ? 'zh-CN' : 'en-US';
  const text = labels[language === 'zh-CN' ? 'zh' : 'en'];
  const [params, setParams] = useSearchParams();
  const selected = params.get('period');
  const period = selected === 'all' || selected === 'custom' ? selected : '2026';
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const [draftFrom, setDraftFrom] = useState(from || '2026-01-01');
  const [draftTo, setDraftTo] = useState(to || utcToday());
  const [state, setState] = useState<CardState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  const [showShare, setShowShare] = useState(false);
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const shareRef = useRef<HTMLInputElement>(null);
  const cardQuery = new URLSearchParams({ login, period });
  if (period === 'custom') {
    cardQuery.set('from', from);
    cardQuery.set('to', to);
  }
  const query = cardQuery.toString();
  const key = query + '&attempt=' + attempt;
  const current = state?.key === key ? state : null;
  const card = current && 'data' in current ? current.data : null;
  const error = current && 'error' in current ? current.error : null;
  const validDraft = draftFrom && draftTo && draftFrom <= draftTo && draftTo <= utcToday();
  const [choosingCustom, setChoosingCustom] = useState(period === 'custom');

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => { node?.close(); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort('timeout'), 40_000);
    fetch('/api/github/contributor-card?' + query, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) {
        const error = response.status === 404 ? 'missing' : response.status === 400 ? 'invalid' : 'unavailable';
        setState({ key, error });
      } else {
        const data = await response.json();
        if (!controller.signal.aborted) setState({ key, data });
      }
    }).catch(() => {
      if (controller.signal.reason !== 'closed') setState({ key, error: 'unavailable' });
    }).finally(() => window.clearTimeout(timer));
    return () => {
      controller.abort('closed');
      window.clearTimeout(timer);
    };
  }, [key, query]);

  useEffect(() => {
    if (showShare) shareRef.current?.select();
  }, [showShare]);

  function close() {
    const next = new URLSearchParams(params);
    for (const field of ['contributor', 'period', 'from', 'to']) next.delete(field);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  function changePeriod(nextPeriod: Period) {
    setNotice('');
    setShowShare(false);
    setChoosingCustom(nextPeriod === 'custom');
    const next = new URLSearchParams(params);
    next.set('period', nextPeriod);
    next.delete('from');
    next.delete('to');
    if (nextPeriod === 'custom') {
      next.set('from', draftFrom);
      next.set('to', draftTo);
    }
    setParams(next, { replace: true, preventScrollReset: true });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNotice(text.copied);
    } catch {
      setShowShare(true);
      setNotice(text.copyError);
    }
  }

  async function save() {
    if (!exportRef.current) return;
    setSaving(true);
    setNotice('');
    try {
      await downloadFaces(exportRef.current, login, period, from, to);
      setNotice(text.saved);
    } catch {
      setNotice(text.exportError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog className="cc-dialog" ref={dialog} aria-labelledby="cc-title" onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="cc-dialog-content">
        <header className="cc-dialog-head">
          <div><span className="cc-dialog-login">@{login}</span><h2 id="cc-title">{text.title}</h2></div>
          <button className="cc-close" type="button" onClick={close} aria-label={text.close}><X size={20} aria-hidden="true" /></button>
        </header>
        <div className="cc-controls">
          <div className="cc-periods" role="group" aria-label={text.period}>
            <button type="button" aria-pressed={!choosingCustom && period === '2026'} onClick={() => changePeriod('2026')}>{text.year}</button>
            <button type="button" aria-pressed={!choosingCustom && period === 'all'} onClick={() => changePeriod('all')}>{text.all}</button>
            <button type="button" aria-pressed={choosingCustom} onClick={() => setChoosingCustom(true)}><CalendarDays size={14} />{text.custom}</button>
          </div>
          <div className="cc-actions">
            <button type="button" onClick={copyLink} disabled={!card}><Link2 size={16} />{text.copy}</button>
            <button type="button" className="cc-save" onClick={save} disabled={!card || saving}>
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}{saving ? text.saving : text.save}
            </button>
          </div>
        </div>
        {choosingCustom && <form className="cc-dates" onSubmit={(event) => {
          event.preventDefault();
          if (validDraft) changePeriod('custom');
          else setNotice(text.invalid);
        }}>
          <label>{text.from}<input aria-label={text.from} type="date" required value={draftFrom} max={draftTo || utcToday()} onChange={(event) => setDraftFrom(event.target.value)} /></label>
          <label>{text.to}<input aria-label={text.to} type="date" required value={draftTo} min={draftFrom || undefined} max={utcToday()} onChange={(event) => setDraftTo(event.target.value)} /></label>
          <button type="submit" disabled={!validDraft}>{text.apply}</button>
        </form>}
        {showShare && <input ref={shareRef} aria-label={text.copy} className="cc-share-input" value={window.location.href} readOnly />}
        {notice && <p className="cc-notice" role="status">{notice}</p>}
        {!card && !error && <div className="cc-feedback" role="status"><Loader2 size={20} className="animate-spin" />{text.loading}</div>}
        {error && <div className="cc-feedback" role="alert">{text[error]}
          {error === 'unavailable' && <button type="button" onClick={() => setAttempt((value) => value + 1)}>{text.retry}</button>}
        </div>}
        {card && <>
          {!card.complete && <p className="cc-notice" role="status">{text.partial}</p>}
          <div className="cc-faces"><CardFaces card={card} period={period} locale={locale} text={text} /></div>
          <div className="cc-print" aria-hidden="true" ref={(node) => {
            exportRef.current = node;
            if (node) node.inert = true;
          }}>
            <CardFaces card={card} period={period} locale={locale} text={text} />
          </div>
        </>}
      </div>
    </dialog>
  );
}

export default function ContributorCard() {
  const [params] = useSearchParams();
  const login = contributorLogin(params.get('contributor') || '');
  return isContributorLogin(login) ? <CardDialog key={login} login={login} /> : null;
}
