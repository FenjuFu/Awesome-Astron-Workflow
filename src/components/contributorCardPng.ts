import type { CardData, CardLabels } from './ContributorCard';
import { countLabel, repositoryCommitCounts, modelDownloads, sparkHasGaps, sparkText, type SparkEcosystemData } from '../utils/sparkEcosystem';
import { buildContributorRecap, defaultRecapArt, recapEdition, recapInitials, sparkProjectMonths, type RecapPoster } from '../utils/contributorRecap';
import { sparkProjectLabels, type SparkWikiCase, type VerifiedSparkProject } from '../utils/sparkProjects';

const WIDTH = 420;
const MARGIN = 17;
const GAP = 18;
const SCALE = 3;
const KINDS = ['commit', 'pr', 'issue'] as const;
const COLORS = { commit: '#a591ff', pr: '#dd8eef', issue: '#91dbc9' };
const WHITE = '#fbf3ff';
const MUTED = '#d0bae8';
const FONT = 'system-ui, "Microsoft YaHei", sans-serif';

function canvasPng(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png');
  });
}

function loadImage(url: string, timeout = 4500): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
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

  const line = (value: string, x: number, y: number, size = 12, weight = 500, color = WHITE, max = 380) => {
    ctx.font = weight + ' ' + size + 'px ' + FONT;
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
  const right = (value: string, x: number, y: number, size = 12, color = WHITE, max = 380) => {
    ctx.textAlign = 'right'; line(value, x, y, size, 650, color, max); ctx.textAlign = 'left';
  };
  const rule = (y: number) => rect(19, y, 382, 1, '#5b4075');
  const brand = (name: string) => line('✦  ' + name, 20, 28, 12, 740, '#e3c4ff');
  const section = (label: string, y: number) => line(label, 20, y, 15, 750);
  const legend = (text: CardLabels, y: number, counts?: CardData['counts']) => {
    let x = 20;
    for (const kind of KINDS) {
      const value = counts ? text[kind] + ' ' + counts[kind] : text[kind];
      rect(x, y - 8, 8, 8, COLORS[kind], 2);
      line(value, x + 12, y, 11, counts ? 650 : 500, MUTED);
      x += ctx.measureText(value).width + 26;
    }
  };

  function cover(image: HTMLImageElement, x: number, y: number, w: number, h: number, vertical = 0) {
    const scale = Math.max(w / image.width, h / image.height);
    const sourceW = w / scale;
    const sourceH = h / scale;
    ctx.drawImage(image, (image.width - sourceW) / 2, (image.height - sourceH) * vertical, sourceW, sourceH, x, y, w, h);
  }
  return { rect, line, right, rule, brand, section, legend, cover, wrapped };
}

function createCardCanvas(height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = (2 * WIDTH + 2 * MARGIN + GAP) * SCALE;
  canvas.height = (height + 2 * MARGIN) * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#120d1e';
  ctx.fillRect(0, 0, canvas.width / SCALE, canvas.height / SCALE);
  const painter = makePainter(ctx);

  function panel(x: number, paint: () => void) {
    if (!ctx) return;
    ctx.save();
    ctx.translate(x, MARGIN);
    painter.rect(0, 0, WIDTH, height, '#7856a0', 17);
    ctx.beginPath();
    ctx.roundRect(1, 1, WIDTH - 2, height - 2, 16);
    ctx.clip();
    paint();
    ctx.restore();
  }

  return { ctx, painter, panel, png: () => canvasPng(canvas) };
}

export async function renderRecapPoster(poster: RecapPoster, locale: string) {
  const [art, avatar] = await Promise.all([
    loadImage(poster.art).then((image) => image ?? (poster.art === defaultRecapArt ? null : loadImage(defaultRecapArt))),
    loadImage(poster.avatar || ''),
  ]);
  const width = 540;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.scale(2, 2);

  const { rect, line, right, wrapped, cover } = makePainter(ctx);
  const rim = ctx.createLinearGradient(0, 0, width, height);
  rim.addColorStop(0, '#e6bcff');
  rim.addColorStop(.26, '#7550af');
  rim.addColorStop(.61, '#483068');
  rim.addColorStop(1, '#be88df');
  rect(0, 0, width, height, '#100b1c');
  rect(11, 11, width - 22, height - 22, rim, 24);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(13, 13, width - 26, height - 26, 22);
  ctx.clip();
  rect(13, 13, width - 26, height - 26, '#211233');
  if (art) cover(art, 13, 34, width - 26, 422, .18);
  const shade = ctx.createLinearGradient(0, 268, 0, 468);
  shade.addColorStop(0, '#21123300');
  shade.addColorStop(.54, '#211233cc');
  shade.addColorStop(1, '#211233');
  rect(13, 268, width - 26, 200, shade);
  const header = ctx.createLinearGradient(0, 13, 0, 87);
  header.addColorStop(0, '#160d27eb');
  header.addColorStop(1, '#160d2700');
  rect(13, 13, width - 26, 74, header);
  line('✦  ' + poster.brand, 37, 51, 15, 780, WHITE, 305);
  right(poster.label, 503, 51, 12, '#e9c8fa', 173);

  rect(36, 400, 44, 44, '#d7a9f5', 12);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(38, 402, 40, 40, 10);
  ctx.clip();
  if (avatar) cover(avatar, 38, 402, 40, 40, .5);
  else {
    rect(38, 402, 40, 40, '#3c2855');
    ctx.textAlign = 'center';
    line(recapInitials(poster.name, poster.login), 58, 428, 13, 820, WHITE, 30);
    ctx.textAlign = 'left';
  }
  ctx.restore();
  line(poster.name, 91, 419, 18, 770, WHITE, 400);
  line('@' + poster.login, 91, 438, 12, 580, MUTED, 400);
  line(poster.role, 36, 493, 36, 880, '#fcf0ff', 468);
  wrapped(poster.evidence, 37, 522, 465, 14, '#e0c9ed');

  const gap = 8;
  const tile = (468 - gap * (poster.metrics.length - 1)) / Math.max(1, poster.metrics.length);
  const format = new Intl.NumberFormat(locale);
  poster.metrics.forEach(({ label, value }, index) => {
    const x = 36 + index * (tile + gap);
    rect(x, 573, tile, 73, '#674988', 11);
    rect(x + 1, 574, tile - 2, 71, '#34214c', 10);
    line(format.format(value), x + 10, 606, 25, 840, '#f2c6ff', tile - 20);
    wrapped(label, x + 10, 626, tile - 20, 9, '#ebd6f7');
  });
  rect(36, 668, 468, 1, '#6a4a88');
  line(poster.date, 37, 689, 10, 550, MUTED, 299);
  right('awesome-astron-workflow.dev', 503, 689, 10, MUTED, 163);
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
  const { cover, rect, brand, line } = painter;
  cover(art, 0, 0, WIDTH, 249);
  const shade = ctx.createLinearGradient(0, 110, 0, 249);
  shade.addColorStop(0, '#1d122b00'); shade.addColorStop(.7, '#1d122bbc'); shade.addColorStop(1, '#1d122b');
  rect(0, 100, WIDTH, 149, shade);
  brand(brandName);
  const edition = recapEdition(title, title === '2026 in review' || title === '2026 年度回顾', locale);
  edition.forEach((value, index) =>
    line(value, 20, 74 + index * 38, edition.length > 1 ? 35 : locale === 'zh-CN' ? 27 : 32, 830, WHITE, 210));
  rect(20, 191, 46, 46, '#d9adfa', 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(22, 193, 42, 42, 10); ctx.clip();
  if (avatar) cover(avatar, 22, 193, 42, 42, .5);
  else {
    rect(22, 193, 42, 42, '#36224f');
    line(recapInitials(identity.name, identity.login), 33, 219, 14, 800);
  }
  ctx.restore();
  line(identity.name, 76, 213, 23, 800, WHITE, 321);
  line((identity.prefix ?? '') + '@' + identity.login, 77, 232, 12, 550, MUTED, 321);
}

function drawSparkProjects(painter: ReturnType<typeof makePainter>, spark: SparkEcosystemData, locale: string, titleY: number) {
  const { line, right, rect } = painter;
  const hf = sparkText(locale);
  const projects = spark.projects.items.slice(0, 3);
  const suffix = spark.projects.items.length > 3 ? ' · ' + projects.length + '/' + spark.projects.items.length : '';
  line(hf.projectsTitle + suffix, 20, titleY, 15, 750);
  if (!projects.length) line(spark.projects.complete ? hf.noProjects : hf.partial, 20, titleY + 24, 11, 550, MUTED);
  projects.forEach((project, i) => {
    const y = titleY + 12 + 58 * i;
    rect(20, y, 380, 52, '#3d2850', 7);
    line(project.id, 28, y + 16, 11, 700, WHITE, 310);
    right(project.format?.toUpperCase() || (project.type === 'space' ? 'Space' : project.type === 'dataset' ? 'Dataset' : 'Model'), 392, y + 16, 9, '#eed0ab');
    line(project.date + ' · ' + hf.base + ' ' + project.base, 28, y + 31, 9, 500, MUTED, 358);
    const downloads = modelDownloads(project, locale);
    if (downloads) line(downloads, 28, y + 44, 10, 700, '#f5daae', 358);
  });
  const end = titleY + 20 + projects.length * 58;
  if (projects.some((project) => project.type === 'model')) {
    line(hf.downloadsDate(spark.observedAt.slice(0, 10)), 20, end, 10, 500, MUTED);
  }
  return Math.max(end, titleY + 24);
}

type Painter = ReturnType<typeof makePainter>;
type Recap = ReturnType<typeof buildContributorRecap>;
const modelHistoryLimit = 3;
const repositoryActivityHeight = (spark: SparkEcosystemData) => 108 + 42 * Math.min(modelHistoryLimit, spark.repositoryActivity.items.length);

function drawRepositoryActivityCounts({ rect, line, section }: Painter, spark: SparkEcosystemData, locale: string, y: number) {
  const hf = sparkText(locale);
  section(hf.repositoryActivity, y);
  repositoryCommitCounts(spark, locale).forEach((signal, index) => {
    const x = 20 + 194 * index;
    rect(x, y + 11, 186, 48, '#302042', 8);
    line(countLabel(signal, locale), x + 10, y + 34, 20, 810, '#f1d8ff');
    line(signal.label, x + 10, y + 50, 10, 600, MUTED);
  });
  line(hf.repositoryCoverage(spark.repositoryActivity.covered, spark.repositoryActivity.scope), 20, y + 76, 10, 520, MUTED);
}

function drawRepositoryCommitHistory({ rect, line, right, section }: Painter, spark: SparkEcosystemData, locale: string, y: number) {
  const hf = sparkText(locale);
  const cards = spark.repositoryActivity.items.slice(0, modelHistoryLimit);
  if (!cards.length) return;
  const suffix = cards.length < spark.repositoryActivity.items.length ? ' · ' + cards.length + '/' + spark.repositoryActivity.items.length : '';
  section(hf.repositoryCommits + suffix, y);
  cards.forEach((card, index) => {
    const top = y + 12 + index * 42;
    rect(20, top, 380, 37, '#3d2850', 7);
    line(card.title || card.repo, 28, top + 14, 11, 700, WHITE, 280);
    right(hf[card.kind], 392, top + 14, 9, '#eed0ab', 76);
    line(card.date + ' · ' + card.repo, 28, top + 29, 9, 500, MUTED, 360);
  });
}

function drawRecapSummary(ctx: CanvasRenderingContext2D, { rect, line, wrapped }: Painter, recap: Recap, y: number) {
  const backdrop = ctx.createLinearGradient(20, y, 400, y + 134);
  backdrop.addColorStop(0, '#35234a');
  backdrop.addColorStop(1, '#53335e');
  rect(20, y, 380, 134, '#916aa9', 10);
  rect(21, y + 1, 378, 132, backdrop, 9);
  line('✦ ' + recap.labels.persona, 31, y + 20, 11, 780, '#efcfff');
  if (recap.persona) {
    line(recap.persona.name, 31, y + 45, 22, 830, WHITE, 354);
    wrapped(recap.persona.evidence, 31, y + 63, 354, 10);
  }
  if (recap.traits.length) {
    const top = y + (recap.persona ? 93 : 42);
    const width = (358 - 6 * (recap.traits.length - 1)) / recap.traits.length;
    line(recap.labels.traits, 31, top - 5, 9, 700, '#f0d5fc');
    recap.traits.forEach((trait, i) => {
      const x = 31 + (width + 6) * i;
      rect(x, top, width, 35, '#2a1a3c', 6);
      line(trait.name, x + 5, top + 12, 9, 740, '#fadcf7', width - 10);
      wrapped(trait.evidence, x + 5, top + 23, width - 10, 8, MUTED);
    });
  }
}

function drawRecapKeywords({ rect, line }: Painter, recap: Recap, y: number, year: boolean) {
  line(year ? recap.labels.yearKeywords : recap.labels.keywords, 20, y, 15, 750);
  recap.keywords.forEach((keyword, i) => {
    const x = 20 + (i % 2) * 192;
    const top = y + 10 + Math.floor(i / 2) * 24;
    rect(x, top, 185, 19, i % 3 === 1 ? '#553752' : '#442d5d', 9);
    line(keyword, x + 9, top + 13, 10, 650, '#f3d9fb', 168);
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
    painter.rect(20, top, 380, 38, '#3d2850', 7);
    painter.line(item.title[lang], 29, top + 15, 11, 730, WHITE, 359);
    const label = item.historical ? text.wikiHistory : item.category[lang];
    painter.line(label + ' · ' + text.wikiListing + ' ' + item.listedOn, 29, top + 29, 9, 560, MUTED, 359);
  });
}

export async function renderContributorPng(
  card: CardData, text: CardLabels, title: string, brandName: string, locale: string,
  spark: SparkEcosystemData | null = null, projects: VerifiedSparkProject[] = [], wikiCases: SparkWikiCase[] = [],
) {
  const recap = buildContributorRecap(card, spark, locale, projects, wikiCases);
  const [art, avatar] = await Promise.all([
    loadImage(recap.art).then((image) => image ?? (recap.art === defaultRecapArt ? null : loadImage(defaultRecapArt))),
    loadImage(card.profile.avatar),
  ]);
  if (!art) throw new Error('The contribution illustration could not be loaded');
  const recapHeight = recap.persona || recap.traits.length ? 146 : 0;
  const keywordHeight = recap.keywords.length ? 34 + 24 * Math.ceil(recap.keywords.length / 2) : 0;
  const tracked = card.total > 0;
  const collaborators = card.collaborators.top;
  const showCollaboration = tracked || collaborators.length > 0;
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
  const hfText = sparkText(locale);

  const collaborationY = tracked ? (card.topRepos.length ? 351 : 252) : 56;
  const notesY = collaborationY + Math.max(1, collaborators.length) * 31 + 28;
  const backContentY = showCollaboration ? notesY + 43 : 58;
  const hfBackY = backContentY + keywordHeight;
  const hfProjectEnd = spark ? Math.max(24, 23 + 58 * Math.min(3, spark.projects.items.length)) : 0;
  const hfCommits = spark ? Math.min(3, spark.repositoryActivity.items.length) : 0;
  const verifiedY = hfBackY + (spark ? hfProjectEnd + 38 + 42 * hfCommits + (hfCommits ? 22 : 0) : 0);
  const wikiY = verifiedY + (selectedProjects.length ? projectHeight + 27 : 0);
  const backEnd = wikiY + wikiCaseHeight(wikiCases);
  const frontEnd = 282 + recapHeight + (tracked ? 327 : 0) + supplementaryHeight + (months.length ? 110 : 0) + (spark ? 250 : 0);
  const height = Math.max(460, frontEnd, backEnd) + 42;
  const { ctx, painter, panel, png } = createCardCanvas(height);
  const { rect, line, right, rule, brand, section, legend, wrapped } = painter;

  function drawMetrics(metrics: readonly (readonly [string, number])[], y: number) {
    metrics.forEach(([label, value], index) => {
      const x = 20 + (index % 2) * 194;
      const top = y + Math.floor(index / 2) * 66;
      rect(x, top, 186, 58, '#583977', 9);
      rect(x + 1, top + 1, 184, 56, '#302042', 8);
      line(format.format(value), x + 10, top + 27, 24, 810, '#f1d8ff');
      line(label, x + 10, top + 45, 11, 600, MUTED, 166);
    });
  }

  panel(MARGIN, () => {
    rect(0, 0, WIDTH, height, '#1d122b');
    drawCardHero(ctx, painter, art, avatar, title, brandName, locale, card.profile);
    line(text.time(card.from, card.to) + ' · ' + text.dates, 20, 266, 11, 520, MUTED);
    if (recapHeight) drawRecapSummary(ctx, painter, recap, 280);
    let y = 282 + recapHeight;

    if (tracked) {
      drawMetrics([[text.total, card.total], [text.active, card.activeDays], [text.streak, card.longestStreak], [text.repos, card.repoCount]], y);
      section(text.journey, y + 156);
      const { buckets, unit } = card.chart;
      const max = Math.max(1, ...buckets.map((point) => point.commit + point.pr + point.issue));
      const every = Math.ceil(buckets.length / 12);
      const step = 380 / buckets.length;
      const bottom = y + 272;
      for (let row = y + 172; row <= bottom; row += 25) rect(20, row, 380, 1, '#4b365f');
      buckets.forEach((point, index) => {
        const x = 20 + step * index;
        let barY = bottom;
        for (const kind of KINDS) {
          const barHeight = 98 * point[kind] / max;
          barY -= barHeight;
          rect(x, barY, Math.max(1, step - 3), barHeight, COLORS[kind], 1);
        }
        if (index % every === 0) line(bucketLabel(point.key, unit, locale), x, bottom + 16, 9, 550, MUTED, Math.max(15, step * every - 1));
      });
      legend(text, bottom + 36);
      y += 327;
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
        rect(x, y + 75 - barHeight, w, barHeight, '#c99bfa', 3);
        if (index % every === 0) {
          line(format.format(count), x, y + 70 - barHeight, 9, 740, WHITE);
          line(date.format(new Date(month + '-01T00:00:00Z')), x, y + 94, 9, 550, MUTED, step * every - 4);
        }
      });
      y += 110;
    }
    if (spark) {
      rule(y);
      line(hfText.title, 20, y + 24, 15, 770, '#f2d5ff');
      right('@' + spark.login, 400, y + 24, 11, MUTED, 125);
      const metrics = [[hfText.like, spark.likes, '#f3c982'], [hfText.discussion, spark.discussion, '#91dbc9'], [hfText.projects, spark.projects, '#d0a3f9']] as const;
      metrics.forEach(([label, value, tint], index) => {
        const x = 20 + 129 * index;
        rect(x, y + 34, 121, 56, '#3c2a50', 8);
        line(countLabel(value, locale), x + 10, y + 61, 22, 810, tint);
        line(label, x + 10, y + 78, 10, 600, MUTED, 105);
      });
      line(hfText.coverage(spark.scopeCount), 20, y + 107, 10, 600, MUTED);
      wrapped(hfText.method, 20, y + 123, 380, 10);
      if (sparkHasGaps(spark)) line(hfText.partial, 20, y + 151, 10, 600, '#efd0bf');
      drawRepositoryActivityCounts(painter, spark, locale, y + 173);
    }
    if (!tracked && !supplementary.length && !spark && !showCollaboration && card.complete) line(text.empty, 20, y + 25, 12, 550, MUTED);
    rule(height - 38);
    line((tracked ? text.scope(card.scopeCount) + ' · ' : '') + 'awesome-astron-workflow.dev', 20, height - 17, 10, 520, MUTED);
  });

  panel(MARGIN + WIDTH + GAP, () => {
    const fill = ctx.createLinearGradient(0, 0, 370, height);
    fill.addColorStop(0, '#3b2254');
    fill.addColorStop(.63, '#231530');
    fill.addColorStop(1, '#201329');
    rect(0, 0, WIDTH, height, fill);
    brand(brandName);
    right('@' + card.profile.login, 400, 28, 11, MUTED, 170);
    if (tracked) {
      rect(20, 45, 380, 8, '#593773', 4);
      let x = 20;
      for (const kind of KINDS) {
        const width = 380 * card.counts[kind] / card.total;
        rect(x, 45, width, 8, COLORS[kind], 2);
        x += width;
      }
      legend(text, 76, card.counts);
      rule(94);
      const milestones = [card.first, card.latest].filter((item) => item !== null);
      if (milestones.length) section(text.highlights, 121);
      milestones.forEach((item, index) => {
        const y = 133 + 47 * index;
        rect(20, y, 380, 40, '#3d2850', 7);
        rect(20, y, 3, 40, '#c382f6', 1);
        line(item.date + ' · ' + item.repo, 29, y + 15, 10, 530, MUTED, 356);
        line(item.title || text[item.kind], 29, y + 31, 12, 650, WHITE, 356);
      });
      if (card.topRepos.length) section(text.projects, 247);
      card.topRepos.forEach(({ repo, count }, index) => {
        const y = 270 + 24 * index;
        line(repo, 20, y, 12, 600, WHITE, 232);
        rect(253, y - 7, 105, 5, '#503568', 2);
        rect(253, y - 7, 105 * count / card.topRepos[0].count, 5, '#d297f6', 2);
        right(format.format(count), 400, y);
      });
    }
    if (showCollaboration) {
      section(text.collaborators, collaborationY);
      if (!collaborators.length) line(text.emptyCollaborators, 20, collaborationY + 26, 11, 500, MUTED);
      collaborators.forEach(({ login, threads, score }, index) => {
        const y = collaborationY + 13 + 31 * index;
        rect(20, y, 380, 25, '#42275b', 6);
        rect(26, y + 3, 20, 19, '#d0a3f9', 5);
        line(String(index + 1), 33, y + 17, 11, 830, '#241136');
        line('@' + login, 53, y + 17, 12, 660, WHITE, 201);
        right(text.threads(threads) + ' · ' + text.points(score), 393, y + 17, 10, MUTED, 160);
      });
      line(text.collaborationScope(card.collaborators.coveredRepos, card.collaborators.scopeRepos, card.collaborators.earliestCutoff ?? ''), 20, notesY, 10, 500, MUTED);
      wrapped(text.methods, 20, notesY + 15, 380, 10);
    }
    if (keywordHeight) drawRecapKeywords(painter, recap, backContentY, title === text.year);
    if (spark) {
      const end = drawSparkProjects(painter, spark, locale, hfBackY);
      drawRepositoryCommitHistory(painter, spark, locale, end + 32);
    }
    if (selectedProjects.length) {
      const suffix = projects.length > selectedProjects.length ? ' · ' + selectedProjects.length + '/' + projects.length : '';
      section(projectText.title + suffix, verifiedY);
      let y = verifiedY + 12;
      selectedProjects.forEach((item, index) => {
        const recent = recentByProject[index];
        const tileHeight = recent.length ? 23 + recent.length * 29 : 43;
        rect(20, y, 380, tileHeight, '#3d2850', 7);
        line(item.repository, 29, y + 16, 11, 700, WHITE, 232);
        const badge = item.mode === 'device_rules' ? projectText.deviceRules : item.mode === 'runtime' ? projectText.runtime :
          item.mode === 'compatibility' ? projectText.compatibility : item.model;
        right(badge, 391, y + 16, 9, '#e4caff', 120);
        if (recent.length) {
          recent.forEach((record, index) => {
            const top = y + 24 + index * 29;
            line(record.date + ' · #' + record.number, 29, top + 6, 9, 620, MUTED);
            line(record.title, 29, top + 19, 10, 580, WHITE, 356);
          });
        } else {
          wrapped(item.context?.[locale === 'zh-CN' ? 'zh' : 'en'] || projectText.on(item.verifiedOn), 29, y + 30, 358, 9);
        }
        y += tileHeight + 6;
      });
    }
    drawWikiCases(painter, wikiCases, locale, wikiY);
    rule(height - (card.complete ? 38 : 50));
    line(supplementary.length > 0 && !tracked ? text.sparkSource : text.source, 20, height - (card.complete ? 17 : 33), 10, 500, MUTED);
    if (!card.complete) line(text.partial, 20, height - 16, 10, 600, '#ecd0fe');
  });

  return png();
}



export async function renderHuggingFacePng(spark: SparkEcosystemData, text: CardLabels, title: string, brandName: string, locale: string) {
  const hf = sparkText(locale);
  const recap = buildContributorRecap(null, spark, locale);
  const artUrl = recap.art;
  const [art, avatar] = await Promise.all([
    loadImage(artUrl).then((image) => image ?? (artUrl === defaultRecapArt ? null : loadImage(defaultRecapArt))),
    loadImage(spark.avatar || ''),
  ]);
  if (!art) throw new Error('The contribution illustration could not be loaded');
  const offset = recap.persona || recap.traits.length ? 146 : 0;
  const keywordHeight = recap.keywords.length ? 34 + 24 * Math.ceil(recap.keywords.length / 2) : 0;
  const wikiCases = spark.wikiCases ?? [];
  const baseHeight = 585 + Math.max(offset, keywordHeight) + repositoryActivityHeight(spark);
  const height = baseHeight + wikiCaseHeight(wikiCases);
  const { ctx, painter, panel, png } = createCardCanvas(height);
  const { rect, line, right, rule, brand, section, wrapped } = painter;

  panel(MARGIN, () => {
    rect(0, 0, WIDTH, height, '#1d122b');
    drawCardHero(ctx, painter, art, avatar, title, brandName, locale, {
      login: spark.login, name: spark.name || spark.login, prefix: 'Hugging Face ',
    });
    line(text.time(spark.from, spark.to) + ' · ' + text.dates, 20, 266, 11, 520, MUTED);
    if (offset) drawRecapSummary(ctx, painter, recap, 280);
    section(hf.title, 294 + offset);
    const metrics = [[hf.like, spark.likes, '#f3c982'], [hf.discussion, spark.discussion, '#91dbc9'], [hf.projects, spark.projects, '#d0a3f9']] as const;
    metrics.forEach(([label, value, tint], index) => {
      const x = 20 + 129 * index;
      rect(x, 305 + offset, 121, 56, '#3c2a50', 8);
      line(countLabel(value, locale), x + 10, 331 + offset, 22, 810, tint);
      line(label, x + 10, 349 + offset, 10, 600, MUTED, 105);
    });
    section(hf.discussion, 397 + offset);
    const available = spark.discussion.count !== null;
    const breakdown = [[hf.opened, spark.discussion.opened], [hf.replies, spark.discussion.replies]] as const;
    breakdown.forEach(([label, count], index) => {
      const x = 20 + index * 194;
      rect(x, 408 + offset, 186, 52, '#302042', 9);
      line(countLabel({ count: available ? count : null, complete: spark.discussion.complete }, locale), x + 10, 433 + offset, 20, 810, '#f1d8ff');
      line(label, x + 10, 450 + offset, 11, 600, MUTED);
    });
    wrapped(hf.method, 20, 482 + offset, 380, 10);
    if (sparkHasGaps(spark)) line(hf.partial, 20, 516 + offset, 10, 600, '#efd0bf');
    drawRepositoryActivityCounts(painter, spark, locale, 542 + offset);
    rule(height - 42);
    line(hf.coverage(spark.scopeCount), 20, height - 22, 10, 520, MUTED);
  });

  panel(MARGIN + WIDTH + GAP, () => {
    rect(0, 0, WIDTH, height, '#21162e');
    brand(brandName);
    right('@' + spark.login, 397, 28, 11, MUTED, 180);
    if (keywordHeight) drawRecapKeywords(painter, recap, 70, title === text.year);
    const end = drawSparkProjects(painter, spark, locale, 70 + keywordHeight);
    const threads = spark.discussion.highlights;
    if (threads.length > 0) {
      const titleY = end + 43;
      section(hf.threads, titleY);
      threads.forEach((thread, i) => {
        const y = titleY + 12 + 55 * i;
        rect(20, y, 380, 47, '#3d2850', 7);
        wrapped(thread.title || hf.discussion, 28, y + 16, 361, 11, WHITE);
        line(thread.date, 28, y + 40, 9, 500, MUTED);
      });
    }
    drawRepositoryCommitHistory(painter, spark, locale, end + (threads.length ? 73 + 55 * threads.length : 32));
    drawWikiCases(painter, wikiCases, locale, baseHeight - 30);
    rule(height - 42);
    line('huggingface.co/' + spark.login, 20, height - 22, 10, 520, MUTED);
  });
  return png();
}
