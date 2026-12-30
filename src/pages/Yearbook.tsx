import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpRight, BookOpen, Sparkles, UserRound } from 'lucide-react';
import { achievements } from './yearbookAchievements';
import './Yearbook.css';

const milestones = 'https://opensource.iflytek.com/milestone';
const discussions = 'https://github.com/orgs/iflytek/discussions/';
const personal = 'https://www.awesome-astron-workflow.dev/DevStats';
// Tracker a09a25186e5e8d33adac467cc0377098e6d0eca3, fullstars + daily events.
// Normalize renamed repositories, deduplicate by repo, login and UTC timestamp.
const monthlyStars = [773, 665, 1891, 3550, 1501, 522, 3500, 479, 1237, 862, 472, 531];
const chapters = [
  { name: '序章', art: 'explorer', caption: '一起出发', title: '讯飞开源年鉴',
    body: '从春天接连登上趋势榜，到冬天星火模型下载突破千万。翻开这一年，看看我们一起做成的事。' },
  { name: '协作', art: 'wiki-case', caption: 'GitHub · 01.01 — 12.29 UTC', title: '2,146 次合并',
    body: '从 Astron Agent、Astron RPA 和 SkillHub，到 Domux、MemFlywheel 和星火模型，讯飞开源生态的 15 个跟踪仓库里，大家一起修复问题、评审代码，把改动合进了项目。',
    rows: [['15 个仓库', '合并 PR', '2,146'], ['同期', '新建 Issue', '808']],
    link: 'https://github.com/iflytek', action: '探索讯飞开源项目' },
  { name: '星标', art: 'streak', caption: 'GitHub · 01.01 — 12.29 UTC', title: '15,983 次点亮',
    body: '12,078 个账号为这 15 个仓库点过星，其中 2,473 个关注了多个项目。4 月和 7 月，记录到的 Star 都超过了 3,000 次。',
    link: 'https://www.awesome-astron-workflow.dev/galaxy', action: '探索协作星图' },
  { name: '里程碑', art: 'bookmark', caption: '年度成就册', title: `${achievements.length} 个高光时刻`,
    body: '从年初三个项目入选 Gitee 人工智能十强，到年末星火模型获评中国边缘 AI 算力年度创新产品。选一个项目，翻看它的年度记录。' },
  { name: '项目', art: 'builder', caption: '春天的三次上榜', title: '接力登上全球趋势榜',
    body: '4 月 3 日，Astron Agent 登顶 GitHub Trending 日榜。第二天，Astron RPA 排到第二。到了 5 月，SkillHub 也站上了同一个位置。',
    rows: [['04.03', 'Astron Agent', '#1'], ['04.04', 'Astron RPA', '#2'], ['05.30', 'SkillHub', '#2']],
    link: milestones, action: '查看项目里程碑' },
  { name: '生态', art: 'integration', caption: '七月 · 国际协作', title: '走进更大的社区',
    body: '7 月 14 日，SkillHub 以关联会员身份加入智能体 AI 基金会（AAIF）。两天后，CNCF 云原生全景图在工作流编排分类收录了 Astron Agent。',
    link: milestones, action: '查看生态足迹' },
  { name: '共创', art: 'on-device', caption: 'HER Hack-Astron', title: '把代码带到真机上',
    body: '夏天，开发者给智能体接入任务调度，也把它带进智能家居。到了第九期，挑战变成了用一台真机、一项 SkillHub 技能和本地运行的 Spark，完成一次看得见结果的操作。',
    rows: [['第 3 期', 'Apache DolphinScheduler', '调度'], ['第 4 期', 'Domux', '家居'], ['第 9 期', 'SkillHub × Spark', '硬件']],
    link: 'https://github.com/XHToken/Spark-X2.6/discussions/35', action: '走进硬件挑战赛' },
  { name: '模型', art: 'modding', caption: 'Hugging Face · 12.30 UTC', title: '12,758,757 次下载',
    body: 'Spark-X2.5 和 Spark-X2.6 在 Hugging Face 的累计下载里，59.6% 来自社区衍生模型。开发者用量化、微调和格式转换，让星火跑进更多设备。',
    rows: [['官方', '26 个模型仓', '5,151,165'], ['社区', '470 个衍生仓', '7,607,592']],
    link: 'https://huggingface.co/XHToken', action: '探索星火模型' },
  { name: '现场', art: 'ascend', caption: '昇腾开源软件大会 · 图源：华为计算', title: '领奖台上的 XHToken',
    body: '12 月 12 日，XHToken 获得昇腾开源启明奖「开源社区杰出贡献单位」。在这张合影里，和团队一起站上舞台的，还有参与开源社区共建的开发者和伙伴。',
    link: 'https://mp.weixin.qq.com/s/9n7DaODwdwQt97nLFNS-Jg', action: '阅读大会报道' },
  { name: '贡献者', art: 'collab', caption: 'Astron Agent · 贡献激励', title: '让奖金回到社区',
    body: 'Astron Agent 维护团队把青年开源专项基金的税后款项全额回馈社区。上海开源大赛和开放原子大赛的奖金到账后，团队又按最新的贡献记录分配了第二轮激励。两轮各有 199 个 GitHub 账号入选。',
    rows: [['青年开源专项基金', '税后', '¥9,600'], ['两项赛事奖金', '税后', '¥12,000'], ['两轮分配合计', '', '¥21,600']],
    link: discussions + '20', action: '基金分配公告', secondLink: discussions + '22' },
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

function StarChart({ active }: { active: boolean }) {
  const [month, setMonth] = useState(11);
  const [playing, setPlaying] = useState(false);
  function play() {
    setMonth(0);
    setPlaying(true);
  }
  useEffect(() => {
    if (active && !matchMedia('(prefers-reduced-motion: reduce)').matches) play();
    else setPlaying(false);
  }, [active]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (month === 11) setPlaying(false);
      else setMonth(month + 1);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [month, playing]);
  const total = monthlyStars.slice(0, month + 1).reduce((sum, count) => sum + count, 0);
  return <div className="yb-chart">
    <output>{month + 1} 月 · {monthlyStars[month].toLocaleString('en-US')} 次 Star · 累计 {total.toLocaleString('en-US')}</output>
    <div>
      {monthlyStars.map((count, index) => <button key={index} aria-pressed={month === index}
        aria-label={`${index + 1} 月 ${count} 次 Star`} onClick={() => {
          setPlaying(false);
          setMonth(index);
        }}>
        <span style={{ height: count / Math.max(...monthlyStars) * 74, opacity: index > month ? .18 : 1 }}/>
        {index + 1}
      </button>)}
    </div>
    <div className="yb-controls">
      <button onClick={playing ? () => setPlaying(false) : play}>{playing ? '暂停' : '重播'}</button>
      <a href="/yearbook-stars-2026.gif" download>下载 GIF ↓</a>
    </div>
  </div>;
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
  return <main className="yb" ref={book} lang="zh-CN" tabIndex={0} onKeyDown={event => {
    if (event.key === 'Escape') setOpen(false);
  }}>
    <header>
      <button onClick={() => turn(0)}><Sparkles size={21}/>讯飞开源</button>
      <button className="yb-menu" aria-expanded={open} onClick={() => setOpen(!open)}><BookOpen size={16}/>目录</button>
      <nav aria-label="年鉴目录" className={open ? 'expanded' : ''}>
        {chapters.map(({name}, i) => <button key={name} aria-current={current === i ? 'step' : undefined}
          onClick={() => turn(i)}>{name}</button>)}
      </nav>
      <a className="yb-person" href={personal}><UserRound size={16}/>个人年度报告<ArrowUpRight size={15}/></a>
    </header>
    {chapters.map((chapter, i) => <section key={chapter.name} data-page={i} aria-label={chapter.name}>
      <article>
        <div className="yb-copy">
          {i === 0 ? <div className="yb-year">2026</div> : <small>✦ {chapter.caption}</small>}
          <h1>{chapter.title}</h1>
          <p>{chapter.body}</p>
          {chapter.art === 'streak' && <StarChart active={current === i}/>}
          {chapter.rows && <dl>{chapter.rows.map(([date, label, value]) =>
            <div key={date}><dt>{date}</dt><dd>{label}</dd><dd>{value}</dd></div>)}</dl>}
          {chapter.art === 'bookmark' ? <AchievementBook/> : chapter.link ? <a className="yb-action" href={chapter.link}> {chapter.action}<ArrowUpRight size={18}/></a>
            : <button className="yb-action" onClick={() => turn(1)}>翻开年鉴<ArrowDown size={18}/></button>}
          {chapter.secondLink && <a className="yb-action" href={chapter.secondLink}>赛事奖金公告<ArrowUpRight size={18}/></a>}
        </div>
        <figure>
          {chapter.art === 'ascend' ? <img className="yb-photo" src="/yearbook-ascend-2026.jpg" alt="2026 昇腾开源启明奖颁奖合影，图源为华为计算"/> :
          <img src={'/recap-personas/editorial-2026/' + chapter.art + '.webp'} alt="" />}
          <figcaption>✦ {chapter.caption} ✦</figcaption>
        </figure>
      </article>
    </section>)}
    <dialog ref={scope} aria-label="数据说明">
      <h2>数据说明</h2>
      <p>GitHub 统计期为 2026 年 1 月 1 日至 12 月 29 日（UTC）。按追踪清单合并更名前后的记录，排除已归档项目。PR 按合并时间、Issue 按创建时间统计，含自动化账号。</p>
      <p>Star 按仓库、账号与标星时间去重，统计追踪快照中可回溯的事件。采集前已撤销的 Star 可能遗漏。账号跨仓去重。</p>
      <p>Hugging Face 取 12 月 30 日 UTC 快照，按模型仓去重，汇总两代星火模型及社区衍生仓的累计下载。</p>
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
  </main>;
}