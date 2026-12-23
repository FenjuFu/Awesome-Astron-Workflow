type SparkProjectMode = 'cloud' | 'gguf' | 'device_rules' | 'runtime' | 'compatibility';

export type SparkWikiCase = {
  id: string;
  title: { en: string; zh: string };
  category: { en: string; zh: string };
  models: string[];
  listedOn: string;
  source: { en: string; zh: string };
  evidence: string;
  historical?: boolean;
};

export function mergeSparkWikiCases(github: SparkWikiCase[], hf: SparkWikiCase[] = []) {
  return [...new Map([...github, ...hf].map((entry) => [entry.id, entry])).values()];
}

export type VerifiedSparkProject = {
  repository: string;
  url: string;
  model: string;
  models?: string[];
  mode?: SparkProjectMode;
  evidence: string;
  verifiedOn: string;
  kind: 'owner' | 'contributor';
  supportingEvidence?: string;
  contributions?: { number: number; title: string; url: string; date: string; models: string[]; mode: SparkProjectMode }[];
  context?: { zh: string; en: string };
};

export type SparkProjectAnalysis = Partial<VerifiedSparkProject> & {
  status: 'verified' | 'needs_evidence';
  reason?: string;
  checkedFiles?: number;
};

export const sparkProjectEndpoint = '/api/github/spark-projects';

export function sparkProjectLabels(zh: boolean) {
  return zh ? {
    title: '已核验的 Spark 接入',
    wikiCases: 'Spark Wiki 应用案例',
    wikiListing: 'Wiki 收录于',
    wikiHistory: '历史案例',
    wikiEvidence: '案例证据',
    add: '补充 Spark 项目链接',
    description: '卡片会按 GitHub 用户名自动查找可核验的已合并 PR。还可以粘贴仓库链接，核验后登录补录其他项目。',
    rulesTitle: '核验与补录规则',
    rules: [
      '仓库须公开且未归档。支持 Spark-X2.5、Spark-X2.6 的 1.7B 或 4B 云端调用，以及加载 XHToken GGUF 的端侧接入。',
      '源码须能看出所用模型和实际调用。若模型只在 README 或注释中提到，请补充调用源码链接。',
      '客户端已经采用的设备适配、兼容性校验和默认模型推荐规则也计入。以 PocketPal 为例，需核验规则文件与客户端的读取路径。',
      '系统核验默认分支。可用同仓库默认分支或固定提交的源码链接指明文件位置。Fork 需提供区别于上游的 Spark 接入证据。',
      '手动补录非本人仓库时，须附上你发起且已合并的 PR，证明你修改了 Spark 调用、适配或推荐规则。',
    ],
    repo: 'GitHub 项目链接',
    source: '调用源码或规则文件链接（选填）',
    pull: '你的已合并 PR（非本人仓库）',
    submit: '补录到我的卡片',
    sending: '正在补录…',
    analyzing: '正在读取公开仓库并检查 Spark 接入证据…',
    signedOut: '请登录 GitHub 后补录。',
    signIn: '登录 GitHub',
    verified: '符合接入规则',
    needs_evidence: '需补充证据',
    received: '已补录到你的卡片。',
    incomplete: (n: number) => '已检查 ' + n + ' 个文件。请补上实际调用的源码或客户端使用的规则文件链接。',
    fork: '当前证据未显示与上游有区别的 Spark 接入。请补充你修改的源码链接。',
    partial: '部分已核验项目暂未加载。',
    retry: '重试',
    proof: '接入证据',
    deviceRules: '设备规则',
    runtime: '运行时与部署适配',
    compatibility: '兼容性修复',
    consumer: '客户端读取证据',
    example: '示例：PocketPal 设备规则',
    records: (n: number) => n + ' 项已合并贡献',
    moreRecords: (n: number) => '查看全部 ' + n + ' 项贡献',
    lookingUp: '正在查找公开的 Spark 贡献…',
    found: (n: number) => '查看全部 ' + n + ' 个项目',
    on: (date: string) => '核验于 ' + date + ' UTC',
  } : {
    title: 'Verified Spark integrations',
    wikiCases: 'Spark Wiki application cases',
    wikiListing: 'Wiki listing',
    wikiHistory: 'Historical case',
    wikiEvidence: 'Case evidence',
    add: 'Submit a Spark project',
    description: 'The card finds verifiable merged PRs for your GitHub username. You can also verify a repository link and sign in to add another project.',
    rulesTitle: 'Verification and submission rules',
    rules: [
      'Use a public, unarchived GitHub repository. Supported integrations include cloud calls to Spark-X2.5 or Spark-X2.6 (1.7B or 4B), or on-device code that loads the XHToken GGUF.',
      'Show the model and the call in source code. If the model only appears in a README or comment, link to the code that calls it.',
      'Device compatibility, validation and model recommendation rules count when a client uses them. PocketPal is an example with both public rules and client source.',
      'DevStats verifies the default branch. Point to a file in the same repository on its default branch or at a pinned commit. For forks, show a Spark integration that differs from upstream.',
      'To manually add a repository you do not own, include a merged PR you authored that changes its Spark integration, compatibility or recommendation rules.',
    ],
    repo: 'GitHub repository URL',
    source: 'Source code or rules file link (optional)',
    pull: 'Your merged PR (for repositories you do not own)',
    submit: 'Add to my card',
    sending: 'Adding…',
    analyzing: 'Reading the public repository and checking its Spark integration…',
    signedOut: 'Sign in with GitHub to add the project.',
    signIn: 'Sign in with GitHub',
    verified: 'Integration verified',
    needs_evidence: 'More evidence needed',
    received: 'Added to your contribution card.',
    incomplete: (n: number) => 'Checked ' + n + ' files. Add a link to the code that calls the model or to the rules the client reads.',
    fork: 'The evidence does not show a Spark integration distinct from the upstream repository. Link the source you changed.',
    partial: 'Some verified projects could not be loaded.',
    retry: 'Retry',
    proof: 'Integration evidence',
    deviceRules: 'Device rules',
    runtime: 'Runtime and deployment',
    compatibility: 'Compatibility fix',
    consumer: 'Client source evidence',
    example: 'Example: PocketPal device rules',
    records: (n: number) => n + (n === 1 ? ' merged contribution' : ' merged contributions'),
    moreRecords: (n: number) => 'View all ' + n + ' contributions',
    lookingUp: 'Finding public Spark contributions…',
    found: (n: number) => 'See all ' + n + ' projects',
    on: (date: string) => 'Verified ' + date + ' UTC',
  };
}

export function sparkProjectError(code: string, zh: boolean) {
  const errors: Record<string, [string, string]> = {
    sign_in_required: ['登录 GitHub 后继续。', 'Sign in with GitHub to continue.'],
    account_mismatch: ['请在你自己的贡献卡片提交。', 'Open your own contribution card to submit.'],
    invalid_repository_link: ['请输入公开 GitHub 仓库的主页链接。', 'Enter the URL of a public GitHub repository.'],
    repository_ineligible: ['请选择公开且仍在维护的仓库。', 'Choose a public repository that has not been archived.'],
    public_evidence_unavailable: ['GitHub 的公开仓库或证据暂时无法读取。', 'The public repository or source evidence could not be read.'],
    invalid_source_link: ['请输入该仓库默认分支或固定提交的 GitHub 源码文件链接。', 'Use a source file URL from the repository’s default branch or a pinned commit.'],
    invalid_pull_link: ['请输入同一仓库的 GitHub PR 链接。', 'Enter a pull request from the same repository.'],
    contribution_proof_required: ['非本人仓库需要你提交并已合并的 Spark 接入 PR。', 'A repository you do not own requires a merged PR you authored for the Spark integration.'],
  };
  return (errors[code] ?? ['暂时无法完成，请重试。', 'Temporarily unavailable. Try again.'])[zh ? 0 : 1];
}

export function sparkProjectSignIn(path: string) {
  return '/api/github/login?' + new URLSearchParams({ from: path });
}
