import { useEffect, useRef, useState } from 'react';

function play(context: AudioContext, buffer: AudioBuffer, volume: number, loop = false) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = loop;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(context.destination);
  source.start();
}

async function decode(context: BaseAudioContext, name: string) {
  const response = await fetch('/yearbook/' + name + '.mp3');
  if (!response.ok) throw new Error('Audio unavailable');
  return context.decodeAudioData(await response.arrayBuffer());
}

let cues: Promise<PromiseSettledResult<AudioBuffer>[]> | undefined;

export async function prepareCues() {
  if (!cues) {
    const decoder = new OfflineAudioContext(1, 1, 44100);
    cues = Promise.allSettled(['strike', 'tap', 'page'].map(name => decode(decoder, name)));
  }
  return cues;
}

export function useYearbookSound(chapter: number) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const effects = useRef<{ page?: AudioBuffer; tap?: AudioBuffer } | null>(null);

  function stop() {
    const context = audio.current;
    audio.current = null;
    effects.current = null;
    if (context) void context.close();
  }

  async function start(ignite: boolean) {
    setFailed(false);
    const started = performance.now();
    let context: AudioContext;
    try {
      context = new AudioContext();
    } catch {
      setFailed(true);
      return;
    }
    audio.current = context;
    function reflectPlayback() {
      if (audio.current === context) setPlaying(context.state === 'running');
    }
    context.onstatechange = reflectPlayback;
    try {
      const ready = context.resume();
      const music = decode(context, 'music');
      void prepareCues().then(([strike, tap, page]) => {
        if (audio.current !== context) return;
        if (ignite && strike.status === 'fulfilled') {
          play(context, strike.value, .72);
        }
        effects.current = {
          tap: tap.status === 'fulfilled' ? tap.value : undefined,
          page: page.status === 'fulfilled' ? page.value : undefined,
        };
      }).catch(() => undefined);
      const [track] = await Promise.all([music, ready]);
      if (context !== audio.current) return;
      play(context, track, .21, true);
      reflectPlayback();
    } catch {
      if (context !== audio.current) return;
      stop();
      setPlaying(false);
      setFailed(true);
    }
  }

  function toggle() {
    if (!audio.current) void start(false);
    else if (audio.current.state === 'suspended') void audio.current.resume();
    else {
      stop();
      setPlaying(false);
    }
  }

  useEffect(() => {
    function visibility() {
      const context = audio.current;
      if (!context) return;
      if (document.hidden) void context.suspend();
      else void context.resume();
    }
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      stop();
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (effects.current?.page && audio.current?.state === 'running') play(audio.current, effects.current.page, .57);
    }, 130);
    return () => window.clearTimeout(timer);
  }, [chapter]);

  function tap() {
    if (effects.current?.tap && audio.current?.state === 'running') play(audio.current, effects.current.tap, .48);
  }
  return { playing, failed, toggle, tap, ignite: () => start(true) };
}
