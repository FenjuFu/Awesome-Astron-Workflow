import { deviceRuleFiles, pocketPalRulesConsumer, readDeviceRulesProof } from './spark-device-rules.js';

const MODEL = /\bspark[-_ ]?x?2[._]([56])[-_. ]?(1[._]7b|4b)(?=[-_\s@'"\x60./:),}\]]|$)/gi;
const JS_SOURCE = /\.(?:[cm]?[jt]sx?|py|html|swift|kt|cpp|c|go|rs)$/i;
const ENV_SAMPLE = /(?:^|\/)\.env\.(?:example|sample|template)$/i;
const MAX_FILES = 12;
const MAX_SIZE = 240_000;

const spaces = (value) => value.replace(/[^\n]/g, ' ');
const evidenceString = (value) =>
  /^spark[-_ ]?x?2[._][56][-_. ]?(?:1[._]7b|4b)[a-z\d_.-]*$/i.test(value) ||
  /^(?:https:\/\/huggingface\.co\/)?XHToken\/[\w./-]+\.gguf$/i.test(value) ||
  /^(?:(?:https:\/\/[\w.-]+|\x24\{[\w.]+\})?\/[\w./-]*chat\/completions|\/chat\/completions)$/i.test(value) ||
  /^[A-Z][A-Z\d_]{2,60}$/.test(value);

function regexEnd(code, start) {
  let inClass = false;
  for (let i = start + 1; i < code.length && code[i] !== '\n'; i += 1) {
    if (code[i] === '\\') { i += 1; continue; }
    if (code[i] === '[') inClass = true;
    if (code[i] === ']') inClass = false;
    if (code[i] === '/' && !inClass) {
      while (/[dgimsuvy]/.test(code[i + 1] ?? '')) i += 1;
      return i + 1;
    }
  }
  return start;
}

function withoutComments(code) {
  let output = '';
  let previous = '';
  for (let i = 0; i < code.length;) {
    const char = code[i];
    const pair = code.slice(i, i + 2);
    let end = i;
    if (pair === '//' || (char === '#' && (/\s/.test(code[i + 1] || '') || code[i + 1] === '!'))) {
      end = code.indexOf('\n', i);
      if (end < 0) end = code.length;
    } else if (pair === '/*') {
      const close = code.indexOf('*/', i + 2);
      end = close < 0 ? code.length : close + 2;
    } else if (code.startsWith('"""', i) || code.startsWith("'''", i)) {
      const close = code.indexOf(code.slice(i, i + 3), i + 3);
      end = close < 0 ? code.length : close + 3;
    } else if (char === '/' && (!previous || /[=(:,!&|?;{[~<>]/.test(previous) ||
      /\b(?:return|throw|case|yield)\s*$/.test(code.slice(Math.max(0, i - 14), i)))) {
      end = regexEnd(code, i);
      if (end > i) previous = 'r';
    } else if (char === '"' || char === "'" || char === '\x60') {
      end = i + 1;
      while (end < code.length && code[end] !== char && (char === '\x60' || code[end] !== '\n')) {
        end += code[end] === '\\' ? 2 : 1;
      }
      if (code[end] === char) {
        const value = code.slice(i + 1, end);
        output += char + (evidenceString(value) ? value : spaces(value)) + char;
        previous = char;
        i = end + 1;
        continue;
      }
    }
    if (end > i) {
      output += spaces(code.slice(i, end));
      i = end;
    } else {
      output += char;
      if (char.trim()) previous = char;
      i += 1;
    }
  }
  return output;
}

function modelName(match) {
  return 'Spark-X2.' + match[1] + '-' + (match[2].toLowerCase() === '4b' ? '4B' : '1.7B');
}

function countLine(text, offset) {
  return text.slice(0, offset).split('\n').length;
}

function hasRemoteCall(text) {
  return /\bchat\.completions\.(?:create|stream)\s*\(/i.test(text) ||
    (/(?:\/chat\/completions\b|\bchatCompletionsUrl\b)/i.test(text) &&
      /\b(?:fetch|fetcher|post|request|urlopen)\s*\(/i.test(text));
}

function hasRequestBody(text) {
  return /\b(?:body\s*:\s*)?JSON\.stringify\s*\(/.test(text) ||
    /\bchat\.completions\.(?:create|stream)\s*\(/i.test(text) ||
    /\b(?:json|data)\s*=/.test(text) && /\brequests?\.(?:post|request)\s*\(/.test(text);
}

const escaped = (value) => value.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
const bodyUses = (name, text) => {
  const binding = escaped(name);
  return new RegExp('\\bmodel\\s*[:=]\\s*' + binding + '\\b').test(text) ||
    new RegExp('\\bJSON\\.stringify\\s*\\(\\s*\\{[^}]*\\b' + binding + '\\s*(?:,|\\})', 's').test(text) && name.toLowerCase() === 'model';
};
const remoteBodyUses = (body, text) =>
  new RegExp('\\bJSON\\.stringify\\s*\\(\\s*' + escaped(body) + '\\s*\\)').test(text) ||
  new RegExp('\\b(?:json|data)\\s*=\\s*' + escaped(body) + '\\b').test(text);

function isBoundToRequest(code, match) {
  const before = code.slice(Math.max(0, match.index - 1200), match.index);
  const directlyInBody = /\bmodel\s*[:=]\s*["'\x60]$/i.test(before) &&
    /(?:JSON\.stringify\s*\(\s*\{[^}]*|\bchat\.completions\.(?:create|stream)\s*\([^)]*)$/is.test(before);
  if (directlyInBody) return true;

  const property = before.match(/\b([A-Za-z_$]\w*)\.model\s*=\s*["'\x60]$/i);
  if (property && remoteBodyUses(property[1], code)) return true;

  const identifier = before.match(/(?:^|[\n;]\s*|\b(?:const|let|var)\s+)([A-Za-z_$]\w*)\s*=\s*(?:[^\n;'"&\x60]*?(?:\|\||\?\?| or )\s*)?["'\x60]$/i);
  if (identifier && bodyUses(identifier[1], code)) return true;

  const object = before.match(/\b([A-Za-z_$]\w*)\s*=\s*\{[^{}]*\bmodel\s*:\s*["'\x60]$/is);
  if (object && remoteBodyUses(object[1], code)) return true;

  return false;
}

export function readRuntimeProof(text) {
  const code = withoutComments(text);
  const canCallRemote = hasRemoteCall(code) && hasRequestBody(code);
  for (const match of code.matchAll(MODEL)) {
    const after = code.slice(match.index + match[0].length, match.index + match[0].length + 140);
    const before = code.slice(Math.max(0, match.index - 110), match.index);
    if (canCallRemote && isBoundToRequest(code, match)) {
      return { model: modelName(match), mode: 'cloud', line: countLine(code, match.index) };
    }
    if (/XHToken\/$/i.test(before) && /\.gguf\b/i.test(after) &&
      /(?:\b(?:llama_model_load_from_file|llama_load_model_from_file|loadGGUF)\s*\(|\bLlama\s*\(\s*model_path\s*=)/i.test(code)) {
      return { model: modelName(match), mode: 'gguf', line: countLine(code, match.index) };
    }
  }
  return null;
}

function readEnvProof(runtime, env) {
  const code = withoutComments(runtime);
  if (!hasRemoteCall(code) || !hasRequestBody(code)) return null;
  for (const [index, row] of env.split('\n').entries()) {
    const values = row.match(/^\s*([A-Z][A-Z\d_]*)\s*=\s*["']?(spark[^"'#\s]+)/i);
    if (!values) continue;
    const match = [...values[2].matchAll(MODEL)][0];
    if (!match) continue;
    const name = escaped(values[1]);
    const envAccess = '(?:(?:process\\.)?env\\.' + name + '|os\\.getenv\\(\\s*["\']' + name + '["\']\\s*\\))';
    const direct = new RegExp('\\bmodel\\s*[:=]\\s*' + envAccess).exec(code);
    if (direct) return { model: modelName(match), mode: 'cloud', line: countLine(code, direct.index), configLine: index + 1 };
    const alias = new RegExp('\\b(?:const|let)\\s+([A-Za-z_$]\\w*)\\s*=\\s*' + envAccess).exec(code);
    if (alias && bodyUses(alias[1], code)) {
      return { model: modelName(match), mode: 'cloud', line: countLine(code, alias.index), configLine: index + 1 };
    }
  }
  return null;
}

const sourceIsEligible = (path) => (JS_SOURCE.test(path) || ENV_SAMPLE.test(path)) &&
  !/(?:^|\/)(?:tests?|__tests__|fixtures|node_modules|vendor|dist|assets|docs?)\/|(?:test|spec|min)\.[^.]+$/i.test(path);
const priority = (path) => {
  let score = /(?:^|\/)(?:api|worker|server|backend|app)\/|(?:^|\/)(?:server|worker|app)\.[^.]+$/i.test(path) ? 8 : 0;
  if (/(?:chat|llm|model|ai|spark|advisor|lesson|agent|provider|runtime|mouthpiece)/i.test(path)) score += 5;
  if (ENV_SAMPLE.test(path)) score += 4;
  return score;
};
const encoded = (path) => path.split('/').map(encodeURIComponent).join('/');

export async function scanSparkIntegration(github, repository, sha, preferredPath = '', treeSha = sha) {
  const tree = await github('/repos/' + repository.full_name + '/git/trees/' + treeSha + '?recursive=1');
  const knownRuleFiles = deviceRuleFiles(repository.full_name);
  const candidates = (Array.isArray(tree.tree) ? tree.tree : [])
    .filter((item) => item.type === 'blob' && typeof item.path === 'string' && item.size > 0 && item.size <= MAX_SIZE &&
      (sourceIsEligible(item.path) || knownRuleFiles.includes(item.path)))
    .map((item) => item.path)
    .sort((a, b) => Number(knownRuleFiles.includes(b)) - Number(knownRuleFiles.includes(a)) || priority(b) - priority(a) || a.localeCompare(b));
  const paths = [...new Set([...(preferredPath ? [preferredPath] : []), ...candidates])].slice(0, MAX_FILES);

  const sources = [];
  const read = async (path) => {
    const file = await github('/repos/' + repository.full_name + '/contents/' + encoded(path) + '?ref=' + sha);
    if (file.type !== 'file' || file.encoding !== 'base64' || typeof file.content !== 'string' || file.size > MAX_SIZE) return null;
    return { path, sha: file.sha, content: Buffer.from(file.content, 'base64').toString('utf8') };
  };
  const url = (path, line) => repository.html_url + '/blob/' + sha + '/' + encoded(path) + '#L' + line;
  for (let i = 0; i < paths.length; i += 4) {
    const results = await Promise.allSettled(paths.slice(i, i + 4).map(read));
    for (const result of results) {
      if (result.status !== 'fulfilled' || !result.value) continue;
      const file = result.value;
      sources.push(file);
      if (knownRuleFiles.includes(file.path)) {
        const match = readDeviceRulesProof(file.content, file.path);
        if (match) return {
          proof: { ...match, evidencePath: file.path, fileSha: file.sha, evidence: url(file.path, match.line), supportingEvidence: pocketPalRulesConsumer },
          checkedFiles: sources.length,
        };
      }
      if (!sourceIsEligible(file.path) || ENV_SAMPLE.test(file.path)) continue;
      const match = readRuntimeProof(file.content);
      if (match) {
        return { proof: { ...match, evidencePath: file.path, fileSha: file.sha, evidence: url(file.path, match.line) }, checkedFiles: sources.length };
      }
    }
  }

  for (const env of sources.filter((item) => ENV_SAMPLE.test(item.path))) {
    for (const runtime of sources.filter((item) => JS_SOURCE.test(item.path))) {
      const match = readEnvProof(runtime.content, env.content);
      if (match) return {
        proof: { ...match, evidencePath: runtime.path, fileSha: runtime.sha, evidence: url(runtime.path, match.line),
          configPath: env.path, configSha: env.sha,
          supportingEvidence: url(env.path, match.configLine) },
        checkedFiles: sources.length,
      };
    }
  }
  return { proof: null, checkedFiles: sources.length };
}
