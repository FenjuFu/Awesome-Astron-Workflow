import type { CardData, CardLabels } from './ContributorCard';
import { DEVSTATS_SHARE_HEIGHT, drawDevStatsShare, loadDevStatsQr } from '../utils/devstatsShare';
import { countLabel, discussionCounts, modelDownloads, repositoryCommitCounts, sparkActivityCounts, sparkHasGaps, sparkText, type SparkEcosystemData } from '../utils/sparkEcosystem';
import { activeContributionBuckets, buildContributorRecap, contributionBucketTotal, defaultRecapArt, recapEdition, recapInitials, sparkProjectMonths, type RecapPoster } from '../utils/contributorRecap';
import { sparkProjectLabels, type SparkWikiCase, type VerifiedSparkProject } from '../utils/sparkProjects';

const WIDTH = 420;
const MARGIN = 17;
const GAP = 18;
const SCALE = 3;
const KINDS = ['commit', 'pr', 'issue'] as const;
const COLORS = { commit: '#9674aa', pr: '#bd7d95', issue: '#749f89' };
const INK = '#38283e';
const MUTED = '#654e62';
const PAPER = '/devstats-letter/paper.jpg';
const FONT = 'system-ui, "Microsoft YaHei", sans-serif';
const TITLE_FONT = 'Georgia, "Songti SC", SimSun, serif';

function canvasPng(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png');
  });
}

function loadImage(url: string, timeout = 4500): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  if (url.startsWith('/') && !url.startsWith('//')) {
    const source = new URL(url, window.location.origin).href;
    const displayed = Array.from(document.images).find((image) =>
      image.complete && image.naturalWidth > 0 && image.currentSrc === source);
    if (displayed) return Promise.resolve(displayed);
  }
  return new Promise((resolve) => {
    const image = new Image();
    const timer = window.setTimeout(() => resolve(null), timeout);
    image.crossOrigin = 'anonymous';
    image.onload = () => { window.clearTimeout(timer); resolve(image); };
    image.onerror = () => { window.clearTimeout(timer); resolve(null); };
    image.src = url;
  });
}

function makePainter(ctx: CanvasRenderingContext2D) {
  const rect = (x: number, y: number, w: number, h: number, color: string | CanvasGradient, radius = 0) => {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  };

  function truncate(value: string, width: number) {
    if (ctx.measureText(value).width <= width) return value;
    const chars = Array.from(value);
    while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
    return chars.join('') + '…';
  }

  const line = (value: string, x: number, y: number, size = 12, weight = 500, color = INK, max = 380, font = FONT) => {
    ctx.font = weight + ' ' + size + 'px ' + font;
    ctx.fillStyle = color;
    ctx.fillText(truncate(value, max), x, y);
  };
  function wrapped(value: string, x: number, y: number, width: number, size = 10, color = MUTED) {
    ctx.font = '500 ' + size + 'px ' + FONT;
    const tokens = /\p{Script=Han}/u.test(value) ? Array.from(value) : value.match(/\S+\s*/g) ?? [];
    const rows: string[] = [''];
    for (const token of tokens) {
      const last = rows.length - 1;
      if (rows[last] && ctx.measureText(rows[last] + token).width > width) rows.push(token);
      else rows[last] += token;
    }
    line(rows[0].trim(), x, y, size, 500, color, width);
    if (rows.length > 1) line(rows.slice(1).join('').trim(), x, y + size + 3, size, 500, color, width);
  }
  const right = (value: string, x: number, y: number, size = 12, color = INK, max = 380) => {
    ctx.textAlign = 'right'; line(value, x, y, size, 650, color, max); ctx.textAlign = 'left';
  };
  const rule = (y: number) => rect(19, y, 382, 1, '#c9afa8');
  const brand = (name: string) => line('✦  ' + name, 20, 28, 12, 740, '#654780');
  const section = (label: string, y: number) => line(label, 20, y, 15, 750);
  const legend = (text: CardLabels, y: number, counts: CardData['counts'], showCounts = false) => {
    let x = 20;
    for (const kind of KINDS.filter((kind) => counts[kind] > 0)) {
      const value = showCounts ? text[kind] + ' ' + counts[kind] : text[kind];
      rect(x, y - 8, 8, 8, COLORS[kind], 2);
      line(value, x + 12, y, 11, showCounts ? 650 : 500, MUTED);
      x += ctx.measureText(value).width + 26;
    }
  };

  function cover(image: HTMLImageElement, x: number, y: number, w: number, h: number, vertical = 0) {
    const { naturalWidth, naturalHeight } = image;
    const scale = Math.max(w / naturalWidth, h / naturalHeight);
    const sourceW = w / scale;
    const sourceH = h / scale;
    ctx.drawImage(image, (naturalWidth - sourceW) / 2, (naturalHeight - sourceH) * vertical, sourceW, sourceH, x, y, w, h);
  }
  function sheet(paper: HTMLImageElement | null, x: number, y: number, w: number, h: number) {
    rect(x, y, w, h, '#fcf0de');
    if (!paper) return;
    ctx.save();
    ctx.globalAlpha = .15;
    cover(paper, x, y, w, h, .5);
    ctx.restore();
  }

  function mountedArt(art: HTMLImageElement, x: number, y: number, w: number, h: number) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(-.045);
    rect(-w / 2 - 5, -h / 2 + 6, w, h, '#e4bfc8', 5);
    ctx.rotate(.10);
    rect(-w / 2 + 5, -h / 2 + 7, w, h, '#b18bbc', 5);
    ctx.rotate(-.031);
    ctx.shadowColor = '#57395244';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    rect(-w / 2, -h / 2, w, h, '#8b697f', 4);
    ctx.shadowColor = 'transparent';
    rect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, '#f9ebd6', 3);
    cover(art, -w / 2 + 5, -h / 2 + 5, w - 10, h - 12, .32);
    ctx.restore();

    ctx.save();
    ctx.translate(x + w - 1, y + h - 4);
    ctx.rotate(.15);
    const size = Math.min(25, w * .12);
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * .28, -size * .28); ctx.lineTo(size, 0);
    ctx.lineTo(size * .28, size * .28); ctx.lineTo(0, size);
    ctx.lineTo(-size * .28, size * .28); ctx.lineTo(-size, 0);
    ctx.lineTo(-size * .28, -size * .28); ctx.closePath();
    ctx.fillStyle = '#eac88f';
    ctx.fill();
    ctx.strokeStyle = '#9a734c';
    ctx.stroke();
    ctx.restore();
  }
  return { rect, line, right, rule, brand, section, legend, cover, wrapped, sheet, mountedArt };
}

function createCardCanvas(frontHeight: number, detailHeight: number) {
  const canvas = document.createElement('canvas');
  canvas.width = (WIDTH + 2 * MARGIN) * SCALE;
  canvas.height = (frontHeight + detailHeight + 2 * MARGIN + GAP) * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.scale(SCALE, SCALE);
  const backdrop = ctx.createLinearGradient(0, 0, WIDTH, canvas.height / SCALE);
  backdrop.addColorStop(0, '#e5d5ed');
  backdrop.addColorStop(.54, '#eee0d3');
  backdrop.addColorStop(1, '#e6d7ea');
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, canvas.width / SCALE, canvas.height / SCALE);
  const painter = makePainter(ctx);

  function panel(face: 'summary' | 'details', paint: () => void) {
    const height = face === 'summary' ? frontHeight : detailHeight;
    const y = face === 'summary' ? MARGIN : MARGIN + frontHeight + GAP;
    if (!ctx) return;
    ctx.save();
    ctx.translate(MARGIN, y);
    ctx.shadowColor = '#62465a44';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 7;
    painter.rect(0, 0, WIDTH, height, '#b598ad', 9);
    ctx.shadowColor = 'transparent';
    ctx.beginPath();
    ctx.roundRect(1, 1, WIDTH - 2, height - 2, 8);
    ctx.clip();
    paint();
    ctx.restore();
  }

  return { ctx, painter, panel, png: () => canvasPng(canvas) };
}

export async function renderRecapPoster(poster: RecapPoster, locale: string) {
  const [art, avatar, paper, qr] = await Promise.all([
    loadImage(poster.art).then((image) => image ?? (poster.art === defaultRecapArt ? null : loadImage(defaultRecapArt))),
    loadImage(poster.avatar || ''),
    loadImage(PAPER),
    loadDevStatsQr(),
  ]);
  const width = 540;
  const frameInset = 21.5;
  const shareInset = 36;
  const shareY = 677;
  const height = shareY + DEVSTATS_SHARE_HEIGHT + shareInset;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.scale(2, 2);

  const { rect, line, right, wrapped, cover, sheet, mountedArt } = makePainter(ctx);
  rect(0, 0, width, height, '#eee0d3');
  rect(11, 13, width - 22, height - 24, '#bea1a8', 8);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(13, 13, width - 26, height - 28, 6);
  ctx.clip();
  sheet(paper, 13, 13, width - 26, height - 28);
  ctx.strokeStyle = '#ad87996b';
  ctx.strokeRect(frameInset, frameInset, width - 2 * frameInset, height - 2 * frameInset);
  const coverTint = ctx.createLinearGradient(25, 30, width - 25, 385);
  coverTint.addColorStop(0, '#e9d9ee');
  coverTint.addColorStop(1, '#fcf0de');
  rect(23, 23, width - 46, 359, coverTint, 4);
  if (art) mountedArt(art, 49, 75, width - 98, 292);
  line('✦  ' + poster.brand, 37, 51, 15, 780, INK, 305);
  right(poster.label, 503, 51, 12, '#654780', 173);

  rect(36, 400, 44, 44, '#b298ae', 12);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(38, 402, 40, 40, 10);
  ctx.clip();
  if (avatar) cover(avatar, 38, 402, 40, 40, .5);
  else {
    rect(38, 402, 40, 40, '#e9d9ee');
    ctx.textAlign = 'center';
    line(recapInitials(poster.name, poster.login), 58, 428, 13, 820, INK, 30);
    ctx.textAlign = 'left';
  }
  ctx.restore();
  line(poster.name, 91, 419, 18, 770, INK, 400);
  line('@' + poster.login, 91, 438, 12, 580, MUTED, 400);
  line(poster.role, 36, 493, 36, 750, INK, 468, TITLE_FONT);
  wrapped(poster.evidence, 37, 522, 465, 14, '#654e62');

  const gap = 8;
  const tile = (468 - gap * (poster.metrics.length - 1)) / Math.max(1, poster.metrics.length);
  const format = new Intl.NumberFormat(locale);
  poster.metrics.forEach(({ label, value }, index) => {
    const x = 36 + index * (tile + gap);
    rect(x, 573, tile, 73, '#c9afa8', 11);
    rect(x + 1, 574, tile - 2, 71, '#fff6e8', 10);
    line(format.format(value), x + 10, 606, 25, 840, '#654780', tile - 20);
    wrapped(label, x + 10, 626, tile - 20, 9, '#654e62');
  });
  line(poster.date, 37, 667, 11, 550, MUTED, 468);
  drawDevStatsShare(ctx, qr, locale, shareInset, shareY, width - 2 * shareInset);
  ctx.restore();
  return canvasPng(canvas);
}

function drawCardHero(
  ctx: CanvasRenderingContext2D,
  painter: ReturnType<typeof makePainter>,
  art: HTMLImageElement,
  avatar: HTMLImageElement | null,
  title: string,
  brandName: string,
  locale: string,
  identity: { name: string; login: string; prefix?: string },
) {
  const { cover, rect, brand, line, mountedArt } = painter;
  const coverTint = ctx.createLinearGradient(0, 0, WIDTH, 182);
  coverTint.addColorStop(0, '#e6d4ed');
  coverTint.addColorStop(1, '#f3dcdf');
  rect(0, 0, WIDTH, 182, coverTint);
  mountedArt(art, 198, 26, 190, 141);
  rect(0, 182, WIDTH, 67, '#fcf0de');
  brand(brandName);
  const edition = recapEdition(title, title === '2026 in review' || title === '2026 年度回顾', locale);
  edition.forEach((value, index) => {
    const year = index === 0 && value === '2026';
    line(value, 20, 77 + index * 38, year ? 51 : edition.length > 1 ? 30 : 26,
      750, year ? '#654780' : INK, 176, TITLE_FONT);
  });
  rect(20, 191, 46, 46, '#b298ae', 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(22, 193, 42, 42, 10); ctx.clip();
  if (avatar) cover(avatar, 22, 193, 42, 42, .5);
  else {
    rect(22, 193, 42, 42, '#e9d9ee');
    line(recapInitials(identity.name, identity.login), 33, 219, 14, 800);
  }
  ctx.restore();
  line(identity.name, 76, 213, 23, 800, INK, 321);
  line((identity.prefix ?? '') + '@' + identity.login, 77, 232, 12, 550, MUTED, 321);
}

function drawSparkProjects(painter: ReturnType<typeof makePainter>, spark: SparkEcosystemData, locale: string, titleY: number) {
  const { line, right, rect } = painter;
  const hf = sparkText(locale);
  const projects = spark.projects.items.slice(0, 3);
  if (!projects.length) return titleY;
  const suffix = spark.projects.items.length > 3 ? ' · ' + projects.length + '/' + spark.projects.items.length : '';
  line(hf.projectsTitle + suffix, 20, titleY, 15, 750);
  projects.forEach((project, i) => {
    const y = titleY + 12 + 58 * i;
    rect(20, y, 380, 52, '#fff6e8', 7);
    line(project.id, 28, y + 16, 11, 700, INK, 310);
    right(project.format?.toUpperCase() || (project.type === 'space' ? 'Space' : project.type === 'dataset' ? 'Dataset' : 'Model'), 392, y + 16, 9, '#835025');
    line(project.date + ' · ' + hf.base + ' ' + project.base, 28, y + 31, 9, 500, MUTED, 358);
    const downloads = modelDownloads(project, locale);
    if (downloads) line(downloads, 28, y + 44, 10, 700, '#835025', 358);
  });
  const end = titleY + 20 + projects.length * 58;
  if (projects.some((project) => modelDownloads(project, locale))) {
    line(hf.downloadsDate(spark.observedAt.slice(0, 10)), 20, end, 10, 500, MUTED);
  }
  return end;
}

type Painter = ReturnType<typeof makePainter>;
type Recap = ReturnType<typeof buildContributorRecap>;
const modelHistoryLimit = 3;
const sparkProjectsHeight = (spark: SparkEcosystemData) =>
  spark.projects.items.length > 0 ? 20 + 58 * Math.min(3, spark.projects.items.length) : 0;

function sparkMetricLayout(spark: SparkEcosystemData, locale: string, showDiscussion: boolean) {
  const hf = sparkText(locale);
  const groups = [
    { title: hf.title, metrics: sparkActivityCounts(spark, locale), notes: [hf.coverage(spark.scopeCount), hf.method], height: 131 },
    { title: hf.discussion, metrics: showDiscussion ? discussionCounts(spark, locale) : [], notes: [], height: 87 },
    { title: hf.repositoryActivity, metrics: repositoryCommitCounts(spark, locale), notes: [
      hf.repositoryCoverage(spark.repositoryActivity.covered, spark.repositoryActivity.scope),
    ], height: 104 },
  ].filter((group) => group.metrics.length > 0);
  const partial = sparkHasGaps(spark) ? hf.partial : '';
  const height = groups.reduce((total, group) => total + group.height, partial ? 23 : 0);
  return { groups, partial, height };
}

function drawSparkMetricLayout(
  { rect, line, right, section, wrapped }: Painter, layout: ReturnType<typeof sparkMetricLayout>,
  startY: number, locale: string, account?: string,
) {
  let y = startY;
  layout.groups.forEach(({ title, metrics, notes, height }, groupIndex) => {
    section(title, y + 15);
    if (account && groupIndex === 0) right('@' + account, 400, y + 15, 11, MUTED, 125);
    const gap = 8;
    const width = (380 - (metrics.length - 1) * gap) / metrics.length;
    metrics.forEach((signal, index) => {
      const x = 20 + (width + gap) * index;
      const tint = 'kind' in signal && signal.kind === 'like' ? '#835025'
        : 'kind' in signal && signal.kind === 'discussion' ? '#335f50' : '#654780';
      rect(x, y + 25, width, 52, '#fff6e8', 8);
      line(countLabel(signal, locale), x + 10, y + 49, 20, 810, tint, width - 20);
      line(signal.label, x + 10, y + 67, 10, 600, MUTED, width - 20);
    });
    notes.forEach((note, index) => wrapped(note, 20, y + 93 + 17 * index, 380, 10));
    y += height;
  });
  if (layout.partial) line(layout.partial, 20, y + 12, 10, 600, '#835025');
}

function drawRepositoryCommitHistory({ rect, line, right, section }: Painter, spark: SparkEcosystemData, locale: string, y: number) {
  const hf = sparkText(locale);
  const cards = spark.repositoryActivity.items.slice(0, modelHistoryLimit);
  if (!cards.length) return;
  const suffix = cards.length < spark.repositoryActivity.items.length ? ' · ' + cards.length + '/' + spark.repositoryActivity.items.length : '';
  section(hf.repositoryCommits + suffix, y);
  cards.forEach((card, index) => {
    const top = y + 12 + index * 42;
    rect(20, top, 380, 37, '#fff6e8', 7);
    line(card.title || card.repo, 28, top + 14, 11, 700, INK, 280);
    right(hf[card.kind], 392, top + 14, 9, '#835025', 76);
    line(card.date + ' · ' + card.repo, 28, top + 29, 9, 500, MUTED, 360);
  });
}

function drawRecapSummary(ctx: CanvasRenderingContext2D, { rect, line, wrapped }: Painter, recap: Recap, y: number) {
  const backdrop = ctx.createLinearGradient(20, y, 400, y + 134);
  backdrop.addColorStop(0, '#e9d9ee');
  backdrop.addColorStop(1, '#f0dad9');
  rect(20, y, 380, 134, '#be9eb5', 10);
  rect(21, y + 1, 378, 132, backdrop, 9);
  line('✦ ' + recap.labels.persona, 31, y + 20, 11, 780, '#654780');
  if (recap.persona) {
    line(recap.persona.name, 31, y + 45, 22, 830, INK, 354);
    wrapped(recap.persona.evidence, 31, y + 63, 354, 10);
  }
  if (recap.traits.length) {
    const top = y + (recap.persona ? 93 : 42);
    const width = (358 - 6 * (recap.traits.length - 1)) / recap.traits.length;
    line(recap.labels.traits, 31, top - 5, 9, 700, '#654e62');
    recap.traits.forEach((trait, i) => {
      const x = 31 + (width + 6) * i;
      rect(x, top, width, 35, '#fff6e8', 6);
      line(trait.name, x + 5, top + 12, 9, 740, '#38283e', width - 10);
      wrapped(trait.evidence, x + 5, top + 23, width - 10, 8, MUTED);
    });
  }
}

function drawRecapKeywords({ rect, line }: Painter, recap: Recap, y: number, year: boolean) {
  line(year ? recap.labels.yearKeywords : recap.labels.keywords, 20, y, 15, 750);
  recap.keywords.forEach((keyword, i) => {
    const x = 20 + (i % 2) * 192;
    const top = y + 10 + Math.floor(i / 2) * 24;
    rect(x, top, 185, 19, i % 3 === 1 ? '#f0dad9' : '#e9d9ee', 9);
    line(keyword, x + 9, top + 13, 10, 650, '#38283e', 168);
  });
}

function bucketLabel(value: string, unit: CardData['chart']['unit'], locale: string) {
  if (unit === 'day') return value.slice(-2);
  if (unit !== 'month') return value;
  return new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(new Date(value + '-01T00:00:00Z'));
}

const wikiCaseHeight = (items: SparkWikiCase[]) => items.length ? 22 + 43 * Math.min(items.length, 4) : 0;

function drawWikiCases(painter: ReturnType<typeof makePainter>, items: SparkWikiCase[], locale: string, y: number) {
  if (!items.length) return;
  const lang = locale === 'zh-CN' ? 'zh' : 'en';
  const text = sparkProjectLabels(lang === 'zh');
  const shown = items.slice(0, 4);
  painter.section(text.wikiCases + (items.length > shown.length ? ' · ' + shown.length + '/' + items.length : ''), y);
  shown.forEach((item, index) => {
    const top = y + 12 + 43 * index;
    painter.rect(20, top, 380, 38, '#fff6e8', 7);
    painter.line(item.title[lang], 29, top + 15, 11, 730, INK, 359);
    const label = item.historical ? text.wikiHistory : item.category[lang];
    painter.line(label + ' · ' + text.wikiListing + ' ' + item.listedOn, 29, top + 29, 9, 560, MUTED, 359);
  });
}

export async function renderContributorPng(
  card: CardData, text: CardLabels, title: string, brandName: string, locale: string,
  spark: SparkEcosystemData | null = null, projects: VerifiedSparkProject[] = [], wikiCases: SparkWikiCase[] = [],
) {
  const recap = buildContributorRecap(card, spark, locale, projects, wikiCases);
  const [art, avatar, paper, qr] = await Promise.all([
    loadImage(recap.art).then((image) => image ?? (recap.art === defaultRecapArt ? null : loadImage(defaultRecapArt))),
    loadImage(card.profile.avatar),
    loadImage(PAPER),
    loadDevStatsQr(),
  ]);
  if (!art) throw new Error('The contribution illustration could not be loaded');
  const recapHeight = recap.persona || recap.traits.length ? 146 : 0;
  const keywordHeight = recap.keywords.length ? 34 + 24 * Math.ceil(recap.keywords.length / 2) : 0;
  const tracked = card.total > 0;
  const contributorsChart = activeContributionBuckets(card.chart);
  const metrics = ([[text.total, card.total], [text.active, card.activeDays], [text.streak, card.longestStreak], [text.repos, card.repoCount]] as const)
    .filter(([, count]) => count > 0);
  const metricHeight = Math.ceil(metrics.length / 2) * 66;
  const collaborators = card.collaborators.top.filter(({ threads, score }) => threads > 0 || score > 0);
  const milestones = [card.first, card.latest].filter((item) => item !== null);
  const topRepos = card.topRepos.filter(({ count }) => count > 0);
  const showCollaboration = collaborators.length > 0;
  const { repositoryCount, records } = recap.projectProgress;
  const supplementary: [string, number][] = [];
  if (records.length) supplementary.push([recap.labels.mergedSparkPrs, records.length]);
  if (repositoryCount) supplementary.push([recap.labels.sparkProjects, repositoryCount]);
  if (wikiCases.length) supplementary.push([recap.labels.wikiCases, wikiCases.length]);
  const supplementaryHeight = Math.ceil(supplementary.length / 2) * 70;
  const months = tracked ? [] : sparkProjectMonths(records);
  const selectedProjects = projects.slice(0, 4);
  const projectText = sparkProjectLabels(locale === 'zh-CN');
  const recentByProject = selectedProjects.map((project) => project.contributions?.slice(0, 3) ?? []);
  const projectHeight = recentByProject.reduce((height, recent) => height + (recent.length ? 29 + 29 * recent.length : 49), 0);
  const format = new Intl.NumberFormat(locale);
  const sparkMetrics = spark ? sparkMetricLayout(spark, locale, false) : null;

  const collaborationY = tracked ? (topRepos.length ? 279 + 24 * topRepos.length : 252) : 56;
  const notesY = collaborationY + collaborators.length * 31 + 28;
  const backContentY = showCollaboration ? notesY + 43 : collaborationY;
  const hfBackY = backContentY + keywordHeight;
  const projectBlockHeight = spark ? sparkProjectsHeight(spark) : 0;
  const hfCommits = spark ? Math.min(modelHistoryLimit, spark.repositoryActivity.items.length) : 0;
  const verifiedY = hfBackY + projectBlockHeight + (hfCommits ? 52 + 42 * hfCommits : 0);
  const wikiY = verifiedY + (selectedProjects.length ? projectHeight + 27 : 0);
  const backEnd = wikiY + wikiCaseHeight(wikiCases);
  const frontEnd = 282 + recapHeight + (tracked ? metricHeight + (contributorsChart.length ? 195 : 0) : 0)
    + supplementaryHeight + (months.length ? 110 : 0) + (sparkMetrics?.height ?? 0);
  const frontHeight = Math.max(320, frontEnd) + 43;
  const showSparkSource = supplementary.length > 0 && !tracked;
  const footerHeight = (showSparkSource ? 14 : 0) + (!card.complete ? 14 : 0);
  const shareY = Math.max(160, backEnd) + 43 + footerHeight;
  const detailHeight = shareY + DEVSTATS_SHARE_HEIGHT + 14;
  const { ctx, painter, panel, png } = createCardCanvas(frontHeight, detailHeight);
  const { rect, line, right, rule, brand, section, legend, wrapped } = painter;

  function drawMetrics(metrics: readonly (readonly [string, number])[], y: number) {
    metrics.forEach(([label, value], index) => {
      const x = 20 + (index % 2) * 194;
      const top = y + Math.floor(index / 2) * 66;
      const width = index % 2 === 0 && index === metrics.length - 1 ? 380 : 186;
      rect(x, top, width, 58, '#c9afa8', 9);
      rect(x + 1, top + 1, width - 2, 56, '#fff6e8', 8);
      line(format.format(value), x + 10, top + 27, 24, 810, '#654780');
      line(label, x + 10, top + 45, 11, 600, MUTED, 166);
    });
  }

  panel('summary', () => {
    painter.sheet(paper, 0, 0, WIDTH, frontHeight);
    drawCardHero(ctx, painter, art, avatar, title, brandName, locale, card.profile);
    line(text.time(card.from, card.to) + ' · ' + text.dates, 20, 266, 11, 520, MUTED);
    if (recapHeight) drawRecapSummary(ctx, painter, recap, 280);
    let y = 282 + recapHeight;

    if (tracked) {
      drawMetrics(metrics, y);
      y += metricHeight;
    }
    if (tracked && contributorsChart.length > 0) {
      section(text.journey, y + 24);
      const { unit } = card.chart;
      const max = Math.max(...contributorsChart.map(contributionBucketTotal));
      const every = Math.ceil(contributorsChart.length / 12);
      const step = 380 / contributorsChart.length;
      const bottom = y + 140;
      const showCounts = unit === 'month' && card.chart.buckets.length <= 12;
      const chartFormat = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
      if (showCounts) {
        const activeMonths = contributorsChart.length;
        const activeMonthLabel = locale === 'zh-CN' ? '活跃 ' + activeMonths + ' 个月'
          : activeMonths + ' active ' + (activeMonths === 1 ? 'month' : 'months');
        right(activeMonthLabel, 400, y + 24, 11, MUTED);
      }
      for (let row = y + 40; row <= bottom; row += 25) rect(20, row, 380, 1, '#d9c2be');
      contributorsChart.forEach((point, index) => {
        const x = 20 + step * index;
        const count = contributionBucketTotal(point);
        const barWidth = Math.max(1, step - 3);
        let barY = bottom;
        for (const kind of KINDS) {
          const barHeight = (showCounts ? 86 : 98) * point[kind] / max;
          barY -= barHeight;
          rect(x, barY, barWidth, barHeight, COLORS[kind], 1);
        }
        if (showCounts) {
          ctx.textAlign = 'center';
          line(chartFormat.format(count), x + barWidth / 2, barY - 5, 9, count === max ? 800 : 550,
            count === max ? '#654780' : MUTED, step);
          line(bucketLabel(point.key, unit, locale), x + barWidth / 2, bottom + 16, 9, 550, MUTED, step);
          ctx.textAlign = 'left';
        } else if (index % every === 0) {
          line(bucketLabel(point.key, unit, locale), x, bottom + 16, 9, 550, MUTED, Math.max(15, step * every - 1));
        }
      });
      legend(text, bottom + 36, card.counts);
      y += 195;
    }
    if (supplementary.length) {
      drawMetrics(supplementary, y);
      y += supplementaryHeight;
    }
    if (months.length) {
      section(recap.labels.sparkActivity, y + 18);
      const max = Math.max(...months.map(({ count }) => count));
      const step = 380 / months.length;
      const every = Math.ceil(months.length / 7);
      const date = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' });
      months.forEach(({ month, count }, index) => {
        const x = 20 + step * index;
        const w = Math.min(53, step - 6);
        const barHeight = 45 * count / max;
        rect(x, y + 75 - barHeight, w, barHeight, '#9674aa', 3);
        if (index % every === 0) {
          line(format.format(count), x, y + 70 - barHeight, 9, 740, INK);
          line(date.format(new Date(month + '-01T00:00:00Z')), x, y + 94, 9, 550, MUTED, step * every - 4);
        }
      });
      y += 110;
    }
    if (spark && sparkMetrics?.height) {
      rule(y);
      drawSparkMetricLayout(painter, sparkMetrics, y + 4, locale, spark.login);
    }
    if (!tracked && !supplementary.length && !spark && !showCollaboration && card.complete) line(text.empty, 20, y + 25, 12, 550, MUTED);
    if (tracked) {
      rule(frontHeight - 38);
      line(text.scope(card.scopeCount), 20, frontHeight - 17, 10, 520, MUTED);
    }
  });

  panel('details', () => {
    painter.sheet(paper, 0, 0, WIDTH, detailHeight);
    brand(brandName);
    right('@' + card.profile.login, 400, 28, 11, MUTED, 170);
    if (tracked) {
      rect(20, 45, 380, 8, '#ead9cd', 4);
      let x = 20;
      for (const kind of KINDS) {
        const width = 380 * card.counts[kind] / card.total;
        rect(x, 45, width, 8, COLORS[kind], 2);
        x += width;
      }
      legend(text, 76, card.counts, true);
      rule(94);
      if (milestones.length) section(text.highlights, 121);
      milestones.forEach((item, index) => {
        const y = 133 + 47 * index;
        rect(20, y, 380, 40, '#fff6e8', 7);
        rect(20, y, 3, 40, '#9674aa', 1);
        line(item.date + ' · ' + item.repo, 29, y + 15, 10, 530, MUTED, 356);
        line(item.title || text[item.kind], 29, y + 31, 12, 650, INK, 356);
      });
      if (topRepos.length) section(text.projects, 247);
      topRepos.forEach(({ repo, count }, index) => {
        const y = 270 + 24 * index;
        line(repo, 20, y, 12, 600, INK, 232);
        rect(253, y - 7, 105, 5, '#ead9cd', 2);
        rect(253, y - 7, 105 * count / topRepos[0].count, 5, '#9674aa', 2);
        right(format.format(count), 400, y);
      });
    }
    if (showCollaboration) {
      section(text.collaborators, collaborationY);
      collaborators.forEach(({ login, threads, score }, index) => {
        const y = collaborationY + 13 + 31 * index;
        rect(20, y, 380, 25, '#fff6e8', 6);
        rect(26, y + 3, 20, 19, '#e9d9ee', 5);
        line(String(index + 1), 33, y + 17, 11, 830, '#38283e');
        line('@' + login, 53, y + 17, 12, 660, INK, 201);
        right([threads > 0 ? text.threads(threads) : '', score > 0 ? text.points(score) : ''].filter(Boolean).join(' · '), 393, y + 17, 10, MUTED, 160);
      });
      line(text.collaborationScope(card.collaborators.coveredRepos, card.collaborators.scopeRepos, card.collaborators.earliestCutoff ?? ''), 20, notesY, 10, 500, MUTED);
      wrapped(text.methods, 20, notesY + 15, 380, 10);
    }
    if (keywordHeight) drawRecapKeywords(painter, recap, backContentY, title === text.year);
    if (spark) {
      const end = drawSparkProjects(painter, spark, locale, hfBackY);
      drawRepositoryCommitHistory(painter, spark, locale, end + 20);
    }
    if (selectedProjects.length) {
      const suffix = projects.length > selectedProjects.length ? ' · ' + selectedProjects.length + '/' + projects.length : '';
      section(projectText.title + suffix, verifiedY);
      let y = verifiedY + 12;
      selectedProjects.forEach((item, index) => {
        const recent = recentByProject[index];
        const tileHeight = recent.length ? 23 + recent.length * 29 : 43;
        rect(20, y, 380, tileHeight, '#fff6e8', 7);
        line(item.repository, 29, y + 16, 11, 700, INK, 232);
        const badge = item.mode === 'device_rules' ? projectText.deviceRules : item.mode === 'runtime' ? projectText.runtime :
          item.mode === 'compatibility' ? projectText.compatibility : item.model;
        right(badge, 391, y + 16, 9, '#654780', 120);
        if (recent.length) {
          recent.forEach((record, index) => {
            const top = y + 24 + index * 29;
            line(record.date + ' · #' + record.number, 29, top + 6, 9, 620, MUTED);
            line(record.title, 29, top + 19, 10, 580, INK, 356);
          });
        } else {
          wrapped(item.context?.[locale === 'zh-CN' ? 'zh' : 'en'] || projectText.on(item.verifiedOn), 29, y + 30, 358, 9);
        }
        y += tileHeight + 6;
      });
    }
    drawWikiCases(painter, wikiCases, locale, wikiY);
    if (footerHeight) rule(shareY - footerHeight - 14);
    if (showSparkSource) line(text.sparkSource, 20, shareY - footerHeight + 4, 10, 500, MUTED);
    if (!card.complete) line(text.partial, 20, shareY - 10, 10, 600, '#835025');
    drawDevStatsShare(ctx, qr, locale, 20, shareY, 380);
  });

  return png();
}



export async function renderHuggingFacePng(spark: SparkEcosystemData, text: CardLabels, title: string, brandName: string, locale: string) {
  const hf = sparkText(locale);
  const recap = buildContributorRecap(null, spark, locale);
  const artUrl = recap.art;
  const [art, avatar, paper, qr] = await Promise.all([
    loadImage(artUrl).then((image) => image ?? (artUrl === defaultRecapArt ? null : loadImage(defaultRecapArt))),
    loadImage(spark.avatar || ''),
    loadImage(PAPER),
    loadDevStatsQr(),
  ]);
  if (!art) throw new Error('The contribution illustration could not be loaded');
  const offset = recap.persona || recap.traits.length ? 146 : 0;
  const keywordHeight = recap.keywords.length ? 34 + 24 * Math.ceil(recap.keywords.length / 2) : 0;
  const wikiCases = spark.wikiCases ?? [];
  const sparkMetrics = sparkMetricLayout(spark, locale, true);
  const frontHeight = 326 + offset + sparkMetrics.height;
  const projectBlockHeight = sparkProjectsHeight(spark);
  const projectsEnd = 70 + keywordHeight + projectBlockHeight;
  const threads = spark.discussion.highlights;
  const threadsGap = projectBlockHeight > 0 ? 24 : 0;
  const commitY = projectsEnd + (threads.length ? threadsGap + 35 + 55 * threads.length : threadsGap);
  const wikiY = commitY + (spark.repositoryActivity.items.length ? 32 + 42 * Math.min(modelHistoryLimit, spark.repositoryActivity.items.length) : 0) + 26;
  const shareY = wikiY + wikiCaseHeight(wikiCases) + 49;
  const detailHeight = shareY + DEVSTATS_SHARE_HEIGHT + 14;
  const { ctx, painter, panel, png } = createCardCanvas(frontHeight, detailHeight);
  const { rect, line, right, rule, brand, section, wrapped } = painter;

  panel('summary', () => {
    painter.sheet(paper, 0, 0, WIDTH, frontHeight);
    drawCardHero(ctx, painter, art, avatar, title, brandName, locale, {
      login: spark.login, name: spark.name || spark.login, prefix: 'Hugging Face ',
    });
    line(text.time(spark.from, spark.to) + ' · ' + text.dates, 20, 266, 11, 520, MUTED);
    if (offset) drawRecapSummary(ctx, painter, recap, 280);
    drawSparkMetricLayout(painter, sparkMetrics, 289 + offset, locale);
    rule(frontHeight - 42);
    line(hf.coverage(spark.scopeCount), 20, frontHeight - 22, 10, 520, MUTED);
  });

  panel('details', () => {
    painter.sheet(paper, 0, 0, WIDTH, detailHeight);
    brand(brandName);
    right('@' + spark.login, 397, 28, 11, MUTED, 180);
    if (keywordHeight) drawRecapKeywords(painter, recap, 70, title === text.year);
    const end = drawSparkProjects(painter, spark, locale, 70 + keywordHeight);
    if (threads.length > 0) {
      const titleY = end + threadsGap;
      section(hf.threads, titleY);
      threads.forEach((thread, i) => {
        const y = titleY + 12 + 55 * i;
        rect(20, y, 380, 47, '#fff6e8', 7);
        wrapped(thread.title || hf.discussion, 28, y + 16, 361, 11, INK);
        line(thread.date, 28, y + 40, 9, 500, MUTED);
      });
    }
    drawRepositoryCommitHistory(painter, spark, locale, commitY);
    drawWikiCases(painter, wikiCases, locale, wikiY);
    rule(shareY - 33);
    line('huggingface.co/' + spark.login, 20, shareY - 16, 10, 520, MUTED);
    drawDevStatsShare(ctx, qr, locale, 20, shareY, 380);
  });
  return png();
}
