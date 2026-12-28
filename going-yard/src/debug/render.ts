import { AdaptiveMusicManager, type MusicStats } from "../audio/manager";

export interface Cue {
  at: number;
  do: (m: AdaptiveMusicManager) => void;
}
/** Plays the soundtrack into memory, faster than real time, through the same code the game uses. */
export async function renderMusic(
  seconds: number,
  cues: Cue[],
  rate = 44100,
): Promise<{ audio: AudioBuffer; stats: MusicStats }> {
  const ctx = new OfflineAudioContext(2, Math.floor(seconds * rate), rate);
  const music = ctx.createGain();
  music.connect(ctx.destination);
  const m = new AdaptiveMusicManager(ctx, music, music);
  m.buildAll();
  const queue = [...cues].sort((a, b) => a.at - b.at);
  const step = (now: number) => {
    while (queue.length && queue[0].at <= now + 0.001) queue.shift()!.do(m);
    m.pump(now);
  };
  step(0);
  for (let t = 0.1; t < seconds - 0.05; t += 0.1)
    void ctx.suspend(t).then(() => {
      step(ctx.currentTime);
      void ctx.resume();
    });
  return { audio: await ctx.startRendering(), stats: m.stats };
}

export function toWav(b: AudioBuffer): Blob {
  const n = b.length;
  const v = new DataView(new ArrayBuffer(44 + n * 4));
  const text = (at: number, s: string) =>
    [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, 36 + n * 4, true);
  text(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, b.sampleRate, true);
  v.setUint32(28, b.sampleRate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  text(36, "data");
  v.setUint32(40, n * 4, true);
  const [l, r] = [b.getChannelData(0), b.getChannelData(1)];
  for (let i = 0; i < n; i++) {
    v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, l[i])) * 32767, true);
    v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, r[i])) * 32767, true);
  }
  return new Blob([v], { type: "audio/wav" });
}
