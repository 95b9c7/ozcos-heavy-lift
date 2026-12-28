import { EVENTS, EVENT_RULES as R, type EventId } from "../config/events";
import { hash2 } from "../core/rng";

interface Career {
  worldSeed: number;
  allTimeFt: number;
  stats: { attempts: number };
}

/**
 * The event for a given hit, or null. It is worked out from the save alone, so quitting, reloading or
 * letting pitches go by cannot change it or bring one sooner. Only finishing hits moves things along.
 */
export function eventFor(s: Career, n = s.stats.attempts): EventId | null {
  if (n < R.after) return null;
  const block = Math.floor(n / R.every);
  const at = R.rest + (hash2(s.worldSeed + 0x51, block) % (R.every - R.rest));
  if (n % R.every !== at) return null;
  // Shuffled rounds, so every kind comes up before any repeats.
  const open = EVENTS.filter((e) => e.unlockFt <= s.allTimeFt).map((e) => e.id);
  const round = Math.floor(block / open.length);
  const deck = open
    .map((id, i) => ({ id, k: hash2(hash2(s.worldSeed, round), i + open.length * 31) }))
    .sort((a, b) => a.k - b.k);
  return deck[block % open.length].id;
}
