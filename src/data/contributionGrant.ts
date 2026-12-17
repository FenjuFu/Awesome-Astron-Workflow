import { useLanguage } from '../contexts/LanguageContext';

export const paymentMethods = ['alipay', 'cn_bank', 'paypal', 'international_bank'] as const;
export type Method = typeof paymentMethods[number];

export const contributionGrantCampaigns = [{
  id: 'astron-agent-2026-12-17',
  en: {
    title: 'Astron Agent · Two Competition Awards',
    funding: 'The maintainers received CNY 12,000 after tax from the Shanghai Open Source Software Application Innovation Competition and the OpenAtom competition to distribute as contribution grants.',
    cutoff: 'Contribution data cutoff: December 17, 2026, 09:44:55 (UTC+8).',
  },
  zh: {
    title: 'Astron Agent · 两项开源赛事贡献激励金',
    funding: '维护团队收到上海开源软件应用创新大赛及开放原子大赛两笔税后奖金，共 12,000 元，用于本期贡献激励。',
    cutoff: '贡献统计截至北京时间 2026 年 12 月 17 日 09:44:55（UTC+8）。',
  },
}, {
  id: 'astron-agent-2026-12-15',
  en: {
    title: 'Astron Agent · Youth Open Source Fund Seed Program',
    funding: 'Astron Agent was selected in the second round. Its maintainers received CNY 9,600 after tax to distribute as contribution grants.',
    cutoff: 'Contribution data cutoff: December 15, 2026, 02:04:32 (UTC+8).',
  },
  zh: {
    title: 'Astron Agent · 青年开源专项基金种子计划',
    funding: 'Astron Agent 入选青年开源专项基金种子计划第二批项目。维护团队税后收到 9,600 元开源基金，用于发放本次贡献激励金。',
    cutoff: '贡献统计截至北京时间 2026 年 12 月 15 日 02:04:32（UTC+8）。',
  },
}];

export type ContributionGrantCampaign = typeof contributionGrantCampaigns[number];

const copy = {
  zh: {
    tab: '贡献激励金领取',
    recommendation: '推荐收款顺序',
    fees: '本次分配金额包含手续费。为减少手续费对实收金额的影响，强烈建议优先选择排序靠前的收款方式。',
    multiple: '如果你使用多个 GitHub 账号参与贡献，请切换到每一个有贡献的账号，分别提交领取申请，避免漏领或误领。',
    privacy: '收款信息和联系方式仅用于本次激励金发放，仅活动管理员可在管理后台查看。',
    methods: {
      alipay: '支付宝账号', cn_bank: '中国境内银行账号', paypal: 'PayPal',
      international_bank: '中国境外银行账号',
    },
    accountHint: {
      alipay: '填写支付宝账号绑定的手机号或邮箱。',
      cn_bank: '填写开户银行和银行账号。若转账需要，也请填写开户支行。',
      paypal: '填写已在 PayPal 确认的收款邮箱。',
      international_bank: '填写银行所在国家或地区、银行名称、账号或 IBAN，以及适用的 SWIFT/BIC 或路由号。',
    },
    loading: '正在核对 GitHub 账号…', login: '使用 GitHub 登录', retry: '重试',
    unavailable: '暂时无法读取领取信息，请稍后重试。',
    ineligible: '当前 GitHub 账号未在本次分配名单中。请核对账号，或联系小助手。',
    submitted: '已收到此 GitHub 账号的领取申请。如需更正，请联系小助手或发送邮件。',
    signedIn: '当前 GitHub 账号', amount: '本次分配金额（含手续费）',
    switch: '退出并切换账号', switchError: '退出失败，请重试。',
    switchInstructions: '请先在 GitHub 切换账号，再返回这里登录。',
    method: '收款方式（必填）', select: '请选择收款方式',
    paymentChoice: '是否沿用上期收款信息？', reusePayment: '沿用上期收款信息', newPayment: '填写新的收款信息',
    reuseHint: '沿用仅适用于本次申请。旧信息由服务器读取。',
    bankAccount: '银行账号信息（必填）', alipayAccount: '支付宝账号（必填）', paypalEmail: 'PayPal 收款邮箱（必填）', recipient: '收款人姓名', required: '（必填）', optional: '（选填）',
    contact: '联系方式（选填）', contactHint: '邮箱、手机号或微信，便于核对收款信息。',
    help: '如需详细沟通，可添加小助手或通过邮件联系。',
    helper: '添加小助手', email: '发送邮件',
    submit: '提交领取申请', saving: '正在提交…', invalid: '请检查必填的收款信息。',
    failed: '申请暂未确认，请重试或重新打开页面查看提交状态。',
  },
  en: {
    tab: 'Claim Contribution Grant',
    recommendation: 'Recommended payment order',
    fees: 'Your grant amount includes transfer fees. We strongly recommend choosing a higher-ranked payment method to reduce the fees deducted from your payout.',
    multiple: 'If you contributed through multiple GitHub accounts, switch to each account you contributed with and submit its own claim. This helps prevent missed or misdirected claims.',
    privacy: 'Payment details and contact information are used for this grant. Only the grant administrator can view them in the admin dashboard.',
    methods: {
      alipay: 'Alipay account', cn_bank: 'Mainland China bank account', paypal: 'PayPal',
      international_bank: 'Bank account outside mainland China',
    },
    accountHint: {
      alipay: 'Enter the mobile number or email address linked to your Alipay account.',
      cn_bank: 'Enter your bank and bank card number. Include your branch if the transfer requires it.',
      paypal: 'Enter the confirmed email address on your PayPal account.',
      international_bank: 'Enter the bank country or region, bank name, account number or IBAN, and any applicable SWIFT/BIC or routing code.',
    },
    loading: 'Checking your GitHub account…', login: 'Sign in with GitHub', retry: 'Try again',
    unavailable: 'Claim information is temporarily unavailable. Try again shortly.',
    ineligible: 'This GitHub account is missing from this grant allocation. Check the account or contact the grant assistant.',
    submitted: 'We received the claim for this GitHub account. Contact the grant assistant or email us if you need to correct it.',
    signedIn: 'Signed in as', amount: 'Grant amount (including transfer fees)',
    switch: 'Sign out to switch accounts', switchError: 'Sign-out failed. Please try again.',
    switchInstructions: 'Switch accounts on GitHub, then return here to sign in.',
    method: 'Payment method (required)', select: 'Choose a payment method',
    paymentChoice: 'Use the payment details from your previous claim?', reusePayment: 'Reuse previous payment details', newPayment: 'Enter new payment details',
    reuseHint: 'Reuse applies to this claim. Your previous details are retrieved on the server.',
    bankAccount: 'Bank account details (required)', alipayAccount: 'Alipay account (required)', paypalEmail: 'PayPal email address (required)', recipient: 'Account holder name', required: ' (required)', optional: ' (optional)',
    contact: 'Contact information (optional)', contactHint: 'Email address, phone number, or WeChat ID for payment follow-up.',
    help: 'For help with your claim, add the grant assistant or email us.',
    helper: 'Add the grant assistant', email: 'Email us',
    submit: 'Submit claim', saving: 'Submitting…', invalid: 'Check the required payment details.',
    failed: 'We could not confirm your submission. Try again or reopen the page to check the claim status.',
  },
};

export function useGrantLanguage() {
  const { language } = useLanguage();
  const locale: 'zh' | 'en' = language === 'zh-CN' ? 'zh' : 'en';
  return { locale, text: copy[locale] };
}

export function grantAmount(amountCents: number, locale: 'en' | 'zh') {
  const formatted = new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(amountCents / 100);
  return locale === 'zh' ? `¥${formatted}` : `CNY ${formatted}`;
}
