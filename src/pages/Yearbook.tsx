import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, ArrowDown, ArrowUp, ArrowUpRight, BookOpen, UserRound } from 'lucide-react';
import { achievements } from './yearbookAchievements';
import { useYearbookSound } from './useYearbookSound';
import history from './yearbookHistory.json';
import MatchIntro from './MatchIntro';
import './Yearbook.css';

const discussions = 'https://github.com/orgs/iflytek/discussions/';
const personal = 'https://www.awesome-astron-workflow.dev/DevStats';
// Tracker 902edc115c61aaa9d6a5bee1645714624aea0ae8, fullstars + daily events.
// Normalize renamed repositories, deduplicate by repo, login and UTC timestamp.
const monthlyStars = [773, 665, 1891, 3550, 1501, 522, 3500, 479, 1237, 862, 472, 559];
const monthlyMerges = [235, 98, 381, 220, 95, 152, 119, 188, 114, 145, 224, 210];
// Daily UTC observations since September 1. The closing snapshot adds December 31.
const finalDownloads: number[] = [12992979, 12914423, 5210799];
const historySeries = history.map((series, index) => finalDownloads.length ? [...series, [121, finalDownloads[index]]] : series);
const lastDay = historySeries[0][historySeries[0].length - 1][0];
const chapters = [
  { name: '序章', art: 'explorer', caption: '一起出发', title: '讯飞开源年鉴',
    body: '从春天接连登上趋势榜，到冬天星火模型下载突破千万。翻开这一年，看看我们一起做成的事。' },
  { name: '协作', art: 'wiki-case', caption: 'GitHub · 01.01 — 12.31 01:29 UTC', title: '2,181 次合并',
    body: '从 Astron Agent、Astron RPA 和 SkillHub，到 Domux、MemFlywheel 和星火模型，讯飞开源生态的 15 个跟踪仓库里，大家一起修复问题、评审代码，把改动合进了项目。',
    rows: [['15 个仓库', '合并 PR', '2,181'], ['同期', '新建 Issue', '812']],
    link: 'https://github.com/iflytek', action: '探索讯飞开源项目' },
  { name: '星标', art: 'streak', caption: 'GitHub · 01.01 — 12.31 01:29 UTC', title: '16,011 次点亮',
    link: 'https://www.awesome-astron-workflow.dev/galaxy', action: '探索协作星图' },
  { name: '里程碑', art: 'bookmark', caption: '年度成就册', title: `${achievements.length} 个高光时刻`,
    body: '从年初三个项目入选 Gitee 人工智能十强，到年末星火模型获评中国边缘 AI 算力年度创新产品。选一个项目，翻看它的年度记录。' },
  { name: '项目', gallery: 'readmes' as const },
  { name: '生态', gallery: 'community' as const },
  { name: '共创', gallery: 'winners' as const },
  { name: '模型', art: 'modding', caption: 'Hugging Face · 12.31 UTC', title: '12,914,423 次下载',
    body: 'Spark-X2.5 和 Spark-X2.6 在 Hugging Face 的累计下载里，59.7% 来自社区衍生模型。开发者用量化、微调和格式转换，让星火跑进更多设备。',
    rows: [['官方', '26 个模型仓', '5,210,799'], ['社区', '470 个衍生仓', '7,703,624']],
    link: 'https://huggingface.co/XHToken', action: '探索星火模型' },
  { name: '现场', gallery: 'awards' as const },
  { name: '贡献者', gallery: 'grants' as const },
  { name: '尾声', art: 'threads', caption: '写给每一位参与者', title: '这一年，也有你的一页',
    body: '哪一次提交让你印象最深？又和谁一起解决了难题？用 GitHub 或 Hugging Face 账号，打开你的贡献卡片，收下星火写给你的信。',
    link: personal, action: '打开我的年度回顾' },
];

const projects = [...new Set(achievements.map(([, project]) => project))];

function AchievementBook() {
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
        {group}<b>{achievements.filter(([, name]) => name === group).length}</b>
      </button>)}
    </div>
    <button className="yb-action" onClick={() => show('')}>全部里程碑 <BookOpen size={18}/></button>
    <dialog className="yb-records" ref={dialog} aria-label="年度成就册">
      <div>
        <select aria-label="筛选项目" value={project} onChange={event => show(event.target.value)}>
          <option value="">全部里程碑</option>
          {projects.map(group => <option key={group}>{group}</option>)}
        </select>
        <button onClick={() => dialog.current?.close()}>关闭 ×</button>
      </div>
      <ol>{records.map(([date, group, title, source]) =>
        <li key={group + title}><a href={source} target="_blank" rel="noopener noreferrer">
          <span>{date} · {group}</span>
          <strong>{title} ↗</strong>
        </a></li>)}</ol>
    </dialog>
  </>;
}

function MonthlyChart({ active, values, unit }: { active: boolean; values: number[]; unit: string }) {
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
  const total = values.slice(0, month + 1).reduce((sum, count) => sum + count, 0);
  return <div className="yb-chart">
    <output>{month + 1} 月 · {values[month].toLocaleString('en-US')} 次{unit} · 累计 {total.toLocaleString('en-US')}</output>
    <div>
      {values.map((count, index) => <button key={index} aria-pressed={month === index}
        aria-label={`${index + 1} 月 ${count} 次${unit}`} onClick={() => { window.clearInterval(timer.current); setMonth(index); }}>
        <span style={{ height: count / Math.max(...values) * 84 + '%', opacity: index > month ? .2 : 1 }}/>
        {index + 1}
      </button>)}
    </div>
  </div>;
}

function GalaxyFilm({ active }: { active: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const player = video.current!;
    if (active) void player.play().catch(() => undefined);
    else player.pause();
  }, [active]);
  return <figure>
    <video ref={video} src="/yearbook/galaxy.mp4" poster="/yearbook/galaxy.jpg" muted loop playsInline preload="none"
      aria-label="协作星图全景、Astron Agent、SkillHub 和 Astron RPA"/>
    <figcaption>Galaxy · 全景与 OpenRank 前三名 · 12.31 UTC</figcaption>
  </figure>;
}

const downloadLabels = ['全渠道 + HF 社区', 'HF 官方 + 社区', 'HF 官方 · XHToken'];
const downloadNotes = ['六个平台下载及拉取', '官方与社区衍生模型累计下载', '官方模型累计下载'];

function DownloadCharts({ active }: { active: boolean }) {
  return <div className="yb-lines">
    {downloadLabels.map((label, i) => {
      const values = historySeries[i];
      const peak = Math.ceil(Math.max(...values.map(point => point[1])) / 2000000) * 2000000;
      const points = values.map(([day, value]) => `${42 + day / lastDay * 270},${152 - value / peak * 140}`).join(' ');
      return <div key={label}>
        <h2>{label}</h2>
        <strong>{values[values.length - 1][1].toLocaleString('en-US')}</strong>
        <svg viewBox="0 0 320 180" role="img" aria-label={label + '累计趋势'}>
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

const photos = [
  {
    image: '/yearbook-awards/jinsuan.jpg', title: '星火捧起金算奖',
    label: '09.11 SparkLLM',
    body: '在 2026 全球边缘 AI 算力大会上，词元星火凭借端侧智能领域的创新，获得金算奖「端侧智能创新奖」。',
    source: discussions + '15', credit: '讯飞开源双周报',
  },
  {
    image: '/yearbook-awards/trophies.png', title: '两座奖杯，一份心意',
    label: '10.30 · 11.14 Astron Agent',
    body: '上海开源软件应用创新大赛开源 AI 工具赛道三等奖、第四届开放原子大赛开源基础软件与解决方案赛道优秀奖。团队将两笔税后奖金共 12,000 元列入社区贡献激励计划。',
    source: discussions + '22', credit: 'Astron Agent 维护团队',
  },
  {
    image: '/yearbook-awards/opengood.png', title: '开源公益优秀案例',
    label: '11.15 HER Hack-Astron',
    body: '开源社将 OpenGood 优秀开源公益案例证书颁给讯飞开源的 HER Hack-Astron 女性开发者开源挑战计划。',
    source: discussions + '18', credit: '开源社',
  },
  {
    image: '/yearbook-ascend-2026.jpg', title: '领奖台上的词元星火',
    label: '12.12 昇腾开源软件大会',
    body: '在北京举行的昇腾开源软件大会上，词元星火获得昇腾开源启明奖「开源社区杰出贡献单位」。图为获奖团队与开发者的颁奖合影。',
    source: discussions + '21', credit: '华为计算',
  },
  {
    image: '/yearbook-awards/edge-ai.jpg', title: '年度创新产品',
    label: '12.19 SparkLLM',
    body: '在边缘计算社区主办的 2026 中国边缘 AI 年会上，SparkLLM 端侧开源模型获评「中国边缘 AI 算力年度创新产品」。',
    source: 'https://www.bagevent.com/event/9257866', credit: '词元星火',
  },
];

const blog = 'https://opensource.iflytek.com/blog/';
const galleries = {
  awards: photos,
  winners: [
    { image: '/yearbook/winner-1.png', title: '芳绪 · 情绪香薰陪伴', label: 'HER Hack-Astron · 第 1 期优胜奖',
      body: '第一期优胜作品用香薰陪伴回应情绪需求。图为主办方公布的获奖记录。',
      source: 'https://github.com/iflytek/astron-agent/issues/1482#issuecomment-4942166917' },
    { image: '/yearbook/winner-2.png', title: 'Langfuse 端到端追踪', label: 'HER Hack-Astron · 第 2 期优胜奖',
      body: '把 Langfuse 接入 Astron Agent，沿着一次请求查看智能体的执行轨迹。',
      source: 'https://github.com/iflytek/astron-agent/pull/1607' },
    { image: '/yearbook/winner-3.png', title: '安全变更工作流调度', label: 'HER Hack-Astron · 第 3 期优胜奖',
      body: '用 Dolphin MCP Pilot 调整 Apache DolphinScheduler 的任务时间，先备份工作流定义，再验证恢复步骤。',
      source: 'https://github.com/iflytek/dolphin-mcp-pilot/pull/39' },
    { image: '/yearbook/winner-4.png', title: 'Domux SeniorSafe', label: 'HER Hack-Astron · 第 4 期优胜奖',
      body: '在消费级 CPU 上测试 80 个智能家居场景，比较两种推理流程的安全表现。',
      source: 'https://huggingface.co/iFlytekOpenSource/Domux/discussions/7' },
    { image: '/yearbook/winner-5.png', title: 'Apple M3 上的工具调用', label: 'HER Hack-Astron · 第 5 期优胜奖',
      body: '在 Apple M3 上跑了 96 次中英文推理，观察模型什么时候该调用工具、什么时候该停下。',
      source: 'https://huggingface.co/XHToken/Spark-X2.5-1.7B/discussions/1' },
    { image: '/yearbook/winner-6.png', title: 'Spark 数学推理实验', label: 'HER Hack-Astron · 第 6 期优胜奖',
      body: '63 次工具调用全部成功，为什么数学题还会答错？作者逐例检查了 Spark-X2.5 的推理过程。',
      source: 'https://huggingface.co/XHToken/Spark-X2.5-4B/discussions/19' },
    { image: '/yearbook/winner-7.png', title: '招聘公平镜', label: 'HER Hack-Astron · 第 7 期优胜奖',
      body: '把招聘信息交给本地模型，标出可能带有偏见的措辞，让审阅者回看原文。',
      source: 'https://huggingface.co/XHToken/Spark-X2.6-4B/discussions/27' },
    { image: '/yearbook/winner-8.png', title: '三表验真台', label: 'HER Hack-Astron · 第 8 期优胜奖',
      body: '在 Apple M4 上用 Spark 和 SkillHub 核对三张财务报表，把每个提取的金额关联到原文。',
      source: 'https://huggingface.co/XHToken/Spark-X2.6-4B/discussions/57' },
    { image: '/yearbook/winner-9.png', title: 'SensorProof', label: 'HER Hack-Astron · 第 9 期优胜奖',
      body: '用 iPhone 气压计和加速度计的实测记录，检查传感器读数的异常与缺口。',
      source: 'https://huggingface.co/XHToken/Spark-X2.6-4B-GGUF/discussions/16' },
  ],
  readmes: [
    { image: '/yearbook/astron-agent.png', title: 'Astron Agent', label: '04.03 · GitHub Trending #1', source: 'https://github.com/iflytek/astron-agent#readme' },
    { image: '/yearbook/astron-rpa.png', title: 'Astron RPA', label: '04.04 · GitHub Trending #2', source: 'https://github.com/iflytek/astron-rpa#readme' },
    { image: '/yearbook/skillhub.png', title: 'SkillHub', label: '05.30 · GitHub Trending #2', source: 'https://github.com/iflytek/skillhub#readme' },
  ],
  community: [
    { image: '/yearbook/aaif-skillhub.png', title: 'SkillHub · AAIF', label: '07.14 · 智能体 AI 基金会',
      body: 'SkillHub 以关联会员身份加入智能体 AI 基金会（AAIF），与全球开发者共同推进智能体技能的开放协作。',
      source: blog + 'skillhub-joins-aaif' },
    { image: '/yearbook/astron-agent-cncf.png', title: 'Astron Agent · CNCF', label: '07.16 · 云原生全景图',
      body: 'Astron Agent 进入 CNCF 云原生全景图。开发者可以在 AI Native 的工作流编排分类下找到它，与其他智能体构建工具一同选型。',
      source: blog + 'astron-agent-joins-cncf-landscape' },
    { image: '/yearbook/iflytek-ospo-landscape.png', title: '讯飞开源 · OSPO Landscape', label: '10.10 · 讯飞开源公告',
      body: '科大讯飞加入 TODO Group 的 OSPO Landscape，收录在 OSPO Adopter 分类，与全球开源项目办公室分享开源治理实践。',
      source: blog + 'iflytek-joins-ospo-landscape' },
  ],
  grants: [
    { image: '/yearbook/grant20.png', title: '青年开源专项基金', label: '¥9,600 · 基金分配表', source: discussions + '20' },
    { image: '/yearbook/grant22.png', title: '两项赛事奖金', label: '¥12,000 · 奖金分配表', source: discussions + '22' },
  ],
};

type GalleryName = keyof typeof galleries;

function PhotoGallery({ name, active }: { name: GalleryName; active: boolean }) {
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
  const title = { winners: '把代码带到真机上', readmes: '接力登上全球趋势榜', community: '走进更大的社区', grants: '让奖金回到社区', awards: slide.title }[name];
  return <article className={`yb-gallery yb-${name}`} aria-label={title}>
    <div className="yb-copy">
      <small>✦ {slide.label}</small>
      <h1>{title}</h1>
      {name === 'readmes' && <>
        <p>4 月，Astron Agent 和 Astron RPA 接连登上 GitHub 趋势日榜。5 月，SkillHub 也冲进前二。</p>
        <dl>{galleries.readmes.map((item, i) =>
          <div key={item.title} aria-current={i === index ? 'step' : undefined}>
            <dt>{item.label.slice(0, 5)}</dt><dd>{item.title}</dd><dd>{item.label.slice(-2)}</dd>
          </div>)}</dl>
      </>}
      {name === 'grants' && <>
        <p>Astron Agent 维护团队把青年开源专项基金和两项赛事奖金的税后款项用于社区激励。两轮各有 199 个 GitHub 账号入选。</p>
        <dl>
          <div aria-current={index === 0 ? 'step' : undefined}><dt>青年开源专项基金</dt><dd>¥9,600</dd></div>
          <div aria-current={index === 1 ? 'step' : undefined}><dt>两项赛事奖金</dt><dd>¥12,000</dd></div>
          <div><dt>两轮分配合计</dt><dd>¥21,600</dd></div>
        </dl>
      </>}
      {'body' in slide && <p>{slide.body}</p>}
      {name === 'grants' ? <>
        <a className="yb-action" href={discussions + '20'}>基金分配公告<ArrowUpRight size={18}/></a>
        <a className="yb-action" href={discussions + '22'}>赛事奖金公告<ArrowUpRight size={18}/></a>
      </> : <a className="yb-action" href={slide.source} target="_blank" rel="noreferrer">
        {name === 'readmes' ? '查看 README' : name === 'community' ? '阅读官网博客' : '查看出处'}<ArrowUpRight size={18}/>
      </a>}
    </div>
    <figure>
      <div className="yb-frame" ref={frame}>
        {slides.map((item, i) => <img key={item.image} src={item.image} alt={item.title}
          loading={active ? 'eager' : 'lazy'} aria-hidden={index !== i}/>)}
      </div>
      <figcaption>{award ? '图源 · ' + award.credit : slide.title}</figcaption>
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
  const book = usePaperTrail();
  const [current, setCurrent] = useState(0);
  const sound = useYearbookSound(current);
  const [intro, setIntro] = useState(true);
  const scope = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const title = document.title;
    document.title = '2026 讯飞开源年鉴';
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
  }, [book]);
  function turn(index: number) {
    setOpen(false);
    book.current?.querySelectorAll('section')[index]?.scrollIntoView();
  }
  return <>
    {intro && <MatchIntro ignite={sound.ignite} chime={sound.tap} enter={() => setIntro(false)}/>}
    <main className="yb" ref={book} lang="zh-CN" tabIndex={0} onClick={event => {
    if (event.target instanceof Element && event.target.closest('.yb-chart button, .yb-projects button, .yb-menu, dialog button, footer button:first-of-type')) {
      sound.tap();
    }
  }} onKeyDown={event => {
    if (event.key === 'Escape') setOpen(false);
  }}>
    <header>
      <button className="yb-brand" onClick={() => turn(0)}><img src="/yearbook/iflytek.png" alt="讯飞开源"/></button>
      <button className="yb-menu" aria-expanded={open} onClick={() => setOpen(!open)}><BookOpen size={16}/>目录</button>
      <nav aria-label="年鉴目录" className={open ? 'expanded' : ''}>
        {chapters.map(({name}, i) => <button key={name} aria-current={current === i ? 'step' : undefined}
          onClick={() => turn(i)}>{name}</button>)}
      </nav>
      <button className="yb-sound" aria-label="背景音乐与音效" aria-pressed={sound.playing}
        title={sound.playing ? '关闭音乐与音效' : '开启音乐与音效'} onClick={sound.toggle}>
        {sound.playing ? <Volume2 size={19}/> : <VolumeX size={19}/>}
      </button>
      {sound.failed && <span className="yb-sound-error" role="status">声音加载失败，请点击重试</span>}
      <a className="yb-person" href={personal}><UserRound size={16}/>个人年度报告<ArrowUpRight size={15}/></a>
    </header>
    {chapters.map((chapter, i) => <section key={chapter.name} data-page={i} aria-label={chapter.name}>
      {chapter.gallery ? <PhotoGallery name={chapter.gallery} active={current === i && !open}/> : <article className={'yb-' + chapter.art}>
        <div className="yb-copy">
          {i === 0 ? <div className="yb-year">2026</div> : <small>✦ {chapter.caption}</small>}
          <h1>{chapter.title}</h1>
          {chapter.body && <p>{chapter.body}</p>}
          {chapter.art === 'streak' && <MonthlyChart active={current === i} values={monthlyStars} unit=" Star"/>}
          {chapter.rows && <dl>{chapter.rows.map(([date, label, value]) =>
            <div key={date}><dt>{date}</dt><dd>{label}</dd><dd>{value}</dd></div>)}</dl>}
          {chapter.art === 'bookmark' ? <AchievementBook/> : chapter.link ? <a className="yb-action" href={chapter.link}> {chapter.action}<ArrowUpRight size={18}/></a>
            : <button className="yb-action" onClick={() => turn(1)}>翻开年鉴<ArrowDown size={18}/></button>}
        </div>
        {chapter.art === 'streak' ? <GalaxyFilm active={current === i}/> :
          chapter.art === 'wiki-case' ? <MonthlyChart active={current === i} values={monthlyMerges} unit="合并"/> :
          chapter.art === 'modding' ? <DownloadCharts active={current === i}/> : <figure>
          <img src={'/recap-personas/editorial-2026/' + chapter.art + '.webp'} alt="" />
          <figcaption>✦ {chapter.caption} ✦</figcaption>
        </figure>}
      </article>}
    </section>)}
    <dialog ref={scope} aria-label="数据说明">
      <h2>数据说明</h2>
      <p>GitHub 统计期为 2026 年 1 月 1 日至 12 月 31 日 01:29（UTC）。按追踪清单合并更名前后的记录，排除已归档项目。PR 按合并时间、Issue 按创建时间统计，含自动化账号。</p>
      <p>Star 来自 12 月 31 日的追踪快照，按仓库、账号与标星时间去重，统计追踪快照中可回溯的事件。采集前已撤销的 Star 可能遗漏。账号跨仓去重。</p>
      <p>Hugging Face 取 12 月 31 日 UTC 快照，按模型仓去重，汇总两代星火模型及社区衍生仓的累计下载。全渠道含 Hugging Face、ModelScope、Ollama、Modelers、AtomGit 和 SCNet，按当日覆盖范围汇总。早期读数含当时收录的衍生模型估算，缺失日期由相邻观测连线。</p>
      <details><summary>查看 15 个仓库</summary>
        <p>iflytek · astron-agent、astron-rpa、skillhub、astron-harness-tutorial、iFly-Skills、memflywheel、domux、dolphin-mcp-pilot、redash-mcp-pilot</p>
        <p>XHToken · Spark-X2.6、Spark-MLX-LLM、spark-ace-harness、dsh-intelligent-router、codex-XCoSpan、opencode-XCoSpan</p>
      </details>
      <button className="yb-action" onClick={() => scope.current?.close()}>返回年鉴</button>
    </dialog>
    <footer>
      <span aria-live="polite">{current + 1} / {chapters.length} {chapters[current].name}</span>
      <progress value={current + 1} max={chapters.length} aria-label="阅读进度"/>
      <button onClick={() => scope.current?.showModal()}>数据说明</button>
      <button aria-label="上一页" disabled={!current} onClick={() => turn(current - 1)}><ArrowUp size={18}/></button>
      <button aria-label={current === chapters.length - 1 ? '回到封面' : '下一页'} onClick={() => turn((current + 1) % chapters.length)}>
        {current === chapters.length - 1 ? '回到封面' : <ArrowDown size={18}/>}
      </button>
    </footer>
  </main></>;
}