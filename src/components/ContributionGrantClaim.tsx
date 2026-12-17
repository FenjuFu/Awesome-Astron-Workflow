import React, { useEffect, useState } from 'react';
import { Github, HandCoins } from 'lucide-react';
import { grantAmount, paymentMethods, useGrantLanguage, type ContributionGrantCampaign, type Method } from '../data/contributionGrant';

export const GRANT_TAB_URL = '/DevStats?tab=claim';
export const grantCampaignUrl = (id: string) => `${GRANT_TAB_URL}&campaign=${encodeURIComponent(id)}`;
const SUPPORT_HELPER = 'https://opensource.iflytek.com/_astro/her-hack-astron-wecom-assistant.CRhGyQK9_mFoYM.webp';
const SUPPORT_EMAIL = 'ifly_opensource@iflytek.com';

type ClaimStatus =
  | { status: 'login' | 'unavailable' }
  | { status: 'ineligible'; login: string }
  | { status: 'eligible'; login: string; amountCents: number; canReusePayment?: boolean }
  | { status: 'submitted'; login: string; amountCents: number };

const inputClass = 'mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600';
const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60';

export function GrantLogin({ returnTo }: { returnTo: string }) {
  const { text } = useGrantLanguage();
  return (
    <a className={buttonClass} href={`/api/github/login?from=${encodeURIComponent(returnTo)}`}>
      <Github className="h-4 w-4" aria-hidden="true" /> {text.login}
    </a>
  );
}

export default function ContributionGrantClaim({ campaign, onLogout }: {
  campaign: ContributionGrantCampaign;
  onLogout: () => void;
}) {
  const { locale, text } = useGrantLanguage();
  const details = campaign[locale];
  const endpoint = '/api/contribution-grants?campaign=' + encodeURIComponent(campaign.id);
  const headingId = campaign.id + '-title';
  const [status, setStatus] = useState<ClaimStatus | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [needsAccountSwitch, setNeedsAccountSwitch] = useState(false);
  const [method, setMethod] = useState<Method | ''>('');
  const [account, setAccount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [contact, setContact] = useState('');
  const [paymentChoice, setPaymentChoice] = useState<'reuse' | 'new' | ''>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'invalid' | 'failed' | 'switchError' | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        if (response.status === 401) return { status: 'login' } as const;
        if (!response.ok) return { status: 'unavailable' } as const;
        return await response.json() as ClaimStatus;
      })
      .then((result) => {
        if (!controller.signal.aborted) setStatus(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus({ status: 'unavailable' });
      });
    return () => controller.abort();
  }, [attempt, endpoint]);

  function clearFields() {
    setMethod('');
    setAccount('');
    setRecipient('');
    setContact('');
    setPaymentChoice('');
  }

  async function switchAccount() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/github/logout', { method: 'POST' });
      if (!response.ok) throw new Error('sign-out');
      clearFields();
      setNeedsAccountSwitch(true);
      setStatus({ status: 'login' });
      onLogout();
    } catch {
      setError('switchError');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || status?.status !== 'eligible') return;
    if (status.canReusePayment && !paymentChoice) return;

    setBusy(true);
    setError(null);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(status.canReusePayment && paymentChoice === 'reuse'
          ? { reusePrevious: true }
          : { method, account, recipient, contact }),
      });
      if (response.status === 401) {
        clearFields();
        setStatus({ status: 'login' });
        onLogout();
      } else if (response.ok) {
        clearFields();
        setStatus(await response.json());
      } else {
        setError(response.status === 400 ? 'invalid' : 'failed');
      }
    } catch {
      setError('failed');
    } finally {
      setBusy(false);
    }
  }

  const signedIn = status && 'login' in status ? status : null;
  const showsAmount = status && 'amountCents' in status;
  const canReuse = status?.status === 'eligible' && status.canReusePayment;
  const usePrevious = canReuse && paymentChoice === 'reuse';
  const showPaymentFields = !canReuse || paymentChoice === 'new';

  return (
    <section aria-labelledby={headingId} className="max-w-3xl space-y-5 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
      <div>
        <h2 id={headingId} className="flex items-center gap-2 text-xl font-bold text-gray-900">
          <HandCoins className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />{details.title}
        </h2>
        <p className="mt-2 text-sm text-gray-800">{details.funding}</p>
        <p className="mt-2 text-sm text-gray-600">{details.cutoff}</p>
      </div>
      <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-950">
        <p className="font-semibold">{text.recommendation}</p>
        <p className="mt-1">{paymentMethods.map((key) => text.methods[key]).join(' ＞ ')}</p>
        <p className="mt-2">{text.fees}</p>
      </div>
      <p className="text-sm text-gray-700">{text.multiple}</p>

      {!status && <p role="status" className="text-sm text-gray-600">{text.loading}</p>}
      {status?.status === 'login' && (
        <div className="space-y-2">
          <GrantLogin returnTo={grantCampaignUrl(campaign.id)} />
          {needsAccountSwitch && <p className="text-sm text-gray-600">{text.switchInstructions}</p>}
        </div>
      )}
      {status?.status === 'unavailable' && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-red-700">{text.unavailable}</p>
          <button type="button" className="text-sm font-semibold text-indigo-700 underline" onClick={() => {
            setStatus(null);
            setAttempt((value) => value + 1);
          }}>{text.retry}</button>
        </div>
      )}

      {signedIn && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-700">
          <span>{text.signedIn} <strong>@{signedIn.login}</strong></span>
          <button type="button" disabled={busy} onClick={switchAccount} className="text-indigo-700 underline disabled:opacity-60">
            {text.switch}
          </button>
        </div>
      )}
      {showsAmount && <p className="text-sm text-gray-700">{text.amount} <strong>{grantAmount(status.amountCents, locale)}</strong></p>}
      {status?.status === 'ineligible' && <p role="status" className="text-sm text-gray-700">{text.ineligible}</p>}
      {status?.status === 'submitted' && <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900">{text.submitted}</p>}

      {status?.status === 'eligible' && (
        <form onSubmit={submit} autoComplete="off" className="space-y-4">
          {canReuse && (
            <fieldset className="space-y-2 rounded-lg border border-indigo-100 p-3" disabled={busy}>
              <legend className="px-1 text-sm font-semibold text-gray-900">{text.paymentChoice}</legend>
              <label className="flex items-center gap-2 text-sm text-gray-900">
                <input required type="radio" name={campaign.id + '-payment-choice'} checked={paymentChoice === 'reuse'}
                  onChange={() => setPaymentChoice('reuse')} /> {text.reusePayment}
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-900">
                <input type="radio" name={campaign.id + '-payment-choice'} checked={paymentChoice === 'new'}
                  onChange={() => setPaymentChoice('new')} /> {text.newPayment}
              </label>
              <p className="text-sm text-gray-600">{text.reuseHint}</p>
            </fieldset>
          )}
          {showPaymentFields && <>
          <label className="block text-sm font-medium text-gray-900">
            {text.method}
            <select required value={method} className={inputClass} disabled={busy} onChange={(event) => {
              setMethod(event.target.value as Method | '');
              setAccount('');
              setRecipient('');
            }}>
              <option value="">{text.select}</option>
              {paymentMethods.map((key) => <option value={key} key={key}>{text.methods[key]}</option>)}
            </select>
          </label>
          {method && (
            <>
              <label className="block text-sm font-medium text-gray-900">
                {text.recipient}{method === 'paypal' ? text.optional : text.required}
                <input className={inputClass} required={method !== 'paypal'} maxLength={120} disabled={busy}
                  value={recipient} onChange={(event) => setRecipient(event.target.value)} />
              </label>
              <label className="block text-sm font-medium text-gray-900">
                {method === 'paypal' ? text.paypalEmail : method === 'alipay' ? text.alipayAccount : text.bankAccount}
                {method === 'paypal' ? (
                  <input type="email" className={inputClass} required maxLength={254} disabled={busy}
                    aria-describedby={campaign.id + '-account-hint'}
                    value={account} onChange={(event) => setAccount(event.target.value)} />
                ) : (
                  <textarea className={inputClass} required maxLength={600} rows={3} disabled={busy}
                    aria-describedby={campaign.id + '-account-hint'}
                    value={account} onChange={(event) => setAccount(event.target.value)} />
                )}
                <span id={campaign.id + '-account-hint'} className="font-normal text-gray-600">{text.accountHint[method]}</span>
              </label>
            </>
          )}
          <label className="block text-sm font-medium text-gray-900">
            {text.contact}
            <input className={inputClass} maxLength={200} disabled={busy} aria-describedby={campaign.id + '-contact-hint'}
              value={contact} onChange={(event) => setContact(event.target.value)} />
            <span id={campaign.id + '-contact-hint'} className="font-normal text-gray-600">{text.contactHint}</span>
          </label>
          </>}
          <button type="submit" className={buttonClass} disabled={busy || (!usePrevious && (!showPaymentFields || !method))}>
            {busy ? text.saving : text.submit}
          </button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{text[error]}</p>}
      <div className="space-y-2 border-t border-gray-100 pt-4 text-sm text-gray-600">
        <p>{text.privacy}</p>
        <p>{text.help}</p>
        <div className="flex flex-wrap gap-4">
          <a href={SUPPORT_HELPER} target="_blank" rel="noopener noreferrer" className="font-medium text-indigo-700 underline">{text.helper}</a>
          <a href={`mailto:${SUPPORT_EMAIL}?subject=Astron%20Agent%20Contribution%20Grant`} className="font-medium text-indigo-700 underline">{text.email} · {SUPPORT_EMAIL}</a>
        </div>
      </div>
    </section>
  );
}
