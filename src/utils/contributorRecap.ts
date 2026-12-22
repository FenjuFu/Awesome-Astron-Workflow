import type { CardData } from '../components/ContributorCard';
import type { SparkEcosystemData } from './sparkEcosystem';

type RecapInputs = Pick<CardData, 'counts' | 'total' | 'activeDays' | 'longestStreak' | 'repoCount' | 'topRepos' | 'collaborators' | 'complete'>;
type Label = { name: string; evidence: string };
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

export function buildContributorRecap(card: RecapInputs, spark: SparkEcosystemData | null, locale: string) {
  const zh = locale === 'zh-CN';
  const text = (english: string, chinese: string) => zh ? chinese : english;
  const counts = new Intl.NumberFormat(locale);
  const number = (value: number) => counts.format(value);
  const { commit, pr, issue } = card.counts;
  const modelCount = spark?.projects.items.filter((item) => item.type === 'model').length ?? 0;
  const formatTags = [...new Set((spark?.projects.items ?? []).flatMap((item) => item.format ? [item.format.toUpperCase()] : []))];
  const shared = Math.max(0, ...card.collaborators.top.map((person) => person.repoCount));
  const topics = card.topRepos.map(({ repo }) => {
    const theme = projectThemes[repo.toLowerCase()];
    return theme ? text(...theme) : repo.split('/').at(-1) ?? repo;
  });
  const actionTags = [
    ...(pr > 0 ? [text('Pull requests', 'PR 提案')] : []),
    ...(issue > 0 ? [text('Issue reporting', '议题反馈')] : []),
    ...(commit > 0 ? [text('Code commits', '代码提交')] : []),
  ];
  const keywords = [...new Set([...topics, ...formatTags, ...actionTags])].slice(0, 5);
  const traits: Label[] = [];

  if (card.repoCount >= 3) {
    traits.push({
      name: text('Cross-project', '跨项目参与'),
      evidence: text(number(card.repoCount) + ' repositories', '参与 ' + number(card.repoCount) + ' 个仓库'),
    });
  }
  if (card.longestStreak >= 3) {
    traits.push({
      name: text('Consistent', '持续活跃'),
      evidence: text(number(card.longestStreak) + '-day streak', '连续 ' + number(card.longestStreak) + ' 天'),
    });
  }
  if (commit + pr >= 3) {
    traits.push({
      name: text('Hands-on', '动手构建'),
      evidence: text(number(commit) + ' commits · ' + number(pr) + ' PRs', number(commit) + ' 次提交 · ' + number(pr) + ' 个 PR'),
    });
  }
  if (issue >= 3) {
    traits.push({
      name: text('Issue raiser', '主动提议'),
      evidence: text(number(issue) + ' issues opened', '发起 ' + number(issue) + ' 个 Issue'),
    });
  }

  const sparkTrait = spark && modelCount > 0 ? {
    name: text('Model derivatives', '模型衍生'),
    evidence: text('HF @' + spark.login + ' · ' + number(modelCount) + ' models', 'HF @' + spark.login + ' · ' + number(modelCount) + ' 个模型'),
  } : null;
  const displayedTraits = [...traits.slice(0, sparkTrait ? 2 : 3), ...(sparkTrait ? [sparkTrait] : [])];

  let persona: Label | null = null;
  if (card.repoCount >= 5 && shared >= 2) {
    persona = {
      name: text('Cross-project collaborator', '跨项目协作者'),
      evidence: text(
        number(card.repoCount) + ' repositories contributed to. One direct collaboration spans ' + number(shared) + ' repositories.',
        '参与 ' + number(card.repoCount) + ' 个仓库，与同一位协作者在 ' + number(shared) + ' 个仓库直接互动。',
      ),
    };
  } else if (card.longestStreak >= 10) {
    persona = {
      name: text('Steady contributor', '持续贡献者'),
      evidence: text(number(card.activeDays) + ' active days, with a ' + number(card.longestStreak) + '-day streak.', '活跃 ' + number(card.activeDays) + ' 天，最长连续贡献 ' + number(card.longestStreak) + ' 天。'),
    };
  } else if (card.complete && commit + pr >= 5 && (commit + pr) >= issue) {
    persona = {
      name: text('Code builder', '代码构建者'),
      evidence: text('Authored ' + number(commit) + ' commits and opened ' + number(pr) + ' PRs.', number(commit) + ' 次提交，发起 ' + number(pr) + ' 个 PR。'),
    };
  } else if (card.complete && issue >= 3) {
    persona = {
      name: text('Issue starter', '议题发起者'),
      evidence: text('Opened ' + number(issue) + ' public issues during the selected period.', '在所选期间发起 ' + number(issue) + ' 个公开 Issue。'),
    };
  } else if (card.repoCount >= 3) {
    persona = {
      name: text('Project explorer', '多项目探索者'),
      evidence: text(number(card.total) + ' public contributions across ' + number(card.repoCount) + ' repositories.', '在 ' + number(card.repoCount) + ' 个仓库留下 ' + number(card.total) + ' 条公开贡献。'),
    };
  } else if (spark && modelCount > 0) {
    persona = {
      name: text('Spark derivative creator', 'Spark 衍生创作者'),
      evidence: text('Hugging Face @' + spark.login + ' published ' + number(modelCount) + ' related model repositories.', 'Hugging Face @' + spark.login + ' 创建了 ' + number(modelCount) + ' 个相关模型仓库。'),
    };
  }

  return {
    labels: {
      persona: text('Open-source persona', '开源人格'),
      traits: text('Contribution traits', '人格特质'),
      keywords: text('Contribution keywords', '贡献关键词'),
      yearKeywords: text('2026 keywords', '年度关键词'),
    },
    persona,
    traits: displayedTraits,
    keywords,
  };
}
