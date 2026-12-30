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
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const effects = useRef<{ page: AudioBuffer; tap: AudioBuffer } | null>(null);

  function stop() {
    const context = audio.current;
    audio.current = null;
    effects.current = null;
    if (context) void context.close();
  }

  async function toggle() {
    if (audio.current) {
      stop();
      setEnabled(false);
      return;
    }
    setFailed(false);
    try {
      const context = new AudioContext();
      audio.current = context;
      setEnabled(true);
      async function load(name: string) {
        const response = await fetch('/yearbook/' + name + '.mp3');
        if (!response.ok) throw new Error('Audio unavailable');
        return context.decodeAudioData(await response.arrayBuffer());
      }
      try {
        await context.resume();
        const [page, tap, music] = await Promise.all([load('page'), load('tap'), load('music')]);
        if (context !== audio.current) return;
        effects.current = { page, tap };
        play(context, music, .21, true);
      } catch {
        if (context !== audio.current) return;
        throw new Error('Playback failed');
      }
    } catch {
      stop();
      setEnabled(false);
      setFailed(true);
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
  return { enabled, failed, toggle, tap };
}
