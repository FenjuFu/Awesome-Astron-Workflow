import { pocketPalRulesConsumer, pocketPalRulesRepository } from './spark-device-rules.js';

const pocketPalRulesUrl = 'https://github.com/' + pocketPalRulesRepository;

const deviceRulesPr = (number, title, date, models) => ({
  number, title, date, models, mode: 'device_rules', url: pocketPalRulesUrl + '/pull/' + number,
});
const spark25 = ['Spark-X2.5-1.7B', 'Spark-X2.5-4B'];
const spark26 = ['Spark-X2.6-1.7B', 'Spark-X2.6-4B'];

export const verifiedSparkProjects = [
  {
    login: 'a-ghorbani',
    repository: pocketPalRulesRepository,
    url: pocketPalRulesUrl,
    model: 'Spark-X2.5-1.7B',
    models: spark25,
    mode: 'device_rules',
    evidence: pocketPalRulesUrl + '/pull/9',
    supportingEvidence: pocketPalRulesConsumer,
    verifiedOn: '2026-12-23',
    kind: 'owner',
    contributions: [
      deviceRulesPr(9, 'Add gated Spark-X2.5 recommendations', '2026-09-24', spark25),
      deviceRulesPr(10, 'Validate Spark model compatibility rules', '2026-11-04', spark25),
      deviceRulesPr(12, 'Refresh device recommendations and retire superseded Spark-X2.5 presets', '2026-11-24', spark25),
    ],
    context: {
      zh: 'PR #9 为 PocketPal 的 Android 和 iOS 设备档位加入 Spark-X2.5 1.7B 与 4B 的 GGUF 推荐。',
      en: 'PR #9 added Spark-X2.5 1.7B and 4B GGUF recommendations to PocketPal’s Android and iOS device tiers.',
    },
  },
  {
    login: 'dongjiang1989',
    repository: pocketPalRulesRepository,
    url: pocketPalRulesUrl,
    model: 'Spark-X2.6-1.7B',
    models: spark26,
    mode: 'device_rules',
    evidence: pocketPalRulesUrl + '/pull/11',
    supportingEvidence: pocketPalRulesConsumer,
    verifiedOn: '2026-12-23',
    kind: 'contributor',
    contributions: [deviceRulesPr(11, 'Add Spark-X2.6 to Android and iOS device recommendations', '2026-11-05', spark26)],
    context: {
      zh: 'PR #11 为 Android 和 iOS 的中高档设备加入 Spark-X2.6 1.7B，为旗舰档加入 4B，要求 PocketPal 1.17.3 或更新版本。',
      en: 'PR #11 added Spark-X2.6 1.7B to the Android and iOS mid and high tiers, and 4B to the flagship tier, gated to PocketPal 1.17.3 or newer.',
    },
  },
  {
    login: 'FenjuFu',
    repository: 'FenjuFu/Awesome-Astron-Workflow',
    url: 'https://github.com/FenjuFu/Awesome-Astron-Workflow',
    model: 'Spark-X2.6-4B',
    evidence: 'https://github.com/FenjuFu/Awesome-Astron-Workflow/blob/52e43ed0579bfc66ae3c873cf47d31779eee0995/api/_lib/playground-core.js#L3-L25',
    verifiedOn: '2026-12-22',
    kind: 'owner',
    context: { zh: 'Playground 通过讯飞 MaaS 发送模型请求，聊天页也使用该模型作为默认值。', en: 'The playground calls iFLYTEK MaaS. The chat also defaults to this model.' },
  },
  {
    login: 'FenjuFu',
    repository: 'FenjuFu/cileme',
    url: 'https://github.com/FenjuFu/cileme',
    model: 'Spark-X2.6-4B',
    evidence: 'https://github.com/FenjuFu/cileme/blob/ba923c479b55c3a73382b1e76a0a56979993dd46/api/mouthpiece.js#L36-L54',
    supportingEvidence: 'https://github.com/FenjuFu/cileme/blob/ba923c479b55c3a73382b1e76a0a56979993dd46/README.en.md#L26-L32',
    verifiedOn: '2026-12-22',
    kind: 'owner',
    context: { zh: '网页版回复生成调用讯飞 MaaS，Android 版支持导入 Spark 4B GGUF 后端侧推理。', en: 'Web replies use iFLYTEK MaaS. Android supports on-device inference after importing the Spark 4B GGUF.' },
  },
  {
    login: 'FenjuFu',
    repository: 'FenjuFu/ScentMate',
    url: 'https://github.com/FenjuFu/ScentMate',
    model: 'Spark-X2.6-4B',
    evidence: 'https://github.com/FenjuFu/ScentMate/blob/1a12c7ff9a9e45e6e454b33aa562794e2f230219/api/ai.js#L140-L171',
    verifiedOn: '2026-12-22',
    kind: 'owner',
    context: { zh: '香氛顾问请求指定 Spark 4B，结合公开商品来源生成建议。', en: 'The fragrance advisor uses Spark 4B to generate suggestions with public product sources.' },
  },
  {
    login: 'FenjuFu',
    repository: 'FenjuFu/goodaction-ocean-classroom',
    url: 'https://github.com/FenjuFu/goodaction-ocean-classroom',
    model: 'Spark-X2.6-4B',
    evidence: 'https://github.com/FenjuFu/goodaction-ocean-classroom/blob/a4664c1afb0a479af400ec27d0b8eaa2a7fa5077/docs/ASTRON_WORKFLOW.md#L9-L10',
    supportingEvidence: 'https://github.com/FenjuFu/goodaction-ocean-classroom/blob/a4664c1afb0a479af400ec27d0b8eaa2a7fa5077/worker/index.js#L828-L853',
    verifiedOn: '2026-12-22',
    kind: 'owner',
    context: { zh: '蓝海课堂生成结构化课程，提供 Spark MaaS 直连和 Astron Agent 工作流两条调用路径。', en: 'Ocean Classroom generates structured lessons through direct Spark MaaS calls and an Astron Agent workflow.' },
  },
];
