import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navigation from '../../components/Navigation';
import { GrantLogin } from '../../components/ContributionGrantClaim';
import { contributionGrantCampaigns, grantAmount, paymentMethods, useGrantLanguage } from '../../data/contributionGrant';

const ADMIN_URL = '/DevStats/admin/contribution-grants';
type Claim = {
  githubId: number;
  githubLogin: string;
  amountCents: number;
  method: typeof paymentMethods[number];
  account: string;
  recipient: string;
  contact: string;
  submittedAt: string;
};
type Result = { state: 'login' | 'forbidden' | 'unavailable' } | { state: 'ready'; records: Claim[] };

const labels = {
  zh: {
    title: '贡献激励金管理', back: '返回 DevStats 管理后台', loading: '正在读取领取记录…',
    login: '请使用管理员的 GitHub 账号登录。', forbidden: '当前 GitHub 账号无权查看领取记录。',
    unavailable: '暂时无法读取领取记录。', reload: '刷新记录', empty: '暂无领取记录。',
    account: '收款账号信息', recipient: '收款人姓名', contact: '联系方式', time: '提交时间（北京时间）',
  },
  en: {
    title: 'Contribution grant administration', back: 'Back to DevStats administration', loading: 'Loading claims…',
    login: 'Sign in with the administrator’s GitHub account.', forbidden: 'This GitHub account cannot view claims.',
    unavailable: 'Claims are temporarily unavailable.', reload: 'Refresh claims', empty: 'No claims yet.',
    account: 'Payment account details', recipient: 'Account holder', contact: 'Contact', time: 'Submitted at (UTC+8)',
  },
};

export default function ContributionGrantManage() {
  const { locale, text } = useGrantLanguage();
  const label = labels[locale];
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [campaignId, setCampaignId] = useState(contributionGrantCampaigns[0].id);
  const campaign = contributionGrantCampaigns.find((item) => item.id === campaignId)!;

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/contribution-grants?' + new URLSearchParams({ admin: '1', campaign: campaignId }), { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) return { state: 'login' } as const;
        if (response.status === 403) return { state: 'forbidden' } as const;
        if (!response.ok) return { state: 'unavailable' } as const;
        const { records } = await response.json() as { records: Claim[] };
        return { state: 'ready', records } as const;
      })
      .then((value) => {
        if (!controller.signal.aborted) setResult(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ state: 'unavailable' });
      });
    return () => controller.abort();
  }, [attempt, campaignId]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <main className="mx-auto max-w-5xl space-y-5 px-4 pb-12 pt-24">
        <Link to="/DevStats/admin" className="text-sm font-semibold text-indigo-700 underline">{label.back}</Link>
        <h1 className="text-2xl font-bold text-gray-900">{label.title}</h1>
        {contributionGrantCampaigns.length === 1
          ? <h2 className="text-base font-semibold text-gray-900">{campaign[locale].title}</h2>
          : (
            <select aria-label={locale === 'zh' ? '选择激励项目' : 'Select a grant'} value={campaignId}
              className="w-full max-w-xl rounded-lg border border-gray-300 bg-white p-2"
              onChange={(event) => { setResult(null); setCampaignId(event.target.value); }}>
              {contributionGrantCampaigns.map((item) => <option key={item.id} value={item.id}>{item[locale].title}</option>)}
            </select>
          )}
        {!result && <p role="status">{label.loading}</p>}
        {result?.state === 'login' && (
          <div className="space-y-3">
            <p>{label.login}</p>
            <GrantLogin returnTo={ADMIN_URL} />
          </div>
        )}
        {result?.state === 'forbidden' && <p role="alert" className="text-red-700">{label.forbidden}</p>}
        {result?.state === 'unavailable' && <p role="alert" className="text-red-700">{label.unavailable}</p>}
        {(result?.state === 'ready' || result?.state === 'unavailable') && (
          <button type="button" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900"
            onClick={() => { setResult(null); setAttempt((value) => value + 1); }}>{label.reload}</button>
        )}
        {result?.state === 'ready' && result.records.length === 0 && <p>{label.empty}</p>}
        {result?.state === 'ready' && result.records.map((record) => (
          <article key={record.githubId} className="space-y-2 rounded-xl border border-gray-200 bg-white px-4 py-4 text-sm">
            <h2 className="text-base font-semibold text-gray-900">@{record.githubLogin} · {grantAmount(record.amountCents, locale)}</h2>
            <p className="font-medium text-gray-800">{text.methods[record.method]}</p>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-gray-600">{label.account}</dt>
                <dd className="whitespace-pre-wrap break-words">{record.account}</dd>
              </div>
              {record.recipient && <div><dt className="text-gray-600">{label.recipient}</dt><dd className="break-words">{record.recipient}</dd></div>}
              {record.contact && <div><dt className="text-gray-600">{label.contact}</dt><dd className="break-words">{record.contact}</dd></div>}
              <div><dt className="text-gray-600">{label.time}</dt><dd>{new Date(record.submittedAt).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en', { timeZone: 'Asia/Shanghai' })}</dd></div>
            </dl>
          </article>
        ))}
      </main>
    </div>
  );
}
