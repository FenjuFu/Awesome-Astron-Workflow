import { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { prepareCues } from './useYearbookSound';
import './MatchIntro.css';

type Props = {
  en: boolean;
  switchLanguage: () => void;
  ignite: () => void;
  chime: () => void;
  enter: () => void;
};

export default function MatchIntro({ en, switchLanguage, ignite, chime, enter }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [lit, setLit] = useState(false);
  const [ready, setReady] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const element = dialog.current!;
    const pending = timers.current;
    element.showModal();
    let disposed = false;
    const pictures = Array.from(element.querySelectorAll('img'));
    const timeout = new Promise<void>(resolve => {
      pending.push(window.setTimeout(resolve, 5000));
    });
    const sounds = Promise.race([prepareCues(), timeout]);
    void Promise.allSettled([sounds, ...pictures.map(image => image.decode())]).then(() => {
      if (!disposed) setReady(true);
    });
    return () => {
      disposed = true;
      pending.forEach(window.clearTimeout);
      element.close();
    };
  }, []);

  function light() {
    if (lit || !ready) return;
    ignite();
    setLit(true);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    timers.current.push(window.setTimeout(chime, reduced ? 340 : 1570));
    timers.current.push(window.setTimeout(enter, reduced ? 1050 : 3550));
  }

  return <dialog className={lit ? 'match-intro is-lit' : 'match-intro'} ref={dialog}
    aria-label={en ? '2026 iFLYTEK Open Source Yearbook' : '2026 讯飞开源年鉴'} onCancel={enter} lang={en ? "en" : "zh-CN"}>
    <button type="button" className="match-action" aria-disabled={!ready || lit} onClick={light} aria-label={en ? 'Light the match and enter with sound' : '点亮火柴，开启音乐并进入年鉴'}>
      <span className="match-scene" aria-hidden="true">
        <img className="match-night" src="/yearbook/night.webp" alt=""/>
        <span className="match-head">
          <span className="match-ring"/>
          <span className="match-glow"/>
          <span className="match-flame">
            <svg viewBox="0 0 120 200" fill="none">
              <defs>
                <linearGradient id="violet-fire" x1="0" y1="0" x2=".15" y2="1">
                  <stop stopColor="#6830ff"/><stop offset=".58" stopColor="#be63ff"/>
                  <stop offset="1" stopColor="#ffeafa"/>
                </linearGradient>
              </defs>
              <path fill="url(#violet-fire)" d="M59 200C-1 186 1 137 24 90Q22 116 37 123C22 62 87 55 60 0C124 53 65 88 86 112Q100 100 98 78C128 137 115 186 59 200Z"/>
              <path fill="#f9cbff" d="M59 200Q14 178 42 132Q40 148 52 153C43 128 75 115 64 81C101 133 97 181 59 200Z"/>
              <path fill="white" d="M59 200Q38 168 65 144Q82 179 59 200Z"/>
            </svg>
          </span>
          {Array.from({ length: 15 }, (_, i) => <span className="match-ray" key={i}
            style={{ transform: `rotate(${i * 24}deg)` }}><i style={{ animationDelay: `${.1 + i % 5 * .06}s` }}/></span>)}
          <img className="match-spirit" src="/yearbook/spirit.webp" alt=""/>
        </span>
      </span>
      <span className="match-title">{en ? '2026 · iFLYTEK Open Source Yearbook' : '2026 · 讯飞开源年鉴'}</span>
      <span className="match-cta"><Volume2 size={18}/>{ready ? (en ? 'Light the match' : '点击，点亮火柴') : (en ? 'Getting ready…' : '正在准备火柴…')}</span>
    </button>
    <button className="match-language" onClick={switchLanguage}>{en ? '中文' : 'EN'}</button>
    <button className="match-skip" onClick={enter}>{lit ? (en ? 'Skip intro' : '跳过动画') : (en ? 'Enter without sound' : '静音进入')}</button>
  </dialog>;
}
