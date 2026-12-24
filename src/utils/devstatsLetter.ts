import type { CardData } from '../components/ContributorCard';
import type { SparkEcosystemData } from './sparkEcosystem';
import { mergeSparkWikiCases, sparkProjectEndpoint, type SparkWikiCase, type VerifiedSparkProject } from './sparkProjects';

export const LETTER_SIGNATURE = 'Spark & Astron Community';
export const LETTER_PAPER_LABEL = '2026 · DevStats';

export type ChineseLetterFont = 'xiaolai' | 'yshi';

export function letterFontFamily(language: 'zh-CN' | 'en', chineseFont: ChineseLetterFont) {
  const cjk = language === 'zh-CN' && chineseFont === 'xiaolai' ? 'Xiaolai' : 'YShi Written SC';
  return `"Caveat", "${cjk}", "Kaiti SC", KaiTi, serif`;
}

export type LetterSources = {
  card: CardData | null;
  spark: SparkEcosystemData | null;
  projects: VerifiedSparkProject[];
  wikiCases: SparkWikiCase[];
  projectsPartial: boolean;
};

type ProjectResponse = { projects: VerifiedSparkProject[]; wikiCases: SparkWikiCase[]; partial: boolean };

export async function readLetterResponse(response: Response, onProgress: (text: string) => void): Promise<string> {
  if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
    const data = await response.json();
    return data.choices?.[0]?.message?.content;
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffered = '';
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      const frames = (buffered + (done ? '\n\n' : value)).split(/\r?\n\r?\n/);
      buffered = frames.pop() ?? '';
      for (const frame of frames) {
        const data = frame.split(/\r?\n/).filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart()).join('\n');
        if (!data) continue;
        if (data === '[DONE]') return text;
        const event = JSON.parse(data);
        if (event.error) throw new Error('Letter stream failed');
        const choice = event.choices?.[0];
        const content = choice?.delta?.content ?? choice?.message?.content;
        if (typeof content === 'string' && content) {
          text += content;
          onProgress(text);
        }
        if (choice?.finish_reason === 'stop') return text;
        if (choice?.finish_reason) throw new Error('Letter stream ended early');
      }
      if (done) throw new Error('Letter stream interrupted');
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export async function read2026LetterSources(login: string, hfLogin: string, signal: AbortSignal): Promise<LetterSources> {
  async function read<T>(url: string, username: string, version?: string) {
    const params = new URLSearchParams({ login: username, period: '2026', live: '1' });
    if (version) params.set('v', version);
    else params.set('refresh', '1');
    const response = await fetch(url + '?' + params, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('Public contribution source unavailable');
    return response.json() as Promise<T>;
  }

  const [card, spark, projectData] = await Promise.all([
    login ? read<CardData>('/api/github/contributor-card', login, '2') : null,
    hfLogin ? read<SparkEcosystemData>('/api/github/spark-ecosystem', hfLogin, '3') : null,
    login ? read<ProjectResponse>(sparkProjectEndpoint, login).catch(() => null) : null,
  ]);
  return {
    card,
    spark,
    projects: projectData?.projects ?? [],
    wikiCases: mergeSparkWikiCases(card?.wikiCases ?? projectData?.wikiCases ?? [], spark?.wikiCases),
    projectsPartial: Boolean(login && (!projectData || projectData.partial)),
  };
}

const detail = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 160);

export function buildLetterEvidence(sources: LetterSources, language: 'en' | 'zh-CN') {
  const { card, spark, projects, wikiCases, projectsPartial } = sources;
  const recordedHubActivity = [spark?.likes.count, spark?.discussion.count, spark?.projects.count, spark?.repositoryActivity.count]
    .some((count) => (count ?? 0) > 0);
  if (!card?.total && !recordedHubActivity && !projects.length && !wikiCases.length) return null;

  const github = card ? {
    account: card.profile.login,
    displayName: detail(card.profile.name),
    scope: 'Tracked DevStats repositories',
    complete: card.complete,
    utcRange: { from: card.from, to: card.to },
    counts: { commits: card.counts.commit, prsOpened: card.counts.pr, issuesOpened: card.counts.issue },
    activeDays: card.activeDays,
    longestStreak: card.longestStreak,
    topRepositories: card.topRepos.slice(0, 3),
    activePeriods: card.chart.buckets.filter((point) => point.commit + point.pr + point.issue > 0)
      .slice(0, 12).map(({ key, commit, pr, issue }) => ({ period: key, commits: commit, prsOpened: pr, issuesOpened: issue })),
    milestones: [card.first, card.latest].flatMap((item) => item
      ? [{ kind: item.kind, repository: item.repo, date: item.date, title: detail(item.title) }] : []),
    collaborators: card.collaborators.top.slice(0, 3).map(({ login, threads, repoCount }) =>
      ({ account: login, sharedThreads: threads, repositoryCount: repoCount })),
  } : undefined;

  const huggingFace = spark ? {
    account: spark.login,
    displayName: detail(spark.name),
    utcRange: { from: spark.from, to: spark.to },
    activeLikes: spark.likes,
    discussionThreads: { count: spark.discussion.count, complete: spark.discussion.complete },
    discussionExamples: spark.discussion.highlights.slice(0, 2).map(({ title, date }) => ({ title: detail(title), date })),
    derivativeProjects: { count: spark.projects.count, complete: spark.projects.complete },
    derivativeExamples: spark.projects.items.slice(0, 4).map(({ id, type, base, date }) => ({ id, type, base, date })),
    xhtokenRepositoryCommits: { count: spark.repositoryActivity.count, complete: spark.repositoryActivity.complete },
    commitExamples: spark.repositoryActivity.items.slice(0, 3).map(({ repo, date, title, kind }) =>
      ({ repo, date, title: detail(title), kind })),
  } : undefined;

  const lang = language === 'zh-CN' ? 'zh' : 'en';
  return {
    year: 2026,
    github,
    huggingFace,
    sparkProjectsPartial: projectsPartial,
    sparkProjects: projects.slice(0, 6).map(({ repository, model, models, kind, verifiedOn, contributions, context }) => ({
      repository, models: (models ?? [model]).slice(0, 4), relationship: kind, verificationDate: verifiedOn,
      context: context ? detail(context[lang]) : undefined,
      mergedPullRequests: contributions?.slice(0, 3).map(({ number, title, date }) =>
        ({ number, title: detail(title), mergedOn: date })),
    })),
    wikiCases: wikiCases.slice(0, 6).map((item) => ({
      title: detail(item.title[lang]), category: item.category[lang], listedOn: item.listedOn,
    })),
  };
}
