import { useEffect, useState } from 'react';
import { ArrowUpRight, BadgeCheck, Link2 } from 'lucide-react';
import {
  sparkProjectEndpoint, sparkProjectError, sparkProjectLabels, sparkProjectSignIn,
  type SparkProjectAnalysis, type SparkWikiCase, type VerifiedSparkProject,
} from '../utils/sparkProjects';

const empty = { repository: '', sourceUrl: '', sourcePull: '' };
const normalized = (login: string) => login.toLowerCase();
type Draft = typeof empty;

function savedDraft(login: string): Draft {
  try {
    const stored = JSON.parse(sessionStorage.getItem('spark-project:' + normalized(login)) ?? 'null');
    return stored && typeof stored.repository === 'string' ? { ...empty, ...stored } : empty;
  } catch { return empty; }
}

export function VerifiedSparkProjectList({ projects, zh, partial, loading }: {
  projects: VerifiedSparkProject[]; zh: boolean; partial: boolean; loading: boolean;
}) {
  const text = sparkProjectLabels(zh);
  if (loading) return <p className="cc-method" role="status">{text.lookingUp}</p>;
  if (!projects.length && !partial) return null;
  const contributionRows = (records: NonNullable<VerifiedSparkProject['contributions']>) => (
    <ul className="cc-project-prs">
      {records.map((record) => <li key={record.url}>
        <span>{record.date}</span>
        <a href={record.url} target="_blank" rel="noreferrer">#{record.number} {record.title} <ArrowUpRight size={10} /></a>
      </li>)}
    </ul>
  );
  const rows = (items: VerifiedSparkProject[]) => (
    <ul className="cc-spark-rows">
      {items.map((item) => <li key={item.repository}>
        <div className="cc-spark-project-title">
          <a href={item.url} target="_blank" rel="noreferrer">{item.repository}<ArrowUpRight size={11} /></a>
          <span>{item.mode === 'device_rules' ? text.deviceRules : item.mode === 'runtime' ? text.runtime :
            item.mode === 'compatibility' ? text.compatibility : item.model}</span>
        </div>
        {item.context && <p className="cc-spark-source">{item.context[zh ? 'zh' : 'en']}</p>}
        {item.models && item.models.length > 0 && <p className="cc-spark-source">{item.models.join(' · ')}</p>}
        <div className="cc-spark-source">
          {text.on(item.verifiedOn)} · <a href={item.evidence} target="_blank" rel="noreferrer">{text.proof} ↗</a>
          {item.supportingEvidence && <> · <a href={item.supportingEvidence} target="_blank" rel="noreferrer">{item.mode === 'device_rules' ? text.consumer : zh ? '补充证据' : 'Related evidence'} ↗</a></>}
        </div>
        {item.contributions && item.contributions.length > 0 && <>
          <strong className="cc-project-pr-count">{text.records(item.contributions.length)}</strong>
          {contributionRows(item.contributions.slice(0, 3))}
          {item.contributions.length > 3 && <details>
            <summary>{text.moreRecords(item.contributions.length)}</summary>
            {contributionRows(item.contributions.slice(3))}
          </details>}
        </>}
      </li>)}
    </ul>
  );
  return <section className="cc-section cc-spark-projects cc-verified-projects">
    <h4><BadgeCheck size={15} aria-hidden="true" />{text.title}</h4>
    {rows(projects.slice(0, 4))}
    {projects.length > 4 && <details><summary>{text.found(projects.length)}</summary>{rows(projects.slice(4))}</details>}
    {partial && <p className="cc-method">{text.partial}</p>}
  </section>;
}

export function SparkWikiCaseList({ cases, zh }: { cases: SparkWikiCase[]; zh: boolean }) {
  if (!cases.length) return null;
  const text = sparkProjectLabels(zh);
  const lang = zh ? 'zh' : 'en';
  const rows = (items: SparkWikiCase[]) => <ul className="cc-spark-rows">
    {items.map((item) => <li key={item.id}>
      <div className="cc-spark-project-title">
        <a href={item.evidence} target="_blank" rel="noreferrer">{item.title[lang]} <ArrowUpRight size={11} /></a>
        <span>{item.historical ? text.wikiHistory : item.category[lang]}</span>
      </div>
      {item.models.length > 0 && <span className="cc-spark-source">{item.models.join(' · ')}</span>}
      <div className="cc-spark-source">
        <a href={item.source[lang]} target="_blank" rel="noreferrer">{text.wikiListing} {item.listedOn} ↗</a>
        {' · '}<a href={item.evidence} target="_blank" rel="noreferrer">{text.wikiEvidence} ↗</a>
      </div>
    </li>)}
  </ul>;
  return <section className="cc-section cc-spark-projects cc-wiki-cases">
    <h4>{text.wikiCases}</h4>
    {rows(cases.slice(0, 4))}
    {cases.length > 4 && <details><summary>{text.wikiCases} ({cases.length})</summary>{rows(cases.slice(4))}</details>}
  </section>;
}

type AnalysisState = { key: string; data: SparkProjectAnalysis } | { key: string; error: string };
const repoLink = /^https:\/\/(?:www\.)?github\.com\/[a-z\d-]+\/[a-z\d._-]+\/?(?:[?#].*)?$/i;

export function SparkProjectSubmission({ login, zh, initiallyOpen, onVerified }: {
  login: string; zh: boolean; initiallyOpen: boolean; onVerified: (verifiedLogin: string) => void;
}) {
  const text = sparkProjectLabels(zh);
  const [opened, setOpened] = useState(initiallyOpen);
  const [draft, setDraft] = useState(() => savedDraft(login));
  const [analysis, setAnalysis] = useState<AnalysisState | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const repository = draft.repository.trim();
  const source = draft.sourceUrl.trim();
  const query = new URLSearchParams({ analyze: '1', repository, ...(source ? { source } : {}) }).toString();
  const key = query + '&retry=' + retry;
  const validLink = repoLink.test(repository);
  const current = analysis?.key === key ? analysis : null;
  const result = current && 'data' in current ? current.data : null;
  const analysisError = current && 'error' in current ? current.error : null;

  useEffect(() => {
    if (!opened || !validLink) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort('timeout'), 48_000);
    const debounce = window.setTimeout(() => {
      fetch(sparkProjectEndpoint + '?' + query, { signal: controller.signal }).then(async (response) => {
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (response.ok) setAnalysis({ key, data });
        else setAnalysis({ key, error: data.error });
      }).catch(() => {
        if (controller.signal.reason !== 'closed') setAnalysis({ key, error: 'github_unavailable' });
      }).finally(() => window.clearTimeout(timeout));
    }, 700);
    return () => {
      window.clearTimeout(debounce);
      window.clearTimeout(timeout);
      controller.abort('closed');
    };
  }, [key, opened, query, validLink]);

  const signInPath = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('addSpark', '1');
    return sparkProjectSignIn(url.pathname + url.search);
  };

  async function submit() {
    if (result?.status !== 'verified') return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(sparkProjectEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, ...draft }),
      });
      const data = await response.json();
      if (response.status === 401) setSignedOut(true);
      if (!response.ok) {
        setMessage(sparkProjectError(data.error, zh));
        return;
      }
      if (data.status !== 'verified') {
        setAnalysis({ key, data });
        return;
      }
      setDraft(empty);
      try { sessionStorage.removeItem('spark-project:' + normalized(login)); } catch { /* draft storage is optional */ }
      setMessage(text.received);
      onVerified(data.login || login);
    } catch {
      setMessage(sparkProjectError('', zh));
    } finally {
      setBusy(false);
    }
  }

  return <details open={opened} className="cc-project-submission" onToggle={(event) => setOpened(event.currentTarget.open)}>
    <summary><Link2 size={15} aria-hidden="true" />{text.add}</summary>
    <p>{text.description}</p>
    <div className="cc-project-rules">
      <h3>{text.rulesTitle}</h3>
      <ul>{text.rules.map((rule) => <li key={rule}>{rule}</li>)}</ul>
      <a className="cc-project-rule-example" href="https://github.com/a-ghorbani/pocketpal-device-rules" target="_blank" rel="noreferrer">
        {text.example} <ArrowUpRight size={11} />
      </a>
    </div>
    <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <label>{text.repo}<input type="url" required placeholder="https://github.com/owner/project"
        value={draft.repository} onChange={(event) => setDraft((value) => ({ ...value, repository: event.target.value }))} maxLength={350} /></label>
      <label>{text.source}<input type="url" placeholder="https://github.com/owner/project/blob/main/app.ts"
        value={draft.sourceUrl} onChange={(event) => setDraft((value) => ({ ...value, sourceUrl: event.target.value }))} maxLength={1000} /></label>
      <label>{text.pull}<input type="url" placeholder="https://github.com/owner/project/pull/123"
        value={draft.sourcePull} onChange={(event) => setDraft((value) => ({ ...value, sourcePull: event.target.value }))} maxLength={350} /></label>
      {result?.status === 'verified' && (signedOut ? <a className="cc-project-action" href={signInPath()} onClick={() => {
        try { sessionStorage.setItem('spark-project:' + normalized(login), JSON.stringify(draft)); } catch { /* no draft storage */ }
      }}>{text.signIn}</a> : <button className="cc-project-action" type="submit" disabled={busy}>
        {busy ? text.sending : text.submit}
      </button>)}
    </form>
    {opened && validLink && !current && <p className="cc-project-result" role="status">{text.analyzing}</p>}
    {result?.status === 'verified' && <p className="cc-project-result is-verified" role="status">
      <BadgeCheck size={14} aria-hidden="true" />{text.verified} · {result.models?.join(' / ') ?? result.model}
      {result.evidence && <a href={result.evidence} target="_blank" rel="noreferrer">{text.proof} ↗</a>}
    </p>}
    {result?.status === 'needs_evidence' && <p className="cc-project-result" role="status">
      <strong>{text.needs_evidence}</strong> {result.reason === 'fork_inherited' ? text.fork : text.incomplete(result.checkedFiles ?? 0)}
    </p>}
    {analysisError && <p className="cc-project-result" role="alert">
      {sparkProjectError(analysisError, zh)}
      <button type="button" onClick={() => setRetry((value) => value + 1)}>{text.retry}</button>
    </p>}
    {message && <p className="cc-notice" role="status">{message}</p>}
  </details>;
}
