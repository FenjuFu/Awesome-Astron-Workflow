import { profileHandle } from './githubUsername';
import type { SparkWikiCase } from './sparkProjects';

type Count = { count: number | null; complete: boolean };

export type SparkProject = {
  id: string;
  type: 'model' | 'space' | 'dataset';
  format?: string;
  base: string;
  date: string;
  url: string;
  downloads30d: number | null;
  downloadsAllTime: number | null;
};

export type RepositoryCommit = {
  repo: string;
  date: string;
  title: string;
  url: string;
  kind: 'upload' | 'update';
};

export type SparkEcosystemData = {
  login: string;
  name: string;
  avatar: string | null;
  wikiCases?: SparkWikiCase[];
  from: string | null;
  to: string;
  scopeCount: number;
  observedAt: string;
  likes: Count;
  discussion: Count & {
    opened: number;
    replies: number;
    highlights: { title: string; date: string; url: string }[];
  };
  projects: Count & { items: SparkProject[] };
  repositoryActivity: Count & { uploads: number; updates: number; covered: number; scope: number; items: RepositoryCommit[] };
};

export const validHfLogin = (value: string) => /^[a-z\d](?:[a-z\d._-]{0,62}[a-z\d])?$/i.test(value);
export const normalizeHfLogin = (value: string) => profileHandle(value, 'huggingface.co');

const translations = {
  en: {
    title: 'Spark on Hugging Face', account: 'Hugging Face username',
    cardTitle: 'Hugging Face contribution card', opened: 'Topics started', replies: 'Replies',
    loading: 'Gathering public Hugging Face activity…',
    invalid: 'Choose a valid date range.', missing: 'Hugging Face user not found.',
    unavailable: 'Hugging Face data is temporarily unavailable.', retry: 'Retry',
    like: 'Likes', discussion: 'Discussions', projects: 'Created projects',
    repositoryActivity: 'XHToken repository activity', upload: 'First uploads', update: 'Edits and updates',
    repositoryCommits: 'Hugging Face repository commits', moreRepositoryCommits: 'View all repository commits',
    repositoryCoverage: (covered: number, scope: number) => 'Commit history checked for ' + covered + '/' + scope + ' public repositories',
    projectsTitle: 'Third-party ecosystem projects',
    matching: 'All matching projects', threads: 'Public discussion links',
    allDownloads: 'All-time', recentDownloads: '30-day',
    downloadsDate: (date: string) => 'Download data as of ' + date + ' (UTC)',
    coverage: (scope: number) => scope + ' public XHToken repositories',
    method: 'Public likes still active, distinct discussion threads, and projects with declared Spark lineage or dependencies.',
    partial: 'Some public Hugging Face data could not be retrieved.',
    base: 'Base',
  },
  zh: {
    title: 'Spark 模型生态 · Hugging Face', account: 'Hugging Face 用户名',
    cardTitle: 'Hugging Face 贡献卡片', opened: '发起讨论', replies: '讨论回复',
    loading: '正在读取 Hugging Face 公开参与记录…',
    invalid: '请选择有效的日期范围。', missing: '未找到该 Hugging Face 用户。',
    unavailable: '暂时无法获取 Hugging Face 数据。', retry: '重试',
    like: 'Like', discussion: 'Discussion', projects: '创建衍生',
    repositoryActivity: 'XHToken 仓库贡献', upload: '首次上传', update: '编辑与更新',
    repositoryCommits: 'Hugging Face 仓库提交记录', moreRepositoryCommits: '查看全部仓库提交',
    repositoryCoverage: (covered: number, scope: number) => '主分支历史覆盖 ' + covered + '/' + scope + ' 个公开仓库',
    projectsTitle: '第三方生态项目',
    matching: '查看全部匹配项目', threads: '公开讨论原帖',
    allDownloads: '累计', recentDownloads: '近 30 天',
    downloadsDate: (date: string) => '下载数据截至 ' + date + '（UTC）',
    coverage: (scope: number) => 'XHToken 公开仓库 ' + scope + ' 个',
    method: '按仍保留的公开点赞、参与的不同讨论主题和公开声明 Spark 依赖的项目统计。',
    partial: '部分 Hugging Face 公开数据未能获取。',
    base: '基础模型',
  },
};

export const sparkText = (locale: string) => translations[locale === 'zh-CN' ? 'zh' : 'en'];
export const sparkHasGaps = (data: SparkEcosystemData) =>
  !data.likes.complete || !data.discussion.complete || !data.projects.complete || !data.repositoryActivity.complete;

export function sparkActivityCounts(data: SparkEcosystemData, locale: string) {
  const text = sparkText(locale);
  return [
    { label: text.like, kind: 'like' as const, ...data.likes },
    { label: text.discussion, kind: 'discussion' as const, ...data.discussion },
    { label: text.projects, kind: 'projects' as const, ...data.projects },
  ].filter((signal) => (signal.count ?? 0) > 0);
}

export function discussionCounts(data: SparkEcosystemData, locale: string) {
  const text = sparkText(locale);
  const { count, complete, opened, replies } = data.discussion;
  if (count === null) return [];
  return [
    { label: text.opened, count: opened, complete },
    { label: text.replies, count: replies, complete },
  ].filter((signal) => signal.count > 0);
}

export function repositoryCommitCounts(data: SparkEcosystemData, locale: string) {
  const text = sparkText(locale);
  const { count, complete, uploads, updates } = data.repositoryActivity;
  if (count === null) return [];
  return [
    { label: text.upload, count: uploads, complete },
    { label: text.update, count: updates, complete },
  ].filter((signal) => signal.count > 0);
}

export function countLabel(signal: Count, locale: string) {
  if (signal.count === null) return '—';
  return (signal.complete ? '' : '≥') + new Intl.NumberFormat(locale).format(signal.count);
}

export function modelDownloads(project: SparkProject, locale: string) {
  if (project.type !== 'model') return '';
  const text = sparkText(locale);
  const format = new Intl.NumberFormat(locale);
  const values = [];
  if (project.downloadsAllTime && project.downloadsAllTime > 0) values.push(text.allDownloads + ' ' + format.format(project.downloadsAllTime));
  if (project.downloads30d && project.downloads30d > 0) values.push(text.recentDownloads + ' ' + format.format(project.downloads30d));
  return values.join(' · ');
}
