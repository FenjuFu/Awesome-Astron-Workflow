import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, CalendarDays, Download, Link2, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { contributorLogin, isContributorLogin } from '../utils/githubUsername';
import { countLabel, discussionCounts, normalizeHfLogin, sparkText, validHfLogin, type SparkEcosystemData } from '../utils/sparkEcosystem';
import { SparkEcosystemProjects, SparkEcosystemSignals } from './SparkEcosystemCard';
import RecapLetter from './RecapLetter';
import DevStatsShare from './DevStatsShare';
import { renderContributorPng, renderHuggingFacePng, renderRecapPoster } from './contributorCardPng';
import { downloadDevStatsPng } from '../utils/devstatsShare';
import { devstatsTheme } from '../utils/devstatsTheme';
import { activeContributionBuckets, buildContributorRecap, contributionBucketTotal, recapEdition, recapHighlights, recapInitials, sparkProjectMonths, type RecapPoster } from '../utils/contributorRecap';
import { SparkProjectSubmission, SparkWikiCaseList, VerifiedSparkProjectList } from './SparkProjectSubmission';
import { mergeSparkWikiCases, sparkProjectEndpoint, type SparkWikiCase, type VerifiedSparkProject } from '../utils/sparkProjects';
import './ContributorCard.css';

type Period = '2026' | 'all' | 'custom';
type Kind = 'commit' | 'pr' | 'issue';
type Counts = Record<Kind, number>;
type Point = Counts & { key: string };
type Activity = { kind: Kind; repo: string; date: string; title: string; url: string };
export type CardData = {
  profile: { login: string; name: string; avatar: string };
  from: string | null;
  to: string;
  complete: boolean;
  wikiCases?: SparkWikiCase[];
  observedAt?: string;
  scopeCount: number;
  ecosystems: { astron: boolean; spark: boolean };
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
    top: { login: string; threads: number; score: number; repoCount: number; evidence: { repo: string; number: string; url: string }[] }[];
    coveredRepos: number;
    scopeRepos: number;
    coveredActiveRepos: number;
    activeRepos: number;
    earliestCutoff: string | null;
    latestCutoff: string | null;
  };
};

const kinds: Kind[] = ['commit', 'pr', 'issue'];
const paperGlazeAlpha = Math.round(255 * (1 - devstatsTheme.paperTexture.opacity)).toString(16).padStart(2, '0');
const cardColors = {
  '--cc-ink': devstatsTheme.ink,
  '--cc-muted': devstatsTheme.muted,
  '--cc-plum': devstatsTheme.violet,
  '--cc-board': devstatsTheme.board,
  '--cc-cream': devstatsTheme.cream,
  '--cc-layer': devstatsTheme.layer,
  '--cc-lilac': devstatsTheme.lavender,
  '--cc-rose': devstatsTheme.pink,
  '--cc-rule': devstatsTheme.rule,
  '--cc-frame': devstatsTheme.frame,
  '--cc-frame-soft': devstatsTheme.frame + '7d',
  '--cc-grid-line': devstatsTheme.frame + '55',
  '--cc-rose-ink': devstatsTheme.roseInk,
  '--cc-berry': devstatsTheme.berry,
  '--cc-verified': devstatsTheme.sparkSignals.discussion,
  '--cc-shadow': devstatsTheme.shadow,
  '--cc-overlay-shadow': devstatsTheme.ink + '55',
  '--cc-sheet': devstatsTheme.paper,
  '--cc-paper-glaze': 'linear-gradient(to bottom right, ' + devstatsTheme.paperTexture.stops
    .map(([position, color]) => color + paperGlazeAlpha + ' ' + position * 100 + '%').join(', ') + ')',
  '--commit': devstatsTheme.activity.commit,
  '--pr': devstatsTheme.activity.pr,
  '--issue': devstatsTheme.activity.issue,
} as CSSProperties;
const utcToday = () => new Date().toISOString().slice(0, 10);

const labels = {
  en: {
    title: 'Contribution card', year: '2026 in review', all: 'ALL TIME', custom: 'Custom', period: 'Time range',
    switchAccounts: 'Switch card accounts', githubAccount: 'GitHub username',
    openGitHub: 'View GitHub card', openHf: 'View HF card', openCombined: 'View combined card',
    from: 'From', to: 'To', apply: 'Apply', close: 'Close', save: 'Save recap as PNG', copy: 'Copy link',
    refresh: 'Refresh data', refreshing: 'Fetching live data…', checkedAt: 'Last successful pull',
    annualRole: '2026 open-source role', periodRole: 'Open-source role', details: 'View contribution details',
    savePoster: 'Save portrait PNG', posterSaved: 'Portrait downloaded',
    saving: 'Creating PNG…', saved: 'PNG downloaded', copied: 'Link copied', exportError: 'The image could not be saved. Try again.',
    copyError: 'Copy the selected link', loading: 'Gathering public GitHub activity…',
    missing: 'GitHub user not found.', unavailable: 'GitHub data is temporarily unavailable. Try again.',
    retry: 'Retry', invalid: 'Choose a valid start and end date.', summary: 'Contribution journey',
    total: 'Tracked GitHub contributions', active: 'Active days', streak: 'Best streak', repos: 'Tracked repositories',
    journey: 'Activity over time', highlights: 'First & latest contributions', projects: 'Top repositories',
    collaborators: 'Top 3 collaborators', empty: 'No contributions found for this recap period.',
    sparkSource: 'Source: verified Spark projects, public contributions and recorded Wiki cases.',
    tryAll: 'Try All Time for a wider view.',
    partial: 'GitHub returned partial results. These figures cover the records retrieved.',
    dates: 'Dates in UTC', scope: (count: number) => count + ' repositories tracked',
    time: (from: string | null, to: string) => from ? from + ' – ' + to : 'Through ' + to,
    collaborationScope: (covered: number, scope: number, cutoff: string) => 'Galaxy records · ' + covered + '/' + scope + ' DevStats repositories' + (cutoff ? ' · through ' + cutoff + ' UTC' : ''),
    collaborationActive: (covered: number, active: number) => covered + '/' + active + ' of your contribution repositories',
    methods: 'Direct author–participant activity. Close/merge = 2 points. Comments, reviews and code = 1.',
    collaborationEvidence: 'See collaboration evidence',
    threads: (n: number) => n + (n === 1 ? ' shared PR/issue' : ' shared PRs/issues'),
    points: (n: number) => n + ' pts',
    commit: 'Commits', pr: 'PRs opened', issue: 'Issues opened',
  },
  zh: {
    title: '贡献卡片', year: '2026 年度回顾', all: 'ALL TIME', custom: '自定义', period: '统计时间',
    switchAccounts: '切换卡片账号', githubAccount: 'GitHub 用户名',
    openGitHub: '查看 GitHub 卡片', openHf: '查看 HF 卡片', openCombined: '合并查看',
    from: '开始日期', to: '结束日期', apply: '应用', close: '关闭', save: '保存贡献长图', copy: '复制链接',
    refresh: '重新拉取数据', refreshing: '正在实时拉取…', checkedAt: '最近成功拉取',
    annualRole: '2026 开源年度角色', periodRole: '开源角色', details: '查看贡献详情',
    savePoster: '保存竖版海报', posterSaved: '海报已下载',
    saving: '正在生成 PNG…', saved: 'PNG 已下载', copied: '链接已复制', exportError: '未能保存图片，请重试。',
    copyError: '请复制已选中的链接', loading: '正在读取 GitHub 公开贡献…',
    missing: '未找到该 GitHub 用户。', unavailable: '暂时无法获取 GitHub 数据，请重试。',
    retry: '重试', invalid: '请选择有效的起止日期。', summary: '贡献旅程',
    total: '追踪仓库 GitHub 贡献', active: '活跃天数', streak: '最长连续天数', repos: '参与追踪仓库',
    journey: '贡献节奏', highlights: '首条与最近贡献', projects: '贡献最多的仓库',
    collaborators: 'Top 3 协作者', empty: '这段时间暂无可展示的回顾记录。',
    sparkSource: '数据来自已核验的 Spark 项目、公开贡献和 Wiki 收录案例。',
    tryAll: '可切换到 ALL TIME 查看更早的记录。',
    partial: 'GitHub 返回的数据不完整，图表仅统计已取得的记录。',
    dates: '日期按 UTC', scope: (count: number) => '统计范围 ' + count + ' 个仓库',
    time: (from: string | null, to: string) => from ? from + ' 至 ' + to : '截至 ' + to,
    collaborationScope: (covered: number, scope: number, cutoff: string) => 'Galaxy 账本覆盖 ' + covered + '/' + scope + ' 个 DevStats 仓库' + (cutoff ? ' · 截至 ' + cutoff + ' UTC' : ''),
    collaborationActive: (covered: number, active: number) => '其中覆盖你的 ' + covered + '/' + active + ' 个参与仓库',
    methods: '按主题作者与参与者的直接互动计分。关闭或合并计 2 分，评论、审阅和代码计 1 分。',
    collaborationEvidence: '查看协作证据',
    threads: (n: number) => n + ' 条共同 PR / Issue',
    points: (n: number) => n + ' 分',
    commit: '提交', pr: '发起 PR', issue: '发起 Issue',
  },
};

export type CardLabels = typeof labels.en;

function chartLabel(value: string, unit: CardData['chart']['unit'], locale: string, wide: boolean) {
  if (unit === 'day') return wide ? value : value.slice(-2);
  if (unit !== 'month') return value;
  return new Intl.DateTimeFormat(locale, { month: 'short', ...(wide ? { year: 'numeric' } : {}), timeZone: 'UTC' })
    .format(new Date(value + '-01T00:00:00Z'));
}

function JourneyChart({ chart, text, locale }: { chart: CardData['chart']; text: CardLabels; locale: string }) {
  const buckets = activeContributionBuckets(chart);
  if (!buckets.length) return null;
  const activeKinds = kinds.filter((kind) => buckets.some((point) => point[kind] > 0));
  const max = Math.max(...buckets.map(contributionBucketTotal));
  const labelEvery = Math.ceil(buckets.length / 12);
  const showCounts = chart.unit === 'month' && chart.buckets.length <= 12;
  const format = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const activeMonths = buckets.length;
  const activeMonthLabel = locale === 'zh-CN' ? '活跃 ' + activeMonths + ' 个月'
    : activeMonths + ' active ' + (activeMonths === 1 ? 'month' : 'months');
  return (
    <section className="cc-journey">
      <div className="cc-journey-title">
        <h4>{text.journey}</h4>
        {showCounts && <span>{activeMonthLabel}</span>}
      </div>
      <div className="cc-chart" role="list" aria-label={text.journey}>
        {buckets.map((point, index) => {
          const accessible = [chartLabel(point.key, chart.unit, locale, true), ...activeKinds.filter((kind) => point[kind] > 0)
            .map((kind) => text[kind] + ' ' + point[kind])].join(' · ');
          const count = contributionBucketTotal(point);
          return (
            <div className="cc-column" title={accessible} role="listitem" aria-label={accessible} key={point.key}>
              {showCounts && <span className="cc-chart-count" data-peak={count === max} aria-hidden="true">{format.format(count)}</span>}
              <div className="cc-track" aria-hidden="true">
                {activeKinds.map((kind) => point[kind] > 0 && <i key={kind} data-kind={kind} style={{ height: (100 * point[kind] / max) + '%' }} />)}
              </div>
              <span aria-hidden="true">{index % labelEvery === 0 ? chartLabel(point.key, chart.unit, locale, false) : ''}</span>
            </div>
          );
        })}
      </div>
      <div className="cc-legend">
        {activeKinds.map((kind) => <div key={kind}><i data-kind={kind} /><span>{text[kind]}</span></div>)}
      </div>
    </section>
  );
}

type Recap = ReturnType<typeof buildContributorRecap>;

function CardArtwork({ src }: { src: string }) {
  const [failed, setFailed] = useState('');
  return <div className="cc-artwork" aria-hidden="true">
    <div className="cc-art-frame">
      {failed !== src && <img className="cc-art" src={src} alt="" decoding="async" fetchPriority="high" onError={() => setFailed(src)} />}
    </div>
  </div>;
}

function CardAvatar({ login, name, src, crossOrigin }: { login: string; name: string; src?: string | null; crossOrigin?: 'anonymous' }) {
  const [failed, setFailed] = useState<string | null>(null);
  return <div className="cc-avatar" aria-hidden="true">
    <strong>{recapInitials(name, login)}</strong>
    {src && failed !== src && <img src={src} crossOrigin={crossOrigin} alt="" decoding="async" onError={() => setFailed(src)} />}
  </div>;
}

function CardStory({ poster, locale, text, saving, posterBusy, notice, onDetails, onSave }: {
  poster: RecapPoster; locale: string; text: CardLabels; saving: boolean; posterBusy: boolean;
  notice: string; onDetails: () => void; onSave: () => void;
}) {
  const format = new Intl.NumberFormat(locale);
  return <section className="cc-story" aria-label={poster.label}>
    <CardArtwork src={poster.art} />
    <div className="cc-story-main">
      <div className="cc-story-identity">
        <CardAvatar login={poster.login} name={poster.name} src={poster.avatar} />
        <div className="cc-identity-labels">
          <strong>{poster.name}</strong>
          <span>{poster.brand} · @{poster.login}</span>
          <small>{poster.date}</small>
        </div>
      </div>
      <div className="cc-story-role">
        <span>{poster.label}</span>
        <h3>{poster.role}</h3>
        <p>{poster.evidence}</p>
      </div>
      {poster.metrics.length > 0 && <dl className="cc-story-stats">
        {poster.metrics.map(({ label, value }) => <div key={label}>
          <dt>{label}</dt><dd>{format.format(value)}</dd>
        </div>)}
      </dl>}
    </div>
    <div className="cc-story-actions">
      <button className="cc-save-poster" type="button" onClick={onSave} disabled={saving}>
        {posterBusy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
        {posterBusy ? text.saving : text.savePoster}
      </button>
      <button type="button" onClick={onDetails}>{text.details}<ArrowDown size={16} aria-hidden="true" /></button>
      {notice && <p role="status">{notice}</p>}
    </div>
  </section>;
}

function RecapSummary({ recap }: { recap: Recap }) {
  if (!recap.persona && !recap.traits.length) return null;
  return <section className="cc-recap" aria-label={recap.labels.persona}>
    {recap.persona && <>
      <h4><Sparkles size={14} aria-hidden="true" />{recap.labels.persona}</h4>
      <div className="cc-persona-name">{recap.persona.name}</div>
      <p className="cc-persona-proof">{recap.persona.evidence}</p>
    </>}
    {recap.traits.length > 0 && <>
      <h5>{recap.labels.traits}</h5>
      <dl className="cc-traits">
        {recap.traits.map((trait) => <div key={trait.name}>
          <dt>{trait.name}</dt><dd>{trait.evidence}</dd>
        </div>)}
      </dl>
    </>}
  </section>;
}

function RecapKeywords({ recap, year }: { recap: Recap; year: boolean }) {
  if (!recap.keywords.length) return null;
  return <section className="cc-section cc-keywords">
    <h4>{year ? recap.labels.yearKeywords : recap.labels.keywords}</h4>
    <ul>{recap.keywords.map((keyword) => <li key={keyword}>{keyword}</li>)}</ul>
  </section>;
}

function SparkProgress({ recap, locale, showChart }: { recap: Recap; locale: string; showChart: boolean }) {
  const { records, repositoryCount } = recap.projectProgress;
  if (!repositoryCount && !recap.wikiCaseCount) return null;
  const months = showChart ? sparkProjectMonths(records) : [];
  const peak = Math.max(1, ...months.map(({ count }) => count));
  const date = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' });
  const number = new Intl.NumberFormat(locale);
  return <section className="cc-spark-progress" aria-label={repositoryCount ? recap.labels.sparkProjects : recap.labels.wikiCases}>
    <dl className="cc-metrics">
      {records.length > 0 && <div><dt>{recap.labels.mergedSparkPrs}</dt><dd>{number.format(records.length)}</dd></div>}
      {repositoryCount > 0 && <div><dt>{recap.labels.sparkProjects}</dt><dd>{number.format(repositoryCount)}</dd></div>}
      {recap.wikiCaseCount > 0 && <div><dt>{recap.labels.wikiCases}</dt><dd>{number.format(recap.wikiCaseCount)}</dd></div>}
    </dl>
    {months.length > 0 && <div className="cc-project-rhythm">
      <h4>{recap.labels.sparkActivity}</h4>
      <ul>
        {months.map(({ month, count }) => <li key={month}>
          <time dateTime={month}>{date.format(new Date(month + '-01T00:00:00Z'))}</time>
          <span className="cc-project-bar" aria-hidden="true"><i style={{ width: (100 * count / peak) + '%' }} /></span>
          <strong>{number.format(count)}</strong>
        </li>)}
      </ul>
    </div>}
  </section>;
}

function CardFaces({ card, period, locale, text, spark, projects, wikiCases, projectsPartial, projectsLoading, brand }: {
  card: CardData; period: Period; locale: string; text: CardLabels; spark: SparkEcosystemData | null;
  projects: VerifiedSparkProject[]; wikiCases: SparkWikiCase[]; projectsPartial: boolean; projectsLoading: boolean; brand: string;
}) {
  const title = period === '2026' ? text.year : period === 'all' ? text.all : text.summary;
  const format = new Intl.NumberFormat(locale);
  const recap = buildContributorRecap(card, spark, locale, projects, wikiCases);
  const tracked = card.total > 0;
  const hasSparkCases = projects.length > 0 || wikiCases.length > 0;
  const projectsOnly = !tracked && hasSparkCases;
  const verifiedProjects = <VerifiedSparkProjectList projects={projects} zh={locale === 'zh-CN'} partial={projectsPartial} loading={projectsLoading} />;
  const caseList = <SparkWikiCaseList cases={wikiCases} zh={locale === 'zh-CN'} />;
  const metrics = ([[text.total, card.total], [text.active, card.activeDays], [text.streak, card.longestStreak], [text.repos, card.repoCount]] as const)
    .filter(([, count]) => count > 0);
  const activityKinds = kinds.filter((kind) => card.counts[kind] > 0);
  const topRepos = card.topRepos.filter(({ count }) => count > 0);
  const collaborators = card.collaborators.top.filter(({ threads, score }) => threads > 0 || score > 0);
  const milestones = [card.first, card.latest].filter((item): item is Activity => Boolean(item));
  return (
    <>
      <article className="cc-face cc-front" aria-label={text.summary}>
        <div className="cc-front-hero">
          <CardArtwork src={recap.art} />
          <div className="cc-hero-text">
            <div className="cc-brand"><Sparkles size={16} aria-hidden="true" />{brand}</div>
            <div className="cc-edition">{recapEdition(title, period === '2026', locale).map((line) => <span key={line}>{line}</span>)}</div>
          </div>
          <div className="cc-identity">
            <CardAvatar login={card.profile.login} name={card.profile.name} src={card.profile.avatar} crossOrigin="anonymous" />
            <div className="cc-identity-labels">
              <h3 title={card.profile.name}>{card.profile.name}</h3>
              <span>@{card.profile.login}</span>
            </div>
          </div>
        </div>
        <div className="cc-front-body">
          <p className="cc-period-caption">{text.time(card.from, card.to)} · {text.dates}</p>
          <RecapSummary recap={recap} />
          {projectsOnly && <SparkProgress recap={recap} locale={locale} showChart />}
          {tracked && <dl className="cc-metrics">
            {metrics.map(([label, count]) => (
              <div key={label}><dt>{label}</dt><dd>{format.format(count)}</dd></div>
            ))}
          </dl>}
          {tracked && <JourneyChart chart={card.chart} text={text} locale={locale} />}
          {tracked && <SparkProgress recap={recap} locale={locale} showChart={false} />}
          {!tracked && !hasSparkCases && !spark && !recap.persona && !projectsLoading && !projectsPartial && card.complete &&
            <p className="cc-empty cc-empty-summary">{text.empty} {period !== 'all' && text.tryAll}</p>}
          {spark && <SparkEcosystemSignals data={spark} locale={locale} />}
          <footer className="cc-footer">{tracked ? text.scope(card.scopeCount) + ' · ' : ''}awesome-astron-workflow.dev</footer>
        </div>
      </article>

      <article className="cc-face cc-back" aria-label={text.highlights}>
        <div className="cc-back-heading">
          <div className="cc-brand"><Sparkles size={16} aria-hidden="true" />{brand}</div>
          <span>@{card.profile.login}</span>
        </div>
        {activityKinds.length > 0 && <section className="cc-breakdown">
          <div className="cc-mix" aria-hidden="true">
            {activityKinds.map((kind) => <i data-kind={kind} style={{ flexGrow: card.counts[kind] }} key={kind} />)}
          </div>
          <div className="cc-legend">
            {activityKinds.map((kind) => <div key={kind}><i data-kind={kind} /><span>{text[kind]}</span><strong>{format.format(card.counts[kind])}</strong></div>)}
          </div>
        </section>}
        {milestones.length > 0 && <section className="cc-section">
          <h4>{text.highlights}</h4>
          <ul className="cc-timeline">
            {milestones.map((item) => <li key={item.url}>
              <a href={item.url} target="_blank" rel="noreferrer">
                <span className="cc-row-sub"><time>{item.date}</time> · {item.repo}</span>
                <span className="cc-row-title">{item.title || text[item.kind]} <ArrowUpRight size={11} /></span>
              </a>
            </li>)}
          </ul>
        </section>}
        {topRepos.length > 0 && <section className="cc-section">
          <h4>{text.projects}</h4>
          <ul className="cc-repos">
            {topRepos.map(({ repo, count }) => (
              <li key={repo}>
                <a href={'https://github.com/' + repo} target="_blank" rel="noreferrer" title={repo}>{repo}</a>
                <div className="cc-repo-bar" aria-hidden="true"><i style={{ width: (100 * count / topRepos[0].count) + '%' }} /></div>
                <strong>{format.format(count)}</strong>
              </li>
            ))}
          </ul>
        </section>}
        {collaborators.length > 0 && <section className="cc-section cc-collaborators">
          <h4>{text.collaborators}</h4>
          <ol>
            {collaborators.map(({ login, threads, score }, index) => (
              <li key={login}>
                <span className="cc-rank">{index + 1}</span>
                <a href={'https://github.com/' + login} target="_blank" rel="noreferrer">@{login}</a>
                <span>{[threads > 0 ? text.threads(threads) : '', score > 0 ? text.points(score) : ''].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ol>
          <p className="cc-method">
            {text.collaborationScope(card.collaborators.coveredRepos, card.collaborators.scopeRepos, card.collaborators.earliestCutoff ?? '')}
            {card.collaborators.activeRepos > 0 && <> · {text.collaborationActive(card.collaborators.coveredActiveRepos, card.collaborators.activeRepos)}</>}
            <br />{text.methods} <a href="/galaxy#galaxy-openrank-method" target="_blank" rel="noreferrer">Galaxy OpenRank ↗</a>
          </p>
          {collaborators.some((person) => person.evidence.length > 0) && <details className="cc-evidence">
            <summary>{text.collaborationEvidence}</summary>
            {collaborators.filter((person) => person.evidence.length > 0).map((person) => <div key={person.login}>
              <strong>@{person.login}</strong>{person.evidence.map((item) => <a key={item.url} href={item.url} target="_blank" rel="noreferrer">
                {item.repo} #{item.number} ↗
              </a>)}
            </div>)}
          </details>}
        </section>}
        {projectsOnly && <>{caseList}{verifiedProjects}</>}
        <RecapKeywords recap={recap} year={period === '2026'} />
        {spark && <SparkEcosystemProjects data={spark} locale={locale} />}
        {!projectsOnly && <>{verifiedProjects}{caseList}</>}
        {(projectsOnly || !card.complete) && <footer className="cc-footer">
          {projectsOnly && text.sparkSource}
          {!card.complete && <>{projectsOnly && <br />}{text.partial}</>}
        </footer>}
      </article>
    </>
  );
}

function HuggingFaceCardFaces({ spark, title, locale, text, brand }: {
  spark: SparkEcosystemData; title: string; locale: string; text: CardLabels; brand: string;
}) {
  const hf = sparkText(locale);
  const recap = buildContributorRecap(null, spark, locale);
  const profile = 'https://huggingface.co/' + encodeURIComponent(spark.login);
  const discussionBreakdown = discussionCounts(spark, locale);
  return <>
    <article className="cc-face cc-front" aria-label={hf.cardTitle}>
      <div className="cc-front-hero">
        <CardArtwork src={recap.art} />
        <div className="cc-hero-text">
          <div className="cc-brand"><Sparkles size={16} aria-hidden="true" />{brand}</div>
          <div className="cc-edition">{recapEdition(title, title === text.year, locale).map((line) => <span key={line}>{line}</span>)}</div>
        </div>
        <div className="cc-identity">
          <CardAvatar login={spark.login} name={spark.name || spark.login} src={spark.avatar} />
          <div className="cc-identity-labels">
            <h3>{spark.name || spark.login}</h3>
            <span><a href={profile} target="_blank" rel="noreferrer">Hugging Face @{spark.login}</a></span>
          </div>
        </div>
      </div>
      <div className="cc-front-body">
        <p className="cc-period-caption">{text.time(spark.from, spark.to)} · {text.dates}</p>
        <RecapSummary recap={recap} />
        {recap.wikiCaseCount > 0 && <SparkProgress recap={recap} locale={locale} showChart={false} />}
        <SparkEcosystemSignals data={spark} locale={locale} showIdentity={false} />
        {discussionBreakdown.length > 0 && <dl className="cc-metrics">
          {discussionBreakdown.map((signal) => <div key={signal.label}>
            <dt>{signal.label}</dt><dd>{countLabel(signal, locale)}</dd>
          </div>)}
        </dl>}
        <footer className="cc-footer">awesome-astron-workflow.dev · Hugging Face</footer>
      </div>
    </article>
    <article className="cc-face cc-back" aria-label={hf.title}>
      <div className="cc-back-heading">
        <div className="cc-brand"><Sparkles size={16} aria-hidden="true" />{brand}</div>
        <span>@{spark.login}</span>
      </div>
      <RecapKeywords recap={recap} year={title === text.year} />
      <SparkEcosystemProjects data={spark} locale={locale} openDiscussions />
      <SparkWikiCaseList cases={spark.wikiCases ?? []} zh={locale === 'zh-CN'} />
      <footer className="cc-footer">{hf.coverage(spark.scopeCount)} · {text.dates}</footer>
    </article>
  </>;
}

function downloadCard(blob: Blob, brand: string, login: string, period: Period, from: string, to: string, poster = false) {
  const prefix = brand.toLowerCase().replace(' & ', '-').replace(' ', '-');
  const range = period === 'custom' ? from + '_' + to : period;
  downloadDevStatsPng(blob, prefix + '-' + login + '-' + range + (poster ? '-poster' : '') + '.png');
}

type CardState =
  | { key: string; data: CardData }
  | { key: string; error: 'missing' | 'unavailable' | 'invalid' };

type SparkState = { key: string; data: SparkEcosystemData } | { key: string; error: 'missing' | 'unavailable' | 'invalid' };

function CardAccountControls({ login, hfLogin, text, hfLabel, onSwitch }: {
  login: string; hfLogin: string; text: CardLabels; hfLabel: string; onSwitch: (github: string, hf: string) => void;
}) {
  const [draftGitHub, setDraftGitHub] = useState(login);
  const [draftHf, setDraftHf] = useState(hfLogin);
  const nextGitHub = contributorLogin(draftGitHub);
  const nextHf = normalizeHfLogin(draftHf);
  const validGitHub = isContributorLogin(nextGitHub);
  const validHf = validHfLogin(nextHf);

  return <fieldset className="cc-card-accounts">
    <legend>{text.switchAccounts}</legend>
    <div className="cc-account-options">
      <form onSubmit={(event) => {
        event.preventDefault();
        if (validGitHub) onSwitch(nextGitHub, '');
      }}>
        <label>
          {text.githubAccount}
          <input name="github" type="text" value={draftGitHub} onChange={(event) => setDraftGitHub(event.target.value)}
            placeholder="@username" spellCheck={false} autoCapitalize="none" maxLength={40} />
        </label>
        <button type="submit" disabled={!validGitHub}>{text.openGitHub}</button>
      </form>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (validHf) onSwitch('', nextHf);
      }}>
        <label>
          {hfLabel}
          <input name="hf" type="text" value={draftHf} onChange={(event) => setDraftHf(event.target.value)}
            placeholder="@username" spellCheck={false} autoCapitalize="none" maxLength={65} />
        </label>
        <button type="submit" disabled={!validHf}>{text.openHf}</button>
      </form>
      <button className="cc-open-combined" type="button" disabled={!validGitHub || !validHf}
        onClick={() => onSwitch(nextGitHub, nextHf)}>{text.openCombined}</button>
    </div>
  </fieldset>;
}

function CardDialog({ login }: { login: string }) {
  const { language } = useLanguage();
  const locale = language === 'zh-CN' ? 'zh-CN' : 'en-US';
  const text = labels[language === 'zh-CN' ? 'zh' : 'en'];
  const hfText = sparkText(locale);
  const [params, setParams] = useSearchParams();
  const selected = params.get('period');
  const period = selected === 'all' || selected === 'custom' ? selected : '2026';
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const rawHf = normalizeHfLogin(params.get('hf') || '');
  const hfLogin = validHfLogin(rawHf) ? rawHf : '';
  const [sparkState, setSparkState] = useState<SparkState | null>(null);
  const [sparkAttempt, setSparkAttempt] = useState(0);
  const [projectState, setProjectState] = useState<{ key: string; items: VerifiedSparkProject[]; cases: SparkWikiCase[]; partial: boolean } | null>(null);
  const [projectRevision, setProjectRevision] = useState(0);
  const [refreshRevision, setRefreshRevision] = useState(0);
  const [draftFrom, setDraftFrom] = useState(from || '2026-01-01');
  const [draftTo, setDraftTo] = useState(to || utcToday());
  const [state, setState] = useState<CardState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  const [showShare, setShowShare] = useState(false);
  const [saving, setSaving] = useState<'card' | 'poster' | null>(null);
  const [posterNotice, setPosterNotice] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const shareRef = useRef<HTMLInputElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  // Separate uncached card requests from URLs cached by older deployments.
  const cardQuery = new URLSearchParams({ login, period, live: '1' });
  if (period === 'custom') {
    cardQuery.set('from', from);
    cardQuery.set('to', to);
  }
  const projectParams = new URLSearchParams(cardQuery);
  projectParams.set('refresh', '1');
  const projectQuery = projectParams.toString();
  const projectKey = projectQuery + '&revision=' + projectRevision + '&pull=' + refreshRevision;
  const currentProjects = projectState?.key === projectKey ? projectState : null;
  const projects = currentProjects?.items ?? [];
  const projectsReady = Boolean(currentProjects);
  const sparkQueryParams = new URLSearchParams(cardQuery);
  sparkQueryParams.set('login', hfLogin);
  sparkQueryParams.set('v', '3');
  if (refreshRevision || sparkAttempt) sparkQueryParams.set('refresh', '1');
  const sparkQuery = sparkQueryParams.toString();
  // Cached cards from before the ecosystem breakdown have a different response shape.
  cardQuery.set('v', '2');
  if (refreshRevision || attempt) cardQuery.set('refresh', '1');
  const query = cardQuery.toString();
  const sparkKey = sparkQuery + '&attempt=' + sparkAttempt + '&pull=' + refreshRevision;
  const key = query + '&attempt=' + attempt + '&pull=' + refreshRevision;
  const current = state?.key === key ? state : null;
  const card = current && 'data' in current ? current.data : null;
  const error = current && 'error' in current ? current.error : null;
  const currentSpark = hfLogin && sparkState?.key === sparkKey ? sparkState : null;
  const spark = currentSpark && 'data' in currentSpark ? currentSpark.data : null;
  const wikiCases = mergeSparkWikiCases(card?.wikiCases ?? currentProjects?.cases ?? [], spark?.wikiCases);
  const sparkError = currentSpark && 'error' in currentSpark ? currentSpark.error : null;
  const hfOnly = !login;
  const refreshing = refreshRevision > 0 && ((!hfOnly && (!current || !projectsReady)) || Boolean(hfLogin && !currentSpark));
  const checkedAt = [card?.observedAt, spark?.observedAt].filter((value): value is string => Boolean(value)).sort().at(-1);
  const hasAstron = card?.ecosystems.astron;
  const hasSpark = hfOnly || card?.ecosystems.spark || projects.length > 0 || wikiCases.length > 0
    || [spark?.likes.count, spark?.discussion.count, spark?.projects.count, spark?.repositoryActivity.count].some((count) => (count ?? 0) > 0);
  const brand = hasAstron
    ? (hasSpark ? 'Astron & Spark DevStats' : 'Astron DevStats')
    : (hasSpark ? 'Spark DevStats' : 'DevStats');
  const canSave = hfOnly ? Boolean(spark) : Boolean(card && projectsReady && (!hfLogin || spark));
  const canShare = Boolean((hfOnly ? spark : card) && (!hfLogin || spark));
  const title = period === '2026' ? text.year : period === 'all' ? text.all : hfOnly ? hfText.cardTitle : text.summary;
  const recap = canSave ? buildContributorRecap(card, spark, locale, projects, wikiCases) : null;
  const profile = card?.profile ?? (hfOnly && spark ? { name: spark.name || spark.login, login: spark.login, avatar: spark.avatar } : null);
  const poster: RecapPoster | null = profile && recap?.persona ? {
    ...profile,
    brand, label: period === '2026' ? text.annualRole : text.periodRole,
    role: recap.persona.name, evidence: recap.persona.evidence, art: recap.art,
    date: text.time(card ? card.from : spark?.from ?? null, card?.to ?? spark?.to ?? utcToday()) + ' · ' + text.dates,
    metrics: recapHighlights(card, spark, recap, locale),
  } : null;
  const validDraft = draftFrom && draftTo && draftFrom <= draftTo && draftTo <= utcToday();
  const [choosingCustom, setChoosingCustom] = useState(period === 'custom');

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => { node?.close(); };
  }, []);

  useEffect(() => {
    if (!login) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort('timeout'), 40_000);
    fetch('/api/github/contributor-card?' + query, { signal: controller.signal, cache: 'no-store' }).then(async (response) => {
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
  }, [key, login, query]);

  useEffect(() => {
    if (!hfLogin) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort('timeout'), 45_000);
    fetch('/api/github/spark-ecosystem?' + sparkQuery, { signal: controller.signal, cache: 'no-store' }).then(async (response) => {
      if (!response.ok) {
        if (!controller.signal.aborted) {
          setSparkState({ key: sparkKey, error: response.status === 404 ? 'missing' : response.status === 400 ? 'invalid' : 'unavailable' });
        }
      } else {
        const data = await response.json();
        if (!controller.signal.aborted) setSparkState({ key: sparkKey, data });
      }
    }).catch(() => {
      if (controller.signal.reason !== 'closed') setSparkState({ key: sparkKey, error: 'unavailable' });
    }).finally(() => window.clearTimeout(timer));
    return () => {
      controller.abort('closed');
      window.clearTimeout(timer);
    };
  }, [hfLogin, sparkKey, sparkQuery]);

  useEffect(() => {
    if (!login) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort('timeout'), 24_000);
    fetch(sparkProjectEndpoint + '?' + projectQuery, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Spark projects unavailable');
        const data = await response.json();
        if (!controller.signal.aborted) setProjectState({
          key: projectKey, items: Array.isArray(data?.projects) ? data.projects : [],
          cases: Array.isArray(data?.wikiCases) ? data.wikiCases : [], partial: Boolean(data?.partial),
        });
      })
      .catch(() => {
        if (controller.signal.reason !== 'closed') setProjectState({ key: projectKey, items: [], cases: [], partial: true });
      }).finally(() => window.clearTimeout(timer));
    return () => {
      controller.abort('closed');
      window.clearTimeout(timer);
    };
  }, [login, projectKey, projectQuery]);

  useEffect(() => {
    if (showShare) shareRef.current?.select();
  }, [showShare]);

  function close() {
    const next = new URLSearchParams(params);
    for (const field of ['contributor', 'period', 'from', 'to', 'hf', 'addSpark']) next.delete(field);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  function refreshCard() {
    if (refreshing) return;
    setNotice('');
    setPosterNotice('');
    setShowShare(false);
    setRefreshRevision((revision) => revision + 1);
  }

  function changeAccounts(nextGitHub: string, nextHf: string) {
    if (nextGitHub === login && nextHf === hfLogin) {
      refreshCard();
      return;
    }
    setRefreshRevision(0);
    setAttempt(0);
    setSparkAttempt(0);
    setNotice('');
    setPosterNotice('');
    setShowShare(false);
    const next = new URLSearchParams(params);
    if (nextGitHub) next.set('contributor', nextGitHub);
    else next.delete('contributor');
    if (nextHf) next.set('hf', nextHf);
    else next.delete('hf');
    if (nextGitHub !== login) next.delete('addSpark');
    setParams(next, { preventScrollReset: true });
  }

  function changePeriod(nextPeriod: Period) {
    setRefreshRevision(0);
    setAttempt(0);
    setSparkAttempt(0);
    setNotice('');
    setPosterNotice('');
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

  function shareLink() {
    const address = new URL(window.location.pathname, window.location.origin);
    if (login) address.searchParams.set('contributor', login);
    if (hfLogin) address.searchParams.set('hf', spark?.login || hfLogin);
    if (period !== '2026') address.searchParams.set('period', period);
    if (period === 'custom') {
      address.searchParams.set('from', from);
      address.searchParams.set('to', to);
    }
    return address.href;
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareLink());
      setShowShare(false);
      setNotice(text.copied);
    } catch {
      setShowShare(true);
      setNotice(text.copyError);
    }
  }

  async function save(format: 'card' | 'poster') {
    if (!canSave || saving || (format === 'poster' && !poster)) return;
    const setResult = format === 'poster' ? setPosterNotice : setNotice;
    setSaving(format);
    setResult('');
    try {
      if (format === 'poster' && poster) {
        downloadCard(await renderRecapPoster(poster, locale), brand, login || 'hf-' + poster.login, period, from, to, true);
      } else if (card) {
        downloadCard(await renderContributorPng(card, text, title, brand, locale, spark, projects, wikiCases), brand, login, period, from, to);
      } else if (spark) {
        downloadCard(await renderHuggingFacePng(spark, text, title, brand, locale), brand, 'hf-' + spark.login, period, from, to);
      }
      setResult(format === 'poster' ? text.posterSaved : text.saved);
    } catch (error) {
      console.warn('Could not export the contribution card', error);
      setResult(text.exportError);
    } finally {
      setSaving(null);
    }
  }

  return (
    <dialog className="cc-dialog" style={cardColors} ref={dialog} aria-labelledby="cc-title" onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="cc-dialog-content">
        <header className="cc-dialog-head">
          <div><span className="cc-dialog-login">@{login || hfLogin}</span><h2 id="cc-title">{hfOnly ? hfText.cardTitle : text.title}</h2></div>
          <button className="cc-close" type="button" onClick={close} aria-label={text.close}><X size={20} aria-hidden="true" /></button>
        </header>
        <div className="cc-controls">
          <div className="cc-periods" role="group" aria-label={text.period}>
            <button type="button" aria-pressed={!choosingCustom && period === '2026'} onClick={() => changePeriod('2026')}>{text.year}</button>
            <button type="button" aria-pressed={!choosingCustom && period === 'all'} onClick={() => changePeriod('all')}>{text.all}</button>
            <button type="button" aria-pressed={choosingCustom} onClick={() => setChoosingCustom(true)}><CalendarDays size={14} />{text.custom}</button>
          </div>
          <div className="cc-actions">
            <button type="button" className="cc-refresh" onClick={refreshCard} disabled={refreshing || Boolean(saving)}>
              <RefreshCw size={15} aria-hidden="true" className={refreshing ? 'animate-spin' : undefined} />
              {refreshing ? text.refreshing : text.refresh}
            </button>
            <button type="button" onClick={copyLink} disabled={!canShare}><Link2 size={16} />{text.copy}</button>
            <button type="button" className="cc-save" onClick={() => void save('card')} disabled={!canSave || Boolean(saving)}>
              {saving === 'card' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}{saving === 'card' ? text.saving : text.save}
            </button>
          </div>
          {checkedAt && !refreshing && <p className="cc-checked-at" role="status">
            {text.checkedAt} · <time dateTime={checkedAt}>{checkedAt.slice(0, 19).replace('T', ' ')} UTC</time>
          </p>}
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
        {poster && <CardStory poster={poster} locale={locale} text={text} saving={Boolean(saving)} posterBusy={saving === 'poster'}
          notice={posterNotice} onSave={() => void save('poster')} onDetails={() => {
            const target = detailsRef.current;
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
          }} />}
        <RecapLetter key={[login, hfLogin, language].join(':')} login={login} hfLogin={hfLogin} language={language}
          ready={canSave} annualSources={period === '2026' && canSave
            ? { card, spark, projects, wikiCases, projectsPartial: currentProjects?.partial ?? false } : null} />
        <CardAccountControls key={login + ':' + hfLogin} login={login} hfLogin={hfLogin}
          text={text} hfLabel={hfText.account} onSwitch={changeAccounts} />
        {hfLogin && !spark && (
          <div className="cc-hf-status" role={sparkError ? 'alert' : 'status'}>
            {!sparkError && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
            {sparkError ? hfText[sparkError] : hfText.loading}
            {sparkError === 'unavailable' && <button type="button" onClick={() => setSparkAttempt((value) => value + 1)}>{hfText.retry}</button>}
          </div>
        )}
        {!hfOnly && <SparkProjectSubmission login={login} zh={locale === 'zh-CN'} initiallyOpen={params.get('addSpark') === '1'}
          onVerified={() => setProjectRevision((value) => value + 1)} />}
        {showShare && <input ref={shareRef} aria-label={text.copy} className="cc-share-input" value={shareLink()} readOnly />}
        {notice && <p className="cc-notice" role="status">{notice}</p>}
        {!hfOnly && !card && !error && <div className="cc-feedback" role="status"><Loader2 size={20} className="animate-spin" />{text.loading}</div>}
        {error && <div className="cc-feedback" role="alert">{text[error]}
          {error === 'unavailable' && <button type="button" onClick={() => setAttempt((value) => value + 1)}>{text.retry}</button>}
        </div>}
        {card && <>
          {!card.complete && <p className="cc-notice" role="status">{text.partial}</p>}
          <div className="cc-faces" ref={detailsRef} tabIndex={-1} role="region" aria-label={text.details}><CardFaces card={card} period={period} locale={locale} text={text} spark={spark} projects={projects} wikiCases={wikiCases}
            projectsPartial={currentProjects?.partial ?? false} projectsLoading={!projectsReady} brand={brand} /></div>
        </>}
        {hfOnly && spark && <div className="cc-faces" ref={detailsRef} tabIndex={-1} role="region" aria-label={text.details}>
          <HuggingFaceCardFaces spark={spark} title={title} locale={locale} text={text} brand={brand} />
        </div>}
        {canShare && <DevStatsShare locale={locale} />}
      </div>
    </dialog>
  );
}

export default function ContributorCard() {
  const [params] = useSearchParams();
  const login = contributorLogin(params.get('contributor') || '');
  const hf = normalizeHfLogin(params.get('hf') || '');
  if (isContributorLogin(login)) return <CardDialog key={login} login={login} />;
  return validHfLogin(hf) ? <CardDialog key={'hf:' + hf} login="" /> : null;
}
