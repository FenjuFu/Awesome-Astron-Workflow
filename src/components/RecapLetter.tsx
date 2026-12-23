import { useEffect, useRef, useState } from 'react';
import { Copy, Loader2, Mail } from 'lucide-react';
import { buildLetterEvidence, read2026LetterSources, type LetterSources } from '../utils/devstatsLetter';

type LetterState =
  | { kind: 'idle' | 'loading' | 'empty' | 'error' }
  | { kind: 'letter'; content: string };

const labels = {
  'zh-CN': {
    title: '写给你的 2026 年信',
    description: '星火会回看你在 2026 年的公开贡献，给你写一封信。',
    write: '请星火写信', rewrite: '再写一封', loading: '正在回看你的贡献并写信…',
    empty: '暂无可用于这封信的 2026 年公开贡献记录。',
    error: '来信暂未生成，请重试。', copy: '复制来信', copied: '来信已复制。', copyFailed: '可选中正文手动复制。',
  },
  en: {
    title: 'A letter to you for 2026',
    description: 'Ask Spark to look back over your public contributions in 2026 and write you a letter.',
    write: 'Write my letter', rewrite: 'Write another letter', loading: 'Looking back over your work and writing your letter…',
    empty: 'There are no public 2026 contribution records available for this letter yet.',
    error: 'Your letter could not be generated. Try again.', copy: 'Copy letter', copied: 'Letter copied.', copyFailed: 'Select the text to copy it manually.',
  },
};

export default function RecapLetter({ login, hfLogin, language, annualSources, ready }: {
  login: string; hfLogin: string; language: 'en' | 'zh-CN'; annualSources: LetterSources | null; ready: boolean;
}) {
  const text = labels[language];
  const [state, setState] = useState<LetterState>({ kind: 'idle' });
  const [copyNotice, setCopyNotice] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort('card closed'), []);

  async function writeLetter() {
    if (request.current || !ready) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort('timeout'), 120_000);
    request.current = controller;
    setCopyNotice('');
    setState({ kind: 'loading' });
    try {
      const sources = annualSources ?? await read2026LetterSources(login, hfLogin, controller.signal);
      controller.signal.throwIfAborted();
      const evidence = buildLetterEvidence(sources, language);
      if (!evidence) {
        setState({ kind: 'empty' });
        return;
      }
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify({ purpose: 'devstats-letter', language, evidence }),
      });
      if (!response.ok) throw new Error('Letter unavailable');
      const data = await response.json();
      const answer = data.choices?.[0]?.message?.content;
      if (typeof answer !== 'string' || !answer.trim()) throw new Error('Empty letter');
      controller.signal.throwIfAborted();
      const content = answer.trim()
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/\*\*([^*\n]+)\*\*/g, '$1')
        .replace(/\x60([^\x60\n]+)\x60/g, '$1');
      if (!content.trim()) throw new Error('Empty letter');
      setState({ kind: 'letter', content });
    } catch {
      if (controller.signal.reason !== 'card closed') setState({ kind: 'error' });
    } finally {
      window.clearTimeout(timeout);
      request.current = null;
    }
  }

  async function copyLetter(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopyNotice(text.copied);
    } catch {
      setCopyNotice(text.copyFailed);
    }
  }

  return <section className="cc-letter" aria-labelledby="cc-letter-title">
    <div className="cc-letter-heading">
      <div>
        <h3 id="cc-letter-title"><Mail size={17} aria-hidden="true" />{text.title}</h3>
        <p>{text.description}</p>
      </div>
      <button className="cc-write-letter" type="button" onClick={() => void writeLetter()} disabled={!ready || state.kind === 'loading'}>
        {state.kind === 'loading' && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
        {state.kind === 'loading' ? text.loading : state.kind === 'letter' ? text.rewrite : text.write}
      </button>
    </div>
    {state.kind === 'empty' && <p className="cc-letter-status" role="status">{text.empty}</p>}
    {state.kind === 'error' && <p className="cc-letter-status" role="alert">{text.error}</p>}
    {state.kind === 'letter' && <>
      <article className="cc-letter-paper">{state.content}</article>
      <div className="cc-letter-copy">
        <button type="button" onClick={() => void copyLetter(state.content)}><Copy size={14} aria-hidden="true" />{text.copy}</button>
        {copyNotice && <span role="status">{copyNotice}</span>}
      </div>
    </>}
  </section>;
}
