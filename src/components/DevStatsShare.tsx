import { ArrowUpRight } from 'lucide-react';
import { DEVSTATS_DISPLAY_URL, DEVSTATS_QR, DEVSTATS_URL, devstatsShareLabel } from '../utils/devstatsShare';

export default function DevStatsShare({ locale }: { locale: string }) {
  return <a className="cc-share-cta" href={DEVSTATS_URL}>
    <span>
      <strong>{devstatsShareLabel(locale)} <ArrowUpRight size={15} aria-hidden="true" /></strong>
      <small>{DEVSTATS_DISPLAY_URL}</small>
    </span>
    <img src={DEVSTATS_QR} alt="" width={82} height={82} />
  </a>;
}
