import type { CardData, CardLabels } from './ContributorCard';
import { countLabel, repositoryCommitCounts, modelDownloads, sparkHasGaps, sparkText, type SparkEcosystemData } from '../utils/sparkEcosystem';
import { buildContributorRecap, defaultRecapArt } from '../utils/contributorRecap';
import { sparkProjectLabels, type VerifiedSparkProject } from '../utils/sparkProjects';

const WIDTH = 420;
const MARGIN = 17;
const GAP = 18;
const SCALE = 3;
const KINDS = ['commit', 'pr', 'issue'] as const;
const COLORS = { commit: '#a591ff', pr: '#dd8eef', issue: '#91dbc9' };
const WHITE = '#fbf3ff';
const MUTED = '#d0bae8';
const FONT = 'system-ui, "Microsoft YaHei", sans-serif';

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

  const png = () => new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png');
  });
  return { ctx, painter, panel, png };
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
  if (title === '2026 in review') {
    line('2026 in', 20, 73, 35, 830, WHITE);
    line('review', 20, 111, 35, 830, WHITE);
  } else {
    line(title, 20, 78, locale === 'zh-CN' ? 27 : 32, 810, WHITE, 210);
  }
  rect(20, 191, 46, 46, '#d9adfa', 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(22, 193, 42, 42, 10); ctx.clip();
  if (avatar) cover(avatar, 22, 193, 42, 42, .5);
  else {
    rect(22, 193, 42, 42, '#36224f');
    line(identity.login.slice(0, 2).toUpperCase(), 33, 219, 14, 800);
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

export async function renderContributorPng(
  card: CardData, text: CardLabels, title: string, brandName: string, locale: string,
  spark: SparkEcosystemData | null = null, projects: VerifiedSparkProject[] = [],
) {
  const recap = buildContributorRecap(card, spark, locale);
  const [art, avatar] = await Promise.all([
    loadImage(recap.art).then((image) => image ?? (recap.art === defaultRecapArt ? null : loadImage(defaultRecapArt))),
    loadImage(card.profile.avatar),
  ]);
  if (!art) throw new Error('The contribution illustration could not be loaded');
  const recapHeight = recap.persona || recap.traits.length > 0 ? 146 : 0;
  const keywordHeight = recap.keywords.length ? 34 + 24 * Math.ceil(recap.keywords.length / 2) : 0;
  const coreHeight = (spark ? 846 + repositoryActivityHeight(spark) : 654) + Math.max(recapHeight, keywordHeight);
  const selectedProjects = projects.slice(0, 4);
  const HEIGHT = coreHeight + (selectedProjects.length ? 42 + selectedProjects.length * 48 : 0);
  const { ctx, painter, panel, png } = createCardCanvas(HEIGHT);
  const format = new Intl.NumberFormat(locale);
  const hfText = sparkText(locale);
  const { rect, line, right, rule, brand, section, legend, wrapped } = painter;

  panel(MARGIN, () => {
    rect(0, 0, WIDTH, HEIGHT, '#1d122b');
    drawCardHero(ctx, painter, art, avatar, title, brandName, locale, card.profile);
    line(text.time(card.from, card.to) + ' · ' + text.dates, 20, 266, 11, 520, MUTED);

    const metrics = [[text.total, card.total], [text.active, card.activeDays], [text.streak, card.longestStreak], [text.repos, card.repoCount]] as const;
    metrics.forEach(([label, value], i) => {
      const x = 20 + (i % 2) * 194;
      const y = 282 + recapHeight + Math.floor(i / 2) * 66;
      rect(x, y, 186, 58, '#583977', 9);
      rect(x + 1, y + 1, 184, 56, '#302042', 8);
      line(format.format(value), x + 10, y + 27, 24, 810, '#f1d8ff');
      line(label, x + 10, y + 45, 11, 600, MUTED);
    });

    section(text.journey, 438 + recapHeight);
    if (card.total === 0) line(text.empty, 20, 465 + recapHeight, 12, 500, MUTED);
    else {
      const { buckets, unit } = card.chart;
      const max = Math.max(1, ...buckets.map((p) => p.commit + p.pr + p.issue));
      const every = Math.ceil(buckets.length / 12);
      const step = 380 / buckets.length;
      const bottom = 554 + recapHeight;
      for (let y = 454 + recapHeight; y <= bottom; y += 25) rect(20, y, 380, 1, '#4b365f');
      buckets.forEach((point, i) => {
        const x = 20 + step * i;
        let y = bottom;
        for (const kind of KINDS) {
          const height = 98 * point[kind] / max;
          y -= height;
          rect(x, y, Math.max(1, step - 3), height, COLORS[kind], 1);
        }
        if (i % every === 0) line(bucketLabel(point.key, unit, locale), x, 570 + recapHeight, 9, 550, MUTED, Math.max(15, step * every - 1));
      });
      legend(text, 590 + recapHeight);
    }
    if (recapHeight) drawRecapSummary(ctx, painter, recap, 280);
    if (spark) {
      const offset = recapHeight;
      rule(613 + offset);
      line(hfText.title, 20, 637 + offset, 15, 770, '#f2d5ff');
      right('@' + spark.login, 400, 637 + offset, 11, MUTED);
      const metrics = [[hfText.like, spark.likes, '#f3c982'], [hfText.discussion, spark.discussion, '#91dbc9'], [hfText.projects, spark.projects, '#d0a3f9']] as const;
      metrics.forEach(([label, value, tint], i) => {
        const x = 20 + 129 * i;
        rect(x, 650 + offset, 121, 56, '#3c2a50', 8);
        line(countLabel(value, locale), x + 10, 677 + offset, 22, 810, tint);
        line(label, x + 10, 694 + offset, 10, 600, MUTED, 105);
      });
      line(hfText.coverage(spark.scopeCount), 20, 726 + offset, 10, 600, MUTED);
      wrapped(hfText.method, 20, 742 + offset, 380, 10);
      if (sparkHasGaps(spark)) line(hfText.partial, 20, 773 + offset, 10, 600, '#efd0bf');
      drawRepositoryActivityCounts(painter, spark, locale, 801 + offset);
    }
    rule(HEIGHT - 42);
    line(text.scope(card.scopeCount) + ' · awesome-astron-workflow.dev', 20, HEIGHT - 22, 10, 520, MUTED);
  });

  panel(MARGIN + WIDTH + GAP, () => {
    const fill = ctx.createLinearGradient(0, 0, 370, HEIGHT);
    fill.addColorStop(0, '#3b2254');
    fill.addColorStop(.63, '#231530');
    fill.addColorStop(1, '#201329');
    rect(0, 0, WIDTH, HEIGHT, fill);
    brand(brandName);
    right('@' + card.profile.login, 400, 28, 11, MUTED, 180);
    rect(20, 45, 380, 8, '#593773', 4);
    if (card.total) {
      let x = 20;
      for (const kind of KINDS) {
        const w = 380 * card.counts[kind] / card.total;
        rect(x, 45, w, 8, COLORS[kind], 2);
        x += w;
      }
    }
    legend(text, 76, card.counts);
    rule(94);

    section(text.highlights, 121);
    const milestones = [card.first, card.latest].filter((item) => item !== null);
    if (milestones.length === 0) line(text.empty, 20, 149, 12, 500, MUTED);
    milestones.forEach((item, i) => {
      const y = 133 + 47 * i;
      rect(20, y, 380, 40, '#3d2850', 7);
      rect(20, y, 3, 40, '#c382f6', 1);
      line(item.date + ' · ' + item.repo, 29, y + 15, 10, 530, MUTED, 356);
      line(item.title || text[item.kind], 29, y + 31, 12, 650, WHITE, 356);
    });

    let collaboratorsY = 266;
    if (card.topRepos.length > 0) {
      section(text.projects, 247);
      card.topRepos.forEach(({ repo, count }, i) => {
        const y = 270 + 24 * i;
        line(repo, 20, y, 12, 600, WHITE, 232);
        rect(253, y - 7, 105, 5, '#503568', 2);
        rect(253, y - 7, 105 * count / card.topRepos[0].count, 5, '#d297f6', 2);
        right(format.format(count), 400, y);
      });
      collaboratorsY = 351;
    }

    section(text.collaborators, collaboratorsY);
    if (!card.collaborators.top.length) line(text.emptyCollaborators, 20, collaboratorsY + 26, 11, 500, MUTED);
    card.collaborators.top.forEach(({ login, threads, score }, i) => {
      const y = collaboratorsY + 13 + 31 * i;
      rect(20, y, 380, 25, '#42275b', 6);
      rect(26, y + 3, 20, 19, '#d0a3f9', 5);
      line(String(i + 1), 33, y + 17, 11, 830, '#241136');
      line('@' + login, 53, y + 17, 12, 660, WHITE, 201);
      right(text.threads(threads) + ' · ' + text.points(score), 393, y + 17, 10, MUTED);
    });
    const noteY = collaboratorsY + Math.max(1, card.collaborators.top.length) * 31 + 28;
    line(text.collaborationScope(card.collaborators.coveredRepos, card.collaborators.scopeRepos, card.collaborators.earliestCutoff ?? ''), 20, noteY, 10, 500, MUTED);
    wrapped(text.methods, 20, noteY + 15, 380, 10);
    if (keywordHeight) drawRecapKeywords(painter, recap, noteY + 42, title === text.year);
    if (spark) {
      const end = drawSparkProjects(painter, spark, locale, noteY + 42 + keywordHeight);
      drawRepositoryCommitHistory(painter, spark, locale, end + 32);
    }
    if (selectedProjects.length) {
      const zh = locale === 'zh-CN';
      const projectText = sparkProjectLabels(zh);
      const titleY = coreHeight - 33;
      rule(titleY - 17);
      const suffix = projects.length > selectedProjects.length ? ' · ' + selectedProjects.length + '/' + projects.length : '';
      line(projectText.title + suffix, 20, titleY, 15, 750);
      selectedProjects.forEach((item, i) => {
        const y = titleY + 13 + 48 * i;
        rect(20, y, 380, 43, '#3d2850', 7);
        line(item.repository, 29, y + 16, 11, 700, WHITE, 252);
        const badge = item.mode === 'device_rules' ? projectText.deviceRules : item.mode === 'runtime' ? projectText.runtime :
          item.mode === 'compatibility' ? projectText.compatibility : item.model;
        right(badge, 391, y + 16, 9, '#e4caff', 116);
        const latest = item.contributions?.[0];
        if (latest && item.contributions) {
          line(projectText.records(item.contributions.length) + ' · ' + latest.date + ' · #' + latest.number + ' ' + latest.title,
            29, y + 31, 9, 550, MUTED, 356);
        } else {
          wrapped(item.context?.[zh ? 'zh' : 'en'] || projectText.on(item.verifiedOn), 29, y + 30, 358, 9);
        }
      });
    }
    rule(HEIGHT - (card.complete ? 42 : 55));
    line(text.source, 20, HEIGHT - (card.complete ? 22 : 38), 10, 500, MUTED);
    if (!card.complete) line(text.partial, 20, HEIGHT - 20, 10, 600, '#ecd0fe');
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
  const height = 585 + Math.max(offset, keywordHeight) + repositoryActivityHeight(spark);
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
    rule(height - 42);
    line('huggingface.co/' + spark.login, 20, height - 22, 10, 520, MUTED);
  });
  return png();
}
