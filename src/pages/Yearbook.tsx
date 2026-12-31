import { useSearchParams } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, ArrowDown, ArrowUp, ArrowUpRight, BookOpen, UserRound } from 'lucide-react';
import { achievements } from './yearbookAchievements';
import { useYearbookSound } from './useYearbookSound';
import history from './yearbookHistory.json';
import MatchIntro from './MatchIntro';
import './Yearbook.css';
import YearbookPoster from './YearbookPoster';

const discussions = 'https://github.com/orgs/iflytek/discussions/';
const personal = 'https://www.awesome-astron-workflow.dev/DevStats';
// Tracker 1ef81c90c7d32c94172869bb7272bbca2f92cb21, fullstars + daily events.
// Normalize renamed repositories, deduplicate by repo, login and UTC timestamp.
const monthlyStars = [773, 665, 1891, 3550, 1501, 522, 3500, 479, 1237, 862, 472, 567];
const monthlyMerges = [235, 98, 381, 220, 95, 152, 119, 188, 114, 145, 224, 218];
// Daily UTC observations since September 1. The closing snapshot adds December 31.
const finalDownloads: number[] = [12993188, 12914423, 5210799];
const historySeries = history.map((series, index) => finalDownloads.length ? [...series, [121, finalDownloads[index]]] : series);
const lastDay = historySeries[0][historySeries[0].length - 1][0];
const githubPeriod = 'GitHub · 2026.01.01 — 12.31 11:16 UTC';
const openedIssues = '812';
function yearbookChapters(en: boolean) {
  return [
    { name: en ? 'Cover' : '序章', art: 'explorer', caption: en ? 'The journey begins' : '一起出发', title: en ? 'iFLYTEK Open Source Yearbook' : '讯飞开源年鉴',
      body: en ? 'Our projects climbed GitHub Trending in spring. By winter, Spark downloads had passed ten million. See what we built together.' : '从春天接连登上趋势榜，到冬天星火模型下载突破千万。翻开这一年，看看我们一起做成的事。' },
    { name: en ? 'Code' : '协作', art: 'wiki-case', caption: githubPeriod, title: '2,189 ' + (en ? 'merged PRs' : '次合并'),
      body: en ? 'Contributors fixed bugs and reviewed code across 15 repositories, from Astron Agent, Astron RPA and SkillHub to Domux, MemFlywheel and Spark.' : '从 Astron Agent、Astron RPA 和 SkillHub，到 Domux、MemFlywheel 和星火模型，讯飞开源生态的 15 个跟踪仓库里，大家一起修复问题、评审代码，把改动合进了项目。',
      rows: [[en ? '15 repositories' : '15 个仓库', en ? 'Merged PRs' : '合并 PR', '2,189'], [en ? 'Same period' : '同期', en ? 'New issues' : '新建 Issue', openedIssues]],
      link: 'https://github.com/iflytek', action: en ? 'Explore our projects' : '探索讯飞开源项目' },
    { name: en ? 'Stars' : '星标', art: 'streak', caption: githubPeriod, title: '16,019 ' + (en ? 'stars' : '次点亮'),
      link: 'https://www.awesome-astron-workflow.dev/galaxy', action: en ? 'Explore Galaxy' : '探索协作星图' },
    { name: en ? 'Milestones' : '里程碑', art: 'bookmark', caption: en ? 'Year in review' : '年度成就册', title: `${achievements.length} ${en ? 'milestones' : '个高光时刻'}`,
      body: en ? 'Three projects made Gitee’s AI Top 10. Spark closed the year with an edge AI innovation award. Pick a project to explore its milestones.' : '从年初三个项目入选 Gitee 人工智能十强，到年末星火模型获评中国边缘 AI 算力年度创新产品。选一个项目，翻看它的年度记录。' },
    { name: en ? 'Projects' : '项目', gallery: 'readmes' as const },
    { name: en ? 'Ecosystem' : '生态', gallery: 'community' as const },
    { name: en ? 'Winners' : '共创', gallery: 'winners' as const },
    { name: en ? 'Models' : '模型', art: 'modding', caption: 'Hugging Face · 12.31 UTC', title: '12,914,423 ' + (en ? 'downloads' : '次下载'),
      body: en ? 'Community derivatives accounted for 59.7% of Spark-X2.5 and Spark-X2.6 downloads on Hugging Face. Quantization, fine-tuning and format conversions brought Spark to more devices.' : 'Spark-X2.5 和 Spark-X2.6 在 Hugging Face 的累计下载里，59.7% 来自社区衍生模型。开发者用量化、微调和格式转换，让星火跑进更多设备。',
      rows: [[en ? 'Official' : '官方', en ? '26 models' : '26 个模型仓', '5,210,799'], [en ? 'Community' : '社区', en ? '471 derivatives' : '471 个衍生仓', '7,703,624']],
      link: 'https://huggingface.co/XHToken', action: en ? 'Explore Spark models' : '探索星火模型' },
    { name: en ? 'Awards' : '现场', gallery: 'awards' as const },
    { name: en ? 'Grants' : '贡献者', gallery: 'grants' as const },
    { name: en ? 'Finale' : '尾声', art: 'threads', caption: en ? 'For everyone who took part' : '写给每一位参与者', title: en ? 'Your page in the yearbook' : '这一年，也有你的一页',
      body: en ? 'Which change do you remember best? Who helped you solve a hard problem? Use your GitHub or Hugging Face account to see your recap and read a letter from Spark.' : '哪一次提交让你印象最深？又和谁一起解决了难题？用 GitHub 或 Hugging Face 账号，打开你的贡献卡片，收下星火写给你的信。',
      link: personal, action: en ? 'Open my recap' : '打开我的年度回顾' },
  ];
}

const projects = [...new Set(achievements.map(([, project]) => project))];

function AchievementBook({ en }: { en: boolean }) {
  const projectName = (name: string) => en && name === '讯飞开源' ? 'iFLYTEK' : name;
  const dialog = useRef<HTMLDialogElement>(null);
  const [project, setProject] = useState('');
  const records = achievements.filter(([, group]) => !project || project === group);
  function show(group: string) {
    setProject(group);
    if (!dialog.current?.open) dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  return <>
    <div className="yb-projects">
      {projects.map(group => <button key={group} onClick={() => show(group)}>
        {projectName(group)}<b>{achievements.filter(([, name]) => name === group).length}</b>
      </button>)}
    </div>
    <button className="yb-action" onClick={() => show('')}>{en ? 'All milestones' : '全部里程碑'} <BookOpen size={18}/></button>
    <dialog className="yb-records" ref={dialog} aria-label={en ? 'Milestone archive' : '年度成就册'}>
      <div>
        <select aria-label={en ? 'Filter by project' : '筛选项目'} value={project} onChange={event => show(event.target.value)}>
          <option value="">{en ? 'All milestones' : '全部里程碑'}</option>
          {projects.map(group => <option key={group} value={group}>{projectName(group)}</option>)}
        </select>
        <button onClick={() => dialog.current?.close()}>{en ? 'Close ×' : '关闭 ×'}</button>
      </div>
      <ol>{records.map(([date, group, title, source, english]) =>
        <li key={group + title}><a href={source} target="_blank" rel="noopener noreferrer">
          <span>{date} · {projectName(group)}</span>
          <strong>{en ? english : title} ↗</strong>
        </a></li>)}</ol>
    </dialog>
  </>;
}

function MonthlyChart({ en, active, values, unit }: { en: boolean; active: boolean; values: number[]; unit: string }) {
  const [month, setMonth] = useState(11);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!active || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setMonth(0);
    let step = 0;
    timer.current = window.setInterval(() => {
      setMonth(++step);
      if (step === 11) window.clearInterval(timer.current);
    }, 520);
    return () => window.clearInterval(timer.current);
  }, [active]);
  const monthLabel = (i: number) => en ? new Date(2026, i).toLocaleString('en-US', { month: 'short' }) : `${i + 1} 月`;
  const total = values.slice(0, month + 1).reduce((sum, count) => sum + count, 0);
  return <div className="yb-chart">
    <output>{monthLabel(month)} · {values[month].toLocaleString('en-US')} {en ? '' : '次'}{unit} · {en ? 'Total' : '累计'} {total.toLocaleString('en-US')}</output>
    <div>
      {values.map((count, index) => <button key={index} aria-pressed={month === index}
        aria-label={`${monthLabel(index)} ${count} ${unit}`} onClick={() => { window.clearInterval(timer.current); setMonth(index); }}>
        <span style={{ height: count / Math.max(...values) * 84 + '%', opacity: index > month ? .2 : 1 }}/>
        {index + 1}
      </button>)}
    </div>
  </div>;
}

function GalaxyFilm({ active, en }: { active: boolean; en: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const player = video.current!;
    if (active) void player.play().catch(() => undefined);
    else player.pause();
  }, [active]);
  return <figure>
    <video ref={video} src="/yearbook/galaxy.mp4" poster="/yearbook/galaxy.jpg" muted loop playsInline preload="none"
      aria-label={en ? 'Galaxy overview, Astron Agent, SkillHub and Astron RPA' : '协作星图全景、Astron Agent、SkillHub 和 Astron RPA'}/>
    <figcaption>{en ? 'Galaxy · Overview and OpenRank top 3 · Dec 31 UTC' : 'Galaxy · 全景与 OpenRank 前三名 · 12.31 UTC'}</figcaption>
  </figure>;
}

function DownloadCharts({ active, en }: { active: boolean; en: boolean }) {
  const downloadLabels = en ? ['All channels + HF community', 'HF official + community', 'HF official · XHToken'] : ['全渠道 + HF 社区', 'HF 官方 + 社区', 'HF 官方 · XHToken'];
  const downloadNotes = en ? ['Downloads and pulls across six platforms', 'Official and derivative models', 'Official model downloads'] : ['六个平台下载及拉取', '官方与社区衍生模型累计下载', '官方模型累计下载'];


  return <div className="yb-lines">
    {downloadLabels.map((label, i) => {
      const values = historySeries[i];
      const peak = Math.ceil(Math.max(...values.map(point => point[1])) / 2000000) * 2000000;
      const points = values.map(([day, value]) => `${42 + day / lastDay * 270},${152 - value / peak * 140}`).join(' ');
      return <div key={label}>
        <h2>{label}</h2>
        <strong>{values[values.length - 1][1].toLocaleString('en-US')}</strong>
        <svg viewBox="0 0 320 180" role="img" aria-label={label + (en ? ' cumulative trend' : '累计趋势')}>
          {[0, .5, 1].map(t => <g key={t}>
            <line x1="42" x2="312" y1={152 - 140*t} y2={152 - 140*t} stroke="#dacfe7"/>
            <text x="37" textAnchor="end" y={156 - 140*t}>{peak * t / 1000000}M</text>
          </g>)}
          <polyline key={String(active)} className={active ? 'yb-rise' : ''} points={points} pathLength="1" fill="none"
            stroke="#7343bf" strokeWidth="3" strokeLinejoin="round"/>
          {['9/1','10/1','11/1','12/1','12/' + (lastDay - 90)].map((label, j) =>
            <text key={label} x={[42,109,178,245,318][j]} y="173" textAnchor={j === 4 ? 'end' : 'middle'}>{label}</text>)}
        </svg>
        <p>{downloadNotes[i]}</p>
      </div>;
    })}
  </div>;
}

function galleryData(en: boolean) {
  const photos = [
    {
      image: '/yearbook-awards/jinsuan.jpg', title: en ? 'Spark wins the Jinsuan Award' : '星火捧起金算奖',
      label: '09.11 SparkLLM',
      body: en ? 'XHToken received the Jinsuan Award for on-device AI innovation at the 2026 Global Edge AI Computing Conference.' : '在 2026 全球边缘 AI 算力大会上，词元星火凭借端侧智能领域的创新，获得金算奖「端侧智能创新奖」。',
      source: discussions + '15', credit: en ? 'iFLYTEK Open Source Report' : '讯飞开源双周报',
    },
    {
      image: '/yearbook-awards/trophies.png', title: en ? 'Two awards, one community' : '两座奖杯，一份心意',
      label: '10.30 · 11.14 Astron Agent',
      body: en ? 'Astron Agent won third prize in Shanghai and an Excellence Award at the OpenAtom Competition. The team allocated the entire CNY 12,000 in after-tax prizes to contributor grants.' : '上海开源软件应用创新大赛开源 AI 工具赛道三等奖、第四届开放原子大赛开源基础软件与解决方案赛道优秀奖。团队将两笔税后奖金共 12,000 元列入社区贡献激励计划。',
      source: discussions + '22', credit: en ? 'Astron Agent maintainers' : 'Astron Agent 维护团队',
    },
    {
      image: '/yearbook-awards/opengood.png', title: en ? 'Open source for good' : '开源公益优秀案例',
      label: '11.15 HER Hack-Astron',
      body: en ? 'KaiYuanShe recognized HER Hack-Astron, an open source challenge for women developers, as an outstanding OpenGood project.' : '开源社将 OpenGood 优秀开源公益案例证书颁给讯飞开源的 HER Hack-Astron 女性开发者开源挑战计划。',
      source: discussions + '18', credit: en ? 'KaiYuanShe' : '开源社',
    },
    {
      image: '/yearbook-ascend-2026.jpg', title: en ? 'XHToken on stage' : '领奖台上的词元星火',
      label: en ? 'Dec 12 · Ascend Open Source Conference' : '12.12 昇腾开源软件大会',
      body: en ? 'XHToken received the Ascend Qiming Award for outstanding contributions to the open source community in Beijing.' : '在北京举行的昇腾开源软件大会上，词元星火获得昇腾开源启明奖「开源社区杰出贡献单位」。图为获奖团队与开发者的颁奖合影。',
      source: discussions + '21', credit: en ? 'Huawei Computing' : '华为计算',
    },
    {
      image: '/yearbook-awards/edge-ai.jpg', title: en ? 'Innovation of the Year' : '年度创新产品',
      label: '12.19 SparkLLM',
      body: en ? 'SparkLLM’s open on-device models won China Edge AI Computing Innovation Product of the Year.' : '在边缘计算社区主办的 2026 中国边缘 AI 年会上，SparkLLM 端侧开源模型获评「中国边缘 AI 算力年度创新产品」。',
      source: 'https://www.bagevent.com/event/9257866', credit: en ? 'XHToken' : '词元星火',
    },
  ];

  const blog = 'https://opensource.iflytek.com/blog/';
  const galleries = {
    awards: photos,
    winners: [
      { image: '/yearbook/winner-1.png', title: en ? 'Fangxu · Aromatherapy companion' : '芳绪 · 情绪香薰陪伴', label: en ? 'HER Hack-Astron · Round 1 winner' : 'HER Hack-Astron · 第 1 期优胜奖',
        body: en ? 'Fangxu explores how aromatherapy might offer emotional support. The organizers announced it as the first winning entry.' : '第一期优胜作品用香薰陪伴回应情绪需求。图为主办方公布的获奖记录。',
        source: 'https://github.com/iflytek/astron-agent/issues/1482#issuecomment-4942166917' },
      { image: '/yearbook/winner-2.png', title: en ? 'End-to-end tracing with Langfuse' : 'Langfuse 端到端追踪', label: en ? 'HER Hack-Astron · Round 2 winner' : 'HER Hack-Astron · 第 2 期优胜奖',
        body: en ? 'A Langfuse integration traces a request through Astron Agent, step by step.' : '把 Langfuse 接入 Astron Agent，沿着一次请求查看智能体的执行轨迹。',
        source: 'https://github.com/iflytek/astron-agent/pull/1607' },
      { image: '/yearbook/winner-3.png', title: en ? 'Safe schedule changes' : '安全变更工作流调度', label: en ? 'HER Hack-Astron · Round 3 winner' : 'HER Hack-Astron · 第 3 期优胜奖',
        body: en ? 'Dolphin MCP Pilot backs up an Apache DolphinScheduler workflow before changing its schedule, then tests recovery.' : '用 Dolphin MCP Pilot 调整 Apache DolphinScheduler 的任务时间，先备份工作流定义，再验证恢复步骤。',
        source: 'https://github.com/iflytek/dolphin-mcp-pilot/pull/39' },
      { image: '/yearbook/winner-4.png', title: 'Domux SeniorSafe', label: en ? 'HER Hack-Astron · Round 4 winner' : 'HER Hack-Astron · 第 4 期优胜奖',
        body: en ? 'The author compared two inference pipelines across 80 smart home scenarios on a consumer CPU.' : '在消费级 CPU 上测试 80 个智能家居场景，比较两种推理流程的安全表现。',
        source: 'https://huggingface.co/iFlytekOpenSource/Domux/discussions/7' },
      { image: '/yearbook/winner-5.png', title: en ? 'Tool use on Apple M3' : 'Apple M3 上的工具调用', label: en ? 'HER Hack-Astron · Round 5 winner' : 'HER Hack-Astron · 第 5 期优胜奖',
        body: en ? 'The author ran 96 English and Chinese trials on an Apple M3 to study when the model should call a tool or hold back.' : '在 Apple M3 上跑了 96 次中英文推理，观察模型什么时候该调用工具、什么时候该停下。',
        source: 'https://huggingface.co/XHToken/Spark-X2.5-1.7B/discussions/1' },
      { image: '/yearbook/winner-6.png', title: en ? 'Math reasoning with Spark' : 'Spark 数学推理实验', label: en ? 'HER Hack-Astron · Round 6 winner' : 'HER Hack-Astron · 第 6 期优胜奖',
        body: en ? 'All 63 tool calls succeeded. Why did Spark-X2.5 still get some answers wrong? The author traced each calculation.' : '63 次工具调用全部成功，为什么数学题还会答错？作者逐例检查了 Spark-X2.5 的推理过程。',
        source: 'https://huggingface.co/XHToken/Spark-X2.5-4B/discussions/19' },
      { image: '/yearbook/winner-7.png', title: en ? 'Recruitment Fairness Lens' : '招聘公平镜', label: en ? 'HER Hack-Astron · Round 7 winner' : 'HER Hack-Astron · 第 7 期优胜奖',
        body: en ? 'A local model flags wording that may reflect bias, giving reviewers a way to check the original job posting.' : '把招聘信息交给本地模型，标出可能带有偏见的措辞，让审阅者回看原文。',
        source: 'https://huggingface.co/XHToken/Spark-X2.6-4B/discussions/27' },
      { image: '/yearbook/winner-8.png', title: en ? 'CrossFoot-Local' : '三表验真台', label: en ? 'HER Hack-Astron · Round 8 winner' : 'HER Hack-Astron · 第 8 期优胜奖',
        body: en ? 'Spark and SkillHub reconcile three financial statements on an Apple M4 and link each amount to its source.' : '在 Apple M4 上用 Spark 和 SkillHub 核对三张财务报表，把每个提取的金额关联到原文。',
        source: 'https://huggingface.co/XHToken/Spark-X2.6-4B/discussions/57' },
      { image: '/yearbook/winner-9.png', title: 'SensorProof', label: en ? 'HER Hack-Astron · Round 9 winner' : 'HER Hack-Astron · 第 9 期优胜奖',
        body: en ? 'SensorProof checks real iPhone barometer and accelerometer readings for anomalies and missing samples.' : '用 iPhone 气压计和加速度计的实测记录，检查传感器读数的异常与缺口。',
        source: 'https://huggingface.co/XHToken/Spark-X2.6-4B-GGUF/discussions/16' },
    ],
    readmes: [
      { image: '/yearbook/astron-agent.png', title: 'Astron Agent', label: '04.03 · GitHub Trending #1', source: 'https://github.com/iflytek/astron-agent#readme' },
      { image: '/yearbook/astron-rpa.png', title: 'Astron RPA', label: '04.04 · GitHub Trending #2', source: 'https://github.com/iflytek/astron-rpa#readme' },
      { image: '/yearbook/skillhub.png', title: 'SkillHub', label: '05.30 · GitHub Trending #2', source: 'https://github.com/iflytek/skillhub#readme' },
    ],
    community: [
      { image: '/yearbook/aaif-skillhub.png', title: 'SkillHub · AAIF', label: en ? 'Jul 14 · Agentic AI Foundation' : '07.14 · 智能体 AI 基金会',
        body: en ? 'SkillHub joined the Agentic AI Foundation as an Associate Member to collaborate on open agent skills.' : 'SkillHub 以关联会员身份加入智能体 AI 基金会（AAIF），与全球开发者共同推进智能体技能的开放协作。',
        source: blog + 'skillhub-joins-aaif' },
      { image: '/yearbook/astron-agent-cncf.png', title: 'Astron Agent · CNCF', label: en ? 'Jul 16 · CNCF Landscape' : '07.16 · 云原生全景图',
        body: en ? 'The CNCF Landscape now lists Astron Agent under AI Native workflow orchestration.' : 'Astron Agent 进入 CNCF 云原生全景图。开发者可以在 AI Native 的工作流编排分类下找到它，与其他智能体构建工具一同选型。',
        source: blog + 'astron-agent-joins-cncf-landscape' },
      { image: '/yearbook/iflytek-ospo-landscape.png', title: en ? 'iFLYTEK · OSPO Landscape' : '讯飞开源 · OSPO Landscape', label: en ? 'Oct 10 · iFLYTEK Open Source' : '10.10 · 讯飞开源公告',
        body: en ? 'The TODO Group added iFLYTEK to the OSPO Adopter category of its OSPO Landscape.' : '科大讯飞加入 TODO Group 的 OSPO Landscape，收录在 OSPO Adopter 分类，与全球开源项目办公室分享开源治理实践。',
        source: blog + 'iflytek-joins-ospo-landscape' },
    ],
    grants: [
      { image: '/yearbook/grant20.png', title: en ? 'Youth open source fund' : '青年开源专项基金', label: en ? 'CNY 9,600 · Fund allocation' : '¥9,600 · 基金分配表', source: discussions + '20' },
      { image: '/yearbook/grant22.png', title: en ? 'Two competition prizes' : '两项赛事奖金', label: en ? 'CNY 12,000 · Prize allocation' : '¥12,000 · 奖金分配表', source: discussions + '22' },
    ],
  };

  return galleries;
}

const localizedGalleries = { en: galleryData(true), zh: galleryData(false) };
type GalleryName = keyof typeof localizedGalleries.zh;

function PhotoGallery({ name, active, en }: { en: boolean; name: GalleryName; active: boolean }) {
  const galleries = en ? localizedGalleries.en : localizedGalleries.zh;
  const slides = galleries[name];
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState(document.hidden);
  const frame = useRef<HTMLDivElement>(null);
  const slide = slides[index];
  const scrolling = name === 'grants' || name === 'readmes';
  const duration = name === 'grants' ? 28000 : name === 'readmes' ? 8500 : 5500;

  useEffect(() => {
    const visibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, []);

  useEffect(() => {
    if (!active || hidden) return;
    const images = frame.current!.querySelectorAll('img');
    const image = images[index];
    const next = (index + 1) % slides.length;
    let disposed = false;
    let animation: Animation | undefined;
    let timer: number;
    async function show() {
      await image.decode().catch(() => undefined);
      if (disposed) return;
      if (scrolling && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const end = 'translateY(min(0px, calc(var(--frame-height) - 100%)))';
        animation = image.animate([
          { transform: 'translateY(0)', offset: .13 },
          { transform: end, offset: .92 },
          { transform: end, offset: 1 },
        ], { duration, fill: 'forwards' });
      }
      timer = window.setTimeout(async () => {
        await images[next].decode().catch(() => undefined);
        if (!disposed) setIndex(next);
      }, duration);
    }
    void show();
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      animation?.cancel();
    };
  }, [active, hidden, index, slides, scrolling, duration]);

  const award = 'credit' in slide ? slide : null;
  const title = { winners: en ? 'From code to real devices' : '把代码带到真机上', readmes: en ? 'On GitHub Trending' : '接力登上全球趋势榜', community: en ? 'Joining global communities' : '走进更大的社区', grants: en ? 'Community grants' : '让奖金回到社区', awards: slide.title }[name];
  return <article className={`yb-gallery yb-${name}`} aria-label={title}>
    <div className="yb-copy">
      <small>✦ {slide.label}</small>
      <h1>{title}</h1>
      {name === 'readmes' && <>
        <p>{en ? 'Astron Agent and Astron RPA reached the daily GitHub Trending chart on consecutive days in April. SkillHub took second place in May.' : '4 月，Astron Agent 和 Astron RPA 接连登上 GitHub 趋势日榜。5 月，SkillHub 也冲进前二。'}</p>
        <dl>{galleries.readmes.map((item, i) =>
          <div key={item.title} aria-current={i === index ? 'step' : undefined}>
            <dt>{item.label.slice(0, 5)}</dt><dd>{item.title}</dd><dd>{item.label.slice(-2)}</dd>
          </div>)}</dl>
      </>}
      {name === 'grants' && <>
        <p>{en ? 'Astron Agent shared two grants with contributors. Each round covered 199 GitHub accounts.' : 'Astron Agent 维护团队把青年开源专项基金和两项赛事奖金的税后款项用于社区激励。两轮各有 199 个 GitHub 账号入选。'}</p>
        <dl>
          <div aria-current={index === 0 ? 'step' : undefined}><dt>{en ? 'Youth fund' : '青年开源专项基金'}</dt><dd>¥9,600</dd></div>
          <div aria-current={index === 1 ? 'step' : undefined}><dt>{en ? 'Competition prizes' : '两项赛事奖金'}</dt><dd>¥12,000</dd></div>
          <div><dt>{en ? 'Total allocated' : '两轮分配合计'}</dt><dd>¥21,600</dd></div>
        </dl>
      </>}
      {'body' in slide && <p>{slide.body}</p>}
      {name === 'grants' ? <>
        <a className="yb-action" href={discussions + '20'}>{en ? 'Fund grants' : '基金分配公告'}<ArrowUpRight size={18}/></a>
        <a className="yb-action" href={discussions + '22'}>{en ? 'Prize grants' : '赛事奖金公告'}<ArrowUpRight size={18}/></a>
      </> : <a className="yb-action" href={slide.source} target="_blank" rel="noreferrer">
        {name === 'readmes' ? (en ? 'View README' : '查看 README') : name === 'community' ? (en ? 'Read the story' : '阅读官网博客') : (en ? 'View source' : '查看出处')}<ArrowUpRight size={18}/>
      </a>}
    </div>
    <figure>
      <div className="yb-frame" ref={frame}>
        {slides.map((item, i) => <img key={item.image} src={item.image} alt={item.title}
          loading={active ? 'eager' : 'lazy'} aria-hidden={index !== i}/>)}
      </div>
      <figcaption>{award ? (en ? 'Source · ' : '图源 · ') + award.credit : slide.title}</figcaption>
    </figure>
  </article>;
}

function usePaperTrail() {
  const book = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = book.current!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let previous = 0;
    function sparkle(x: number, y: number) {
      const now = performance.now();
      if (reduced.matches || now - previous < 32) return;
      previous = now;
      const star = document.createElement('i');
      star.className = 'yb-star';
      star.textContent = '✦';
      star.style.left = x + 'px';
      star.style.top = y + 'px';
      element.append(star);
      const drift = Math.sin(now / 80) * 24;
      const animation = star.animate([
        { transform: 'translate(-50%, -50%) scale(.35)', opacity: 0 },
        { opacity: .95, offset: .2 },
        { transform: 'translate(' + drift + 'px, -44px) rotate(95deg)', opacity: 0 },
      ], { duration: 540 });
      animation.onfinish = () => star.remove();
    }
    function touch(event: TouchEvent) {
      const point = event.touches[0];
      if (point) sparkle(point.clientX, point.clientY);
    }
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey) sparkle(event.clientX, event.clientY);
    }
    element.addEventListener('touchmove', touch, { passive: true });
    element.addEventListener('wheel', wheel, { passive: true });
    return () => {
      element.removeEventListener('touchmove', touch);
      element.removeEventListener('wheel', wheel);
    };
  }, []);
  return book;
}

export default function Yearbook() {
  const [params, setParams] = useSearchParams();
  const en = params.get('lang') === 'en';
  const chapters = yearbookChapters(en);
  function switchLanguage() {
    const next = new URLSearchParams(params);
    next.set('lang', en ? 'zh' : 'en');
    setParams(next, { replace: true, preventScrollReset: true });
  }
  const book = usePaperTrail();
  const [current, setCurrent] = useState(0);
  const sound = useYearbookSound(current);
  const [intro, setIntro] = useState(true);
  const scope = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const title = document.title;
    document.title = en ? '2026 iFLYTEK Open Source Yearbook' : '2026 讯飞开源年鉴';
    const reader = book.current!;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) setCurrent(Number((entry.target as HTMLElement).dataset.page));
      }
    }, { root: reader, rootMargin: '-35% 0px -35% 0px' });
    book.current?.querySelectorAll('section').forEach(page => observer.observe(page));
    return () => {
      document.title = title;
      observer.disconnect();
    };
  }, [book, en]);
  function turn(index: number) {
    setOpen(false);
    book.current?.querySelectorAll('section')[index]?.scrollIntoView();
  }
  return <>
    {intro && <MatchIntro en={en} switchLanguage={switchLanguage} ignite={sound.ignite} chime={sound.tap} enter={() => setIntro(false)}/>}
    <main className="yb" ref={book} lang={en ? "en" : "zh-CN"} tabIndex={0} onClick={event => {
    if (event.target instanceof Element && event.target.closest('.yb-chart button, .yb-projects button, .yb-menu, dialog button, footer button:first-of-type')) {
      sound.tap();
    }
  }} onKeyDown={event => {
    if (event.key === 'Escape') setOpen(false);
  }}>
    <header>
      <button className="yb-brand" onClick={() => turn(0)}><img src="/yearbook/iflytek.png" alt={en ? 'iFLYTEK Open Source' : '讯飞开源'}/>
        <img src="/yearbook/sparkllm.png" alt="SparkLLM"/>
      </button>
      <button className="yb-menu" aria-expanded={open} onClick={() => setOpen(!open)}><BookOpen size={16}/>{en ? 'Menu' : '目录'}</button>
      <nav aria-label={en ? 'Chapters' : '年鉴目录'} className={open ? 'expanded' : ''}>
        {chapters.map(({name}, i) => <button key={i} aria-current={current === i ? 'step' : undefined}
          onClick={() => turn(i)}>{name}</button>)}
      </nav>
      <button className="yb-language" onClick={switchLanguage}>{en ? '中文' : 'EN'}</button>
      <button className="yb-sound" aria-label={en ? 'Music and sound effects' : '背景音乐与音效'} aria-pressed={sound.playing}
        title={sound.playing ? en ? 'Turn sound off' : '关闭音乐与音效' : en ? 'Turn sound on' : '开启音乐与音效'} onClick={sound.toggle}>
        {sound.playing ? <Volume2 size={19}/> : <VolumeX size={19}/>}
      </button>
      {sound.failed && <span className="yb-sound-error" role="status">{en ? 'Audio unavailable. Tap to retry.' : '声音加载失败，请点击重试'}</span>}
      <a className="yb-person" href={personal}><UserRound size={16}/><span>{en ? 'My recap' : '个人年度报告'}</span><ArrowUpRight size={15}/></a>
    </header>
    {chapters.map((chapter, i) => <section key={chapter.gallery ?? chapter.art} data-page={i} aria-label={chapter.name}>
      {chapter.gallery ? <PhotoGallery en={en} name={chapter.gallery} active={current === i && !open}/> : <article className={'yb-' + chapter.art}>
        <div className="yb-copy">
          {i === 0 ? <div className="yb-year">2026</div> : <small>✦ {chapter.caption}</small>}
          <h1>{chapter.title}</h1>
          {chapter.body && <p>{chapter.body}</p>}
          {chapter.art === 'streak' && <MonthlyChart en={en} active={current === i} values={monthlyStars} unit=" Star"/>}
          {chapter.rows && <dl>{chapter.rows.map(([date, label, value]) =>
            <div key={date}><dt>{date}</dt><dd>{label}</dd><dd>{value}</dd></div>)}</dl>}
          {chapter.art === 'bookmark' ? <AchievementBook en={en}/> : chapter.link ? <a className="yb-action" href={chapter.link}> {chapter.action}<ArrowUpRight size={18}/></a>
            : <button className="yb-action" onClick={() => turn(1)}>{en ? 'Open yearbook' : '翻开年鉴'}<ArrowDown size={18}/></button>}
          {chapter.art === 'threads' && <YearbookPoster key={en ? 'en' : 'zh'} en={en}
            stars={monthlyStars} merges={monthlyMerges} downloads={finalDownloads}
            issues={openedIssues} cutoff={githubPeriod}/>}
        </div>
        {chapter.art === 'streak' ? <GalaxyFilm en={en} active={current === i}/> :
          chapter.art === 'wiki-case' ? <MonthlyChart en={en} active={current === i} values={monthlyMerges} unit={en ? 'merges' : '合并'}/> :
          chapter.art === 'modding' ? <DownloadCharts en={en} active={current === i}/> : <figure>
          <img src={'/recap-personas/editorial-2026/' + chapter.art + '.webp'} alt="" />
          <figcaption>✦ {chapter.caption} ✦</figcaption>
        </figure>}
      </article>}
    </section>)}
    <dialog ref={scope} aria-label={en ? 'Data notes' : '数据说明'}>
      <h2>{en ? 'Data notes' : '数据说明'}</h2>
      <p>{en ? 'GitHub activity from Jan 1 through Dec 31, 2026 at 11:16 UTC. Renamed repositories are combined and archived projects excluded. PRs count on merge, issues on creation. Figures include bots.' : 'GitHub 统计期为 2026 年 1 月 1 日至 12 月 31 日 11:16（UTC）。按追踪清单合并更名前后的记录，排除已归档项目。PR 按合并时间、Issue 按创建时间统计，含自动化账号。'}</p>
      <p>{en ? 'The Dec 31 tracker snapshot counts each repository, account and star timestamp once. Stars removed before collection may be missing. Accounts are deduplicated across repositories.' : 'Star 来自 12 月 31 日的追踪快照，按仓库、账号与标星时间去重。采集前已撤销的 Star 可能遗漏。账号跨仓去重。'}</p>
      <p>{en ? 'The Dec 31 UTC snapshot counts cumulative Hugging Face downloads by unique model repository across both Spark generations and community derivatives. All channels include Hugging Face, ModelScope, Ollama, Modelers, AtomGit and SCNet as covered each day. Early readings include estimates. Lines connect available observations.' : 'Hugging Face 取 12 月 31 日 UTC 快照，按模型仓去重，汇总两代星火模型及社区衍生仓的累计下载。全渠道含 Hugging Face、ModelScope、Ollama、Modelers、AtomGit 和 SCNet，按当日覆盖范围汇总。早期读数含当时收录的衍生模型估算，缺失日期由相邻观测连线。'}</p>
      <details><summary>{en ? 'View all 15 repositories' : '查看 15 个仓库'}</summary>
        <p>iflytek · astron-agent、astron-rpa、skillhub、astron-harness-tutorial、iFly-Skills、memflywheel、domux、dolphin-mcp-pilot、redash-mcp-pilot</p>
        <p>XHToken · Spark-X2.6、Spark-MLX-LLM、spark-ace-harness、dsh-intelligent-router、codex-XCoSpan、opencode-XCoSpan</p>
      </details>
      <button className="yb-action" onClick={() => scope.current?.close()}>{en ? 'Back to yearbook' : '返回年鉴'}</button>
    </dialog>
    <footer>
      <span aria-live="polite">{current + 1} / {chapters.length} {chapters[current].name}</span>
      <progress value={current + 1} max={chapters.length} aria-label={en ? 'Reading progress' : '阅读进度'}/>
      <button onClick={() => scope.current?.showModal()}>{en ? 'Data notes' : '数据说明'}</button>
      <button aria-label={en ? 'Previous page' : '上一页'} disabled={!current} onClick={() => turn(current - 1)}><ArrowUp size={18}/></button>
      <button aria-label={current === chapters.length - 1 ? en ? 'Cover' : '回到封面' : en ? 'Next page' : '下一页'} onClick={() => turn((current + 1) % chapters.length)}>
        {current === chapters.length - 1 ? en ? 'Cover' : '回到封面' : <ArrowDown size={18}/>}
      </button>
    </footer>
  </main></>;
}