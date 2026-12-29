const violet = '#5e35ab';
const ink = '#241c31';

export const devstatsTheme = {
  ink,
  muted: '#645771',
  violet,
  paper: '#fcf5ee',
  paperTexture: {
    opacity: 15 / 255,
    stops: [[0, '#fffaf2'], [.54, '#f8f1fc'], [1, '#fff6ed']],
  },
  cream: '#fffdf8',
  board: '#eee9f0',
  layer: '#e8ddeb',
  lavender: '#eee6f3',
  pink: '#f3dfeb',
  frame: '#bdadd2',
  rule: '#dbcdde',
  roseInk: '#d87caf',
  berry: '#664965',
  shadow: ink + '26',
  sparkSignals: { like: '#654471', discussion: '#47367d', projects: violet },
  activity: { commit: '#6b47b3', pr: '#ca659d', issue: '#8a72c0' },
} as const;

export function devstatsPaperGradient(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) {
  const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
  for (const [position, color] of devstatsTheme.paperTexture.stops) gradient.addColorStop(position, color);
  return gradient;
}
