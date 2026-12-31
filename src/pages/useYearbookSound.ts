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

export function useYearbookSound(chapter: number) {
  const [enabled, setEnabled] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [failed, setFailed] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const effects = useRef<{ page: AudioBuffer; tap: AudioBuffer } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let context: AudioContext;
    try {
      context = new AudioContext();
    } catch {
      setEnabled(false);
      setFailed(true);
      return;
    }
    audio.current = context;
    function resume() {
      if (!document.hidden && context.state !== 'running') void context.resume().catch(() => undefined);
    }
    function reflectPlayback() {
      const running = context.state === 'running';
      setPlaying(running);
      if (running) setBlocked(false);
    }
    function interact(event: Event) {
      // The audio button handles its own activation and must not toggle twice.
      if (event.target instanceof Element && event.target.closest('.yb-sound')) return;
      resume();
    }
    let attemptedScroll = false;
    function onScroll() {
      if (attemptedScroll || document.hidden || context.state === 'running') return;
      attemptedScroll = true;
      resume();
      if (context.state === 'suspended') setBlocked(true);
    }
    function visibility() {
      attemptedScroll = false;
      if (document.hidden) void context.suspend();
      else resume();
    }
    context.addEventListener('statechange', reflectPlayback);
    reflectPlayback();
    window.addEventListener('wheel', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, true);
    const gestures = ['pointerdown', 'touchend', 'click', 'keydown'];
    for (const type of gestures) window.addEventListener(type, interact, { passive: true });
    document.addEventListener('visibilitychange', visibility);
    visibility();
    const controller = new AbortController();
    async function load(name: string) {
      const response = await fetch('/yearbook/' + name + '.mp3', { signal: controller.signal });
      if (!response.ok) throw new Error('Audio unavailable');
      return context.decodeAudioData(await response.arrayBuffer());
    }
    Promise.all([load('page'), load('tap'), load('music')]).then(([page, tap, music]) => {
      if (context !== audio.current) return;
      effects.current = { page, tap };
      play(context, music, .21, true);
    }).catch(() => {
      if (context !== audio.current) return;
      setEnabled(false);
      setFailed(true);
    });
    return () => {
      controller.abort();
      context.removeEventListener('statechange', reflectPlayback);
      window.removeEventListener('wheel', onScroll);
      window.removeEventListener('scroll', onScroll, true);
      for (const type of gestures) window.removeEventListener(type, interact);
      document.removeEventListener('visibilitychange', visibility);
      audio.current = null;
      effects.current = null;
      void context.close();
    };
  }, [enabled]);

  function toggle() {
    setFailed(false);
    setBlocked(false);
    if (enabled && audio.current && audio.current.state !== 'running') {
      void audio.current.resume().catch(() => setFailed(true));
      return;
    }
    setPlaying(false);
    setEnabled(value => !value);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (effects.current && audio.current?.state === 'running') {
        play(audio.current, effects.current.page, .57);
      }
    }, 130);
    return () => window.clearTimeout(timer);
  }, [chapter]);

  function tap() {
    if (effects.current && audio.current?.state === 'running') {
      play(audio.current, effects.current.tap, .48);
    }
  }
  return { playing: enabled && playing, blocked: enabled && blocked, failed, toggle, tap };
}
