import { ArrowUpRight, Flame } from 'lucide-react';
import { countLabel, repositoryCommitCounts, modelDownloads, sparkHasGaps, sparkText, type RepositoryCommit, type SparkEcosystemData, type SparkProject } from '../utils/sparkEcosystem';

type Props = { data: SparkEcosystemData; locale: string };

export function SparkEcosystemSignals({ data, locale, showIdentity = true }: Props & { showIdentity?: boolean }) {
  const text = sparkText(locale);
  const signals = [
    { label: text.like, value: data.likes, color: 'like' },
    { label: text.discussion, value: data.discussion, color: 'discussion' },
    { label: text.projects, value: data.projects, color: 'projects' },
  ];
  return (
    <section className="cc-spark" aria-label={text.title}>
      {showIdentity && <div className="cc-spark-head">
        <h4><Flame size={14} aria-hidden="true" />{text.title}</h4>
        <a href={'https://huggingface.co/' + encodeURIComponent(data.login)} target="_blank" rel="noreferrer">@{data.login}</a>
      </div>}
      <dl className="cc-spark-signals">
        {signals.map(({ label, value, color }) => (
          <div key={color} data-signal={color}><dt>{label}</dt><dd>{countLabel(value, locale)}</dd></div>
        ))}
      </dl>
      <p className="cc-method">{text.coverage(data.scopeCount)} · {text.method}</p>
      <section className="cc-hf-repo-summary">
        <h4>{text.repositoryActivity}</h4>
        <dl className="cc-metrics">
          {repositoryCommitCounts(data, locale).map((signal) => <div key={signal.label}>
            <dt>{signal.label}</dt><dd>{countLabel(signal, locale)}</dd>
          </div>)}
        </dl>
        <p className="cc-method">{text.repositoryCoverage(data.repositoryActivity.covered, data.repositoryActivity.scope)}</p>
      </section>
      {sparkHasGaps(data) && <p className="cc-method">{text.partial}</p>}
    </section>
  );
}

function ProjectRows({ items, locale }: { items: SparkProject[]; locale: string }) {
  const text = sparkText(locale);
  return (
    <ul className="cc-spark-rows">
      {items.map((project) => (
        <li key={project.url}>
          <div className="cc-spark-project-title">
            <a href={project.url} title={project.id} target="_blank" rel="noreferrer">{project.id} <ArrowUpRight size={10} /></a>
            <span>{project.format?.toUpperCase() || (project.type === 'space' ? 'Space' : project.type === 'dataset' ? 'Dataset' : 'Model')}</span>
          </div>
          <span className="cc-spark-source">{project.date} · {text.base} {project.base}</span>
          {project.type === 'model' && <strong className="cc-spark-downloads">{modelDownloads(project, locale)}</strong>}
        </li>
      ))}
    </ul>
  );
}

function RepositoryCommitRows({ items, locale }: { items: RepositoryCommit[]; locale: string }) {
  const text = sparkText(locale);
  return <ul className="cc-spark-rows">
    {items.map((item) => <li key={item.url}>
      <div className="cc-spark-project-title">
        <a href={item.url} target="_blank" rel="noreferrer">{item.title || item.repo} <ArrowUpRight size={11} /></a>
        <span>{text[item.kind]}</span>
      </div>
      <span className="cc-spark-source">{item.date} · {item.repo}</span>
    </li>)}
  </ul>;
}

export function SparkEcosystemProjects({ data, locale, openDiscussions = false }: Props & { openDiscussions?: boolean }) {
  const text = sparkText(locale);
  const { items } = data.projects;
  return (
    <section className="cc-section cc-spark-projects">
      <h4>{text.projectsTitle}</h4>
      {items.length > 0 ? <ProjectRows items={items.slice(0, 3)} locale={locale} /> : (
        <p className="cc-empty">{data.projects.complete ? text.noProjects : text.partial}</p>
      )}
      {items.length > 3 && <details>
        <summary>{text.matching} ({items.length})</summary>
        <ProjectRows items={items.slice(3)} locale={locale} />
      </details>}
      {items.some((project) => project.type === 'model') && <p className="cc-method">{text.downloadsDate(data.observedAt.slice(0, 10))}</p>}
      {data.discussion.highlights.length > 0 && <details open={openDiscussions || undefined}>
        <summary>{text.threads}</summary>
        <ul className="cc-spark-rows">
          {data.discussion.highlights.map((thread) => <li key={thread.url}>
            <a href={thread.url} target="_blank" rel="noreferrer">{thread.date} · {thread.title || text.discussion}</a>
          </li>)}
        </ul>
      </details>}
      {data.repositoryActivity.items.length > 0 && <section className="cc-hf-repo-history">
        <h4>{text.repositoryCommits}</h4>
        <RepositoryCommitRows items={data.repositoryActivity.items.slice(0, 3)} locale={locale} />
        {data.repositoryActivity.items.length > 3 && <details>
          <summary>{text.moreRepositoryCommits} ({data.repositoryActivity.items.length})</summary>
          <RepositoryCommitRows items={data.repositoryActivity.items.slice(3)} locale={locale} />
        </details>}
      </section>}
    </section>
  );
}
