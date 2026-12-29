const violet = '#5e35ab';
const ink = '#241c31';

export const devstatsTheme = {
  ink,
  muted: '#645771',
  violet,
  paper: '#f3e2d8',
  paperTexture: { base: '#f8eae0', opacity: 15 / 255 },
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
