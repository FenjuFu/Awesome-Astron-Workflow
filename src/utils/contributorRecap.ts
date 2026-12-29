import type { CardData } from '../components/ContributorCard';
import type { SparkEcosystemData } from './sparkEcosystem';
import type { SparkWikiCase, VerifiedSparkProject } from './sparkProjects';

export const contributionBucketTotal = (point: CardData['chart']['buckets'][number]) =>
  point.commit + point.pr + point.issue;

export const activeContributionBuckets = (chart: CardData['chart']) =>
  chart.buckets.filter((point) => contributionBucketTotal(point) > 0);

type RecapInputs = Pick<CardData, 'counts' | 'total' | 'activeDays' | 'longestStreak' | 'repoCount' | 'topRepos' | 'collaborators' | 'complete'>;
type Label = { name: string; evidence: string };
type PersonaKind = 'collab' | 'streak' | 'builder' | 'issues' | 'explorer' | 'modding';
type PersonaArtwork = 'side-project' | 'hub-maintainer' | 'threads' | 'bookmark' | 'on-device'
  | 'runtime' | 'integration' | 'wiki-case' | 'small-pr' | 'radar';
type Persona = Label & { kind: PersonaKind; artwork?: PersonaArtwork };
export type RecapPoster = {
  brand: string;
  label: string;
  role: string;
  evidence: string;
  art: string;
  name: string;
  login: string;
  avatar?: string | null;
  date: string;
  metrics: { label: string; value: number }[];
};
const recapArtwork = '/recap-personas/editorial-2026/';
export const defaultRecapArt = recapArtwork + 'explorer.webp';
const projectThemes: Record<string, readonly [english: string, chinese: string]> = {
  'iflytek/astron-agent': ['Agent orchestration', '智能体编排'],
  'iflytek/astron-rpa': ['Workflow automation', '流程自动化'],
  'iflytek/skillhub': ['Agent skills', '技能生态'],
  'iflytek/astron-harness-tutorial': ['Harness practice', 'Harness 实践'],
  'iflytek/astronclaw-tutorial': ['Open-source tutorials', '开源教程'],
  'iflytek/ifly-skills': ['Agent skills', '技能生态'],
  'iflytek/dolphin-mcp-pilot': ['MCP tools', 'MCP 工具'],
  'iflytek/memflywheel': ['Agent memory', '智能体记忆'],
  'xhtoken/spark-mlx-llm': ['MLX inference', 'MLX 推理'],
  'xhtoken/spark-x2.6': ['On-device inference', '端侧推理'],
  'xhtoken/spark-ace-harness': ['On-device agents', '端侧智能体'],
};

export function sparkProjectProgress(projects: VerifiedSparkProject[]) {
  const records = [...new Map(projects.flatMap(({ contributions = [] }) => contributions.map((item) => [item.url, item] as const))).values()]
    .sort((a, b) => a.date.localeCompare(b.date) || a.number - b.number);
  return { records, repositoryCount: new Set(projects.map(({ repository }) => repository.toLowerCase())).size };
}

export function buildContributorRecap(
  card: RecapInputs | null, spark: SparkEcosystemData | null, locale: string,
  projects: VerifiedSparkProject[] = [], wikiCases: SparkWikiCase[] = spark?.wikiCases ?? [],
) {
  const zh = locale === 'zh-CN';
  const text = (english: string, chinese: string) => zh ? chinese : english;
  const counts = new Intl.NumberFormat(locale);
  const number = (value: number) => counts.format(value);
  const { commit, pr, issue } = card?.counts ?? { commit: 0, pr: 0, issue: 0 };
  const modelCount = spark?.projects.items.filter((item) => item.type === 'model').length ?? 0;
  const projectCount = spark?.projects.items.length ?? 0;
  const discussionCount = spark?.discussion.count ?? 0;
  const repositoryCommitCount = spark?.repositoryActivity?.count ?? 0;
  const likeCount = spark?.likes?.count ?? 0;
  const { records, repositoryCount } = sparkProjectProgress(projects);
  const wikiCaseCount = wikiCases.length;
  const caseTrait = wikiCaseCount ? {
    name: text('Spark Application Cases', 'Spark 应用实践'),
    evidence: text(number(wikiCaseCount) + (wikiCaseCount === 1 ? ' Wiki case' : ' Wiki cases'), number(wikiCaseCount) + ' 项 Wiki 案例'),
  } : null;
  const modes = new Set([...projects.map(({ mode }) => mode), ...records.map(({ mode }) => mode)]);
  const deviceRules = modes.has('device_rules');
  const runtime = modes.has('runtime') || modes.has('compatibility') || modes.has('gguf');
  const projectEvidence = records.length
    ? text(number(records.length) + (records.length === 1 ? ' merged Spark PR across ' : ' merged Spark PRs across ') + number(repositoryCount) +
      (repositoryCount === 1 ? ' verified project.' : ' verified projects.'),
    '在 ' + number(repositoryCount) + ' 个已核验项目留下 ' + number(records.length) + ' 个已合并的 Spark PR。')
    : text(number(repositoryCount) + (repositoryCount === 1 ? ' verified Spark integration.' : ' verified Spark integrations.'),
      number(repositoryCount) + ' 个通过核验的 Spark 接入项目。');
  const projectTrait = repositoryCount ? {
    name: deviceRules ? text('Device Recommendations', '设备推荐规则') :
      runtime ? text('Runtime Support', '运行时适配') : text('Spark Integrations', 'Spark 接入'),
    evidence: records.length ? text(number(records.length) + ' merged PRs', number(records.length) + ' 个已合并 PR') :
      text(number(repositoryCount) + (repositoryCount === 1 ? ' project' : ' projects'), number(repositoryCount) + ' 个项目'),
  } : null;
  const formatTags = [...new Set((spark?.projects.items ?? []).flatMap((item) => item.format ? [item.format.toUpperCase()] : []))];
  const shared = Math.max(0, ...(card?.collaborators.top ?? []).map((person) => person.repoCount));
  const topics = (card?.topRepos ?? []).map(({ repo }) => {
    const theme = projectThemes[repo.toLowerCase()];
    return theme ? text(...theme) : repo.split('/').at(-1) ?? repo;
  });
  const actionTags = [
    ...(pr > 0 ? [text('Pull requests', 'PR 提案')] : []),
    ...(issue > 0 ? [text('Issue reporting', '议题反馈')] : []),
    ...(commit > 0 ? [text('Code commits', '代码提交')] : []),
  ];
  const hfTags = [
    ...formatTags,
    ...(modelCount > 0 ? [text('Model derivatives', '模型衍生')] : projectCount > 0 ? [text('Spark integrations', 'Spark 接入')] : []),
    ...(repositoryCommitCount > 0 ? [text('Hub repository commits', 'HF 仓库提交')] : []),
    ...(discussionCount > 0 ? [text('Model discussions', '模型讨论')] : []),
    ...(likeCount > 0 ? [text('Model likes', '模型点赞')] : []),
  ];
  const projectTags = projectTrait ? [projectTrait.name, ...new Set(projects.flatMap(({ models, model }) => models ?? [model]))] : [];
  const caseTags = wikiCases.flatMap(({ category, models }) => [category[zh ? 'zh' : 'en'], ...models]);
  const keywords = [...new Set([...topics.slice(0, projectTags.length || caseTags.length ? 2 : 3), ...projectTags, ...caseTags, ...hfTags, ...actionTags])].slice(0, 5);
  const traits: Label[] = [];

  if (card && card.repoCount >= 3) {
    traits.push({
      name: text('Cross-Repo Collabs', '跨仓组队'),
      evidence: text(number(card.repoCount) + ' repositories', '参与 ' + number(card.repoCount) + ' 个仓库'),
    });
  }
  if (card && card.longestStreak >= 3) {
    traits.push({
      name: text('Locked-In Streak', '连更打卡'),
      evidence: text(number(card.longestStreak) + '-day streak', '连续 ' + number(card.longestStreak) + ' 天'),
    });
  }
  if (commit + pr >= 3) {
    traits.push({
      name: text('Build Mode', '手搓进行时'),
      evidence: text(number(commit) + ' commits · ' + number(pr) + ' PRs', number(commit) + ' 次提交 · ' + number(pr) + ' 个 PR'),
    });
  }
  if (issue >= 3) {
    traits.push({
      name: text('Issue Radar', '开题反馈'),
      evidence: text(number(issue) + ' issues opened', '发起 ' + number(issue) + ' 个 Issue'),
    });
  }

  let sparkTrait: Label | null = null;
  if (spark && modelCount > 0) {
    sparkTrait = {
      name: text('Model Mods', '模型改装'),
      evidence: text('HF @' + spark.login + ' · ' + number(modelCount) + ' models', 'HF @' + spark.login + ' · ' + number(modelCount) + ' 个模型'),
    };
  } else if (spark && discussionCount > 0) {
    sparkTrait = {
      name: text('In the Model Threads', '模型讨论搭子'),
      evidence: text('HF @' + spark.login + ' · ' + number(discussionCount) + ' threads', 'HF @' + spark.login + ' · ' + number(discussionCount) + ' 个主题'),
    };
  } else if (repositoryCommitCount > 0) {
    sparkTrait = {
      name: text('Hub Commits', '仓库维护'),
      evidence: text(number(repositoryCommitCount) + ' repository commits', number(repositoryCommitCount) + ' 次仓库提交'),
    };
  }
  const sparkTraits = [projectTrait, caseTrait, sparkTrait].filter((trait): trait is Label => trait !== null);
  const displayedTraits = [...traits.slice(0, 3 - sparkTraits.length), ...sparkTraits];

  let persona: Persona | null = null;
  if (card && card.repoCount >= 5 && shared >= 2) {
    persona = {
      kind: 'collab',
      name: text('In My Collab Era', '跨仓搭子本人'),
      evidence: text(
        'Contributed to ' + number(card.repoCount) + ' repositories. One peer collaborated with you in ' + number(shared) + '.',
        '参与 ' + number(card.repoCount) + ' 个仓库，与同一位协作者在 ' + number(shared) + ' 个仓库直接互动。',
      ),
    };
  } else if (card && card.longestStreak >= 10) {
    persona = {
      kind: 'streak',
      name: text('Locked In', '打卡连更派'),
      evidence: text(number(card.activeDays) + ' active days, with a ' + number(card.longestStreak) + '-day streak.', '活跃 ' + number(card.activeDays) + ' 天，最长连续贡献 ' + number(card.longestStreak) + ' 天。'),
    };
  } else if (card?.complete && commit + pr >= 5 && (commit + pr) >= issue) {
    persona = {
      kind: 'builder',
      name: text('Ship It Mode', '代码手搓派'),
      evidence: text('Authored ' + number(commit) + ' commits and opened ' + number(pr) + ' PRs.', number(commit) + ' 次提交，发起 ' + number(pr) + ' 个 PR。'),
    };
  } else if (card?.complete && issue >= 3) {
    persona = {
      kind: 'issues',
      name: text('Issue? Opened.', '有事先开单'),
      evidence: text('Opened ' + number(issue) + ' public issues during the selected period.', '在所选期间发起 ' + number(issue) + ' 个公开 Issue。'),
    };
  } else if (card && card.repoCount >= 3) {
    persona = {
      kind: 'explorer',
      name: text('Side Quest Main', '支线全开派'),
      evidence: text(number(card.total) + ' public contributions across ' + number(card.repoCount) + ' repositories.', '在 ' + number(card.repoCount) + ' 个仓库留下 ' + number(card.total) + ' 条公开贡献。'),
    };
  } else if (spark && modelCount > 0) {
    persona = {
      kind: 'modding',
      name: text('Model Modding Arc', '模型改装局'),
      evidence: text('Hugging Face @' + spark.login + ' published ' + number(modelCount) + ' related model repositories.', 'Hugging Face @' + spark.login + ' 创建了 ' + number(modelCount) + ' 个相关模型仓库。'),
    };
  } else if (projectCount > 0) {
    persona = {
      kind: 'builder',
      artwork: 'side-project',
      name: text('Side Quest Builder', '支线手搓派'),
      evidence: text('Published ' + number(projectCount) + ' Spark ecosystem projects.', '发布了 ' + number(projectCount) + ' 个 Spark 生态项目。'),
    };
  } else if (repositoryCommitCount > 0) {
    persona = {
      kind: 'streak',
      artwork: 'hub-maintainer',
      name: text('Hub Maintainer Mode', '仓库维护进行时'),
      evidence: text('Contributed ' + number(repositoryCommitCount) + ' repository commits to XHToken.', '为 XHToken 提交了 ' + number(repositoryCommitCount) + ' 次仓库变更。'),
    };
  } else if (discussionCount > 0) {
    persona = {
      kind: 'issues',
      artwork: 'threads',
      name: text('Thread Main Character', '模型评论区常驻'),
      evidence: text('Participated in ' + number(discussionCount) + ' model ecosystem threads.', '参与了 ' + number(discussionCount) + ' 个模型生态讨论主题。'),
    };
  } else if (likeCount > 0 && !repositoryCount && !wikiCaseCount) {
    persona = {
      kind: 'explorer',
      artwork: 'bookmark',
      name: text('In My Bookmark Era', '收藏夹有点东西'),
      evidence: text('Left ' + number(likeCount) + ' public likes in the XHToken ecosystem.', '在 XHToken 生态留下了 ' + number(likeCount) + ' 个公开点赞。'),
    };
  } else if (repositoryCount > 0) {
    persona = deviceRules
      ? { kind: 'modding', artwork: 'on-device', name: text('On-Device Matchmaker', '端侧配机主理人'), evidence: projectEvidence }
      : { kind: 'builder', artwork: runtime ? 'runtime' : 'integration', name: runtime ? text('Runtime Whisperer', '运行时调校派') : text('In My Integration Era', '接入手搓派'), evidence: projectEvidence };
  } else if (wikiCaseCount > 0) {
    persona = {
      kind: 'builder',
      artwork: 'wiki-case',
      name: text('Spark in the Wild', '星火实践派'),
      evidence: text(number(wikiCaseCount) + (wikiCaseCount === 1 ? ' application case in the Spark Wiki.' : ' application cases in the Spark Wiki.'),
        'Spark Wiki 收录了 ' + number(wikiCaseCount) + ' 项应用案例。'),
    };
  } else if (card?.complete && card.total > 0) {
    persona = {
      kind: commit + pr > 0 ? 'builder' : 'issues',
      artwork: commit + pr > 0 ? 'small-pr' : 'radar',
      name: commit + pr > 0 ? text('Small PR, Big Energy', '开源行动派') : text('Issue Radar', '议题雷达'),
      evidence: text(number(card.total) + (card.total === 1 ? ' contribution across ' : ' contributions across ') +
        number(card.repoCount) + (card.repoCount === 1 ? ' tracked repository.' : ' tracked repositories.'),
      '在 ' + number(card.repoCount) + ' 个追踪仓库留下 ' + number(card.total) + ' 条公开贡献。'),
    };
  }

  return {
    labels: {
      persona: text('Open-source persona', '开源人格'),
      traits: text('Contribution traits', '人格特质'),
      keywords: text('Contribution keywords', '贡献关键词'),
      yearKeywords: text('2026 keywords', '年度关键词'),
      sparkProjects: text('Verified Spark projects', '已核验 Spark 项目'),
      mergedSparkPrs: text('Merged Spark PRs', '已合并 Spark PR'),
      sparkActivity: text('Spark PRs by active month', 'Spark PR 月度分布'),
      wikiCases: text('Spark Wiki cases', 'Spark Wiki 案例'),
    },
    persona,
    art: persona ? recapArtwork + (persona.artwork ?? persona.kind) + '.webp' : defaultRecapArt,
    traits: displayedTraits,
    keywords,
    projectProgress: { records, repositoryCount },
    wikiCaseCount,
  };
}

export function sparkProjectMonths(records: ReturnType<typeof sparkProjectProgress>['records']) {
  const months = new Map<string, number>();
  for (const { date } of records) {
    const month = date.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + 1);
  }
  return [...months].map(([month, count]) => ({ month, count }));
}

export function recapHighlights(card: RecapInputs | null, spark: SparkEcosystemData | null, recap: ReturnType<typeof buildContributorRecap>, locale: string) {
  const zh = locale === 'zh-CN';
  const { records, repositoryCount } = recap.projectProgress;
  const values = [
    { label: zh ? '追踪仓库 GitHub 贡献' : 'Tracked GitHub contributions', value: card?.total },
    { label: recap.labels.mergedSparkPrs, value: records.length },
    { label: recap.labels.wikiCases, value: recap.wikiCaseCount },
    { label: zh ? 'HF 创建衍生' : 'HF derivative projects', value: spark?.projects.count },
    { label: zh ? 'HF 仓库提交' : 'HF repository commits', value: spark?.repositoryActivity?.count },
    { label: zh ? 'HF 讨论主题' : 'HF discussion threads', value: spark?.discussion.count },
    { label: recap.labels.sparkProjects, value: repositoryCount },
    { label: zh ? '活跃天数' : 'Active days', value: card?.activeDays },
    { label: zh ? 'HF 点赞' : 'HF likes', value: spark?.likes.count },
  ];
  return values.flatMap(({ label, value }) => typeof value === 'number' && value > 0 ? [{ label, value }] : []).slice(0, 3);
}

export function recapEdition(title: string, year: boolean, locale: string) {
  return year ? (locale === 'zh-CN' ? ['2026', '年度回顾'] : ['2026 in', 'review']) : [title];
}

export function recapInitials(name: string, login: string) {
  const words = (name.trim() || login).split(/[\s._-]+/).filter(Boolean);
  const first = Array.from(words[0] ?? login);
  const initials = words.length > 1 ? first[0] + Array.from(words.at(-1)!)[0] : first.slice(0, 2).join('');
  return initials.toUpperCase();
}
