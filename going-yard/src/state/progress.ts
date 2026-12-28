import { ABILITIES, ABILITY, type AbilityId } from "../config/abilities";
import { type AchievementDef, ACHIEVEMENTS } from "../config/achievements";
import { BIOMES, ROUTE } from "../config/biomes";
import { ITEM, ITEMS, STARTERS, type ItemDef } from "../config/equipment";
import { type Plaque, finishOpen, worldOpen } from "../config/hall";
import { PLACE, type WorldId } from "../config/places";
import { hallBar } from "../config/balance";
import { UPGRADE, UPGRADES, type UpgradeId } from "../config/upgrades";
import { biomeIndexAt, mphAt, xAtFeet } from "../sim/distance";
import { type Payout, bulkCost, itemPrice, payout, ringsFor, upgradeCost } from "../sim/economy";
import type { Flight } from "../sim/flight";
import type { Pitch } from "../sim/hitting";
import type { Ghost } from "../sim/ghost";
import { type PlayerStats, computeStats } from "../sim/stats";
import { PACKS, type TierId } from "../config/packs";
import { type StadiumId, stadiumNeeds } from "../config/stadiums";
import { type SkillId, SKILL, blocked, legal, skillPoints, spent } from "../config/skills";
import { baseId } from "../config/evolve";
import { XP, rankAt } from "../config/ranks";
import { outfit } from "../sim/gear";
import { type XpLine, hitXp, total } from "../sim/xp";
import type { Run } from "../sim/modes";
import * as loot from "./loot";
import { type RunResult, settleRun } from "./modes";
import { type SaveData, type SaveManager, newSave } from "./save";

export interface AttemptResult {
  ft: number;
  previousBest: number;
  record: boolean;
  pay: Payout;
  topMph: number;
  topAltitude: number;
  discovered: string[];
  achievements: AchievementDef[];
  abilities: AbilityId[];
  homeRun: boolean;
  /** Packs picked up during the flight. */
  found: TierId[];
  /** Packs and tokens earned by reaching something. */
  rewards: loot.Granted[];
  /** Career XP before the hit, and what it added. */
  xpBefore: number;
  xp: XpLine[];
}
/** Gear that comes with a rank or a feat, and is never lost. */
const deserved = (i: ItemDef, s: SaveData): boolean =>
  i.rank ? rankAt(s.xp) + 1 >= i.rank : !!i.feat && s.loot.claimed.includes(i.feat);
/** Exclusive gear for everything reached. */
function wearRank(s: SaveData): void {
  for (const i of ITEMS) if (deserved(i, s) && !s.owned.includes(i.id)) s.owned.push(i.id);
}
export type BuyAmount = 1 | 10 | "max";
export const MAX_LOADOUT = 2;

/** All changes to player progress go through here, and every change is saved. */
export class Progress {
  data: SaveData;
  constructor(readonly saves: SaveManager) {
    this.data = saves.load();
    // Older saves may already have earned some. New players start with none.
    this.late = loot.claimRewards(this.data);
    wearRank(this.data);
    if (this.late.length) this.commit();
  }
  /** Rewards handed over when this save was opened. */
  late: loot.Granted[];
  /** Swaps in another save, from a code or a reset. */
  replace(data: SaveData): void {
    this.data = data;
    this.late = loot.claimRewards(data);
    wearRank(data);
    this.commit();
  }
  /**
   * Runs one change to packs, copies or tokens and saves it before anything is shown, so a reload
   * can neither repeat it nor lose it. Collecting cards can itself earn rewards.
   */
  change<T>(fn: (s: SaveData) => T): {
    result: T;
    rewards: loot.Granted[];
    achievements: AchievementDef[];
  } {
    const result = fn(this.data);
    if (!result) return { result, rewards: [], achievements: [] };
    const won = this.settleRewards();
    this.commit();
    return { result, ...won };
  }
  /** Achievements can earn packs, so they are always checked first. */
  private settleRewards() {
    const achievements = this.checkAchievements();
    const rewards = loot.claimRewards(this.data);
    wearRank(this.data);
    return { achievements, rewards };
  }
  get stats(): PlayerStats {
    return computeStats(this.data);
  }
  commit(): void {
    this.saves.save(this.data);
  }

  private pay(coins: number): void {
    this.data.coins -= coins;
    this.data.stats.coinsSpent += coins;
  }
  /** Career rank, counted from 1. */
  get rank(): number {
    return rankAt(this.data.xp) + 1;
  }
  /** The new rank has been shown. */
  celebrated(): void {
    this.data.rankSeen = this.rank;
    this.commit();
  }

  // Upgrades
  quote(id: UpgradeId, amount: BuyAmount): { levels: number; cost: number; affordable: boolean } {
    const u = UPGRADE[id];
    const level = this.data.upgrades[id];
    if (amount === "max") {
      const q = bulkCost(u, level, Infinity, this.data.coins);
      return q.levels
        ? { ...q, affordable: true }
        : { ...bulkCost(u, level, 1), affordable: false };
    }
    const q = bulkCost(u, level, amount);
    return { ...q, affordable: q.levels > 0 && q.cost <= this.data.coins };
  }
  buyUpgrade(id: UpgradeId, amount: BuyAmount): boolean {
    const q = this.quote(id, amount);
    if (!q.affordable || q.levels === 0) return false;
    this.pay(q.cost);
    this.data.upgrades[id] += q.levels;
    this.commit();
    return true;
  }
  /** Buys the cheapest level again and again until the coins run out. */
  spendAll(): number {
    let n = 0;
    for (;;) {
      const next = UPGRADES.filter((u) => this.data.upgrades[u.id] < u.max)
        .map((u) => ({ u, cost: upgradeCost(u, this.data.upgrades[u.id]) }))
        .sort((a, b) => a.cost - b.cost)[0];
      if (!next || next.cost > this.data.coins) break;
      this.pay(next.cost);
      this.data.upgrades[next.u.id]++;
      n++;
    }
    if (n) this.commit();
    return n;
  }
  get affordableUpgrades(): number {
    return UPGRADES.filter((u) => this.quote(u.id, 1).affordable).length;
  }

  // Equipment
  itemState(i: ItemDef): "equipped" | "owned" | "buyable" | "poor" | "locked" {
    if (this.data.equipped[i.slot] === i.id) return "equipped";
    if (this.data.owned.includes(i.id)) return "owned";
    if (i.rings || i.rank || i.feat || i.unlockFt > this.data.allTimeFt) return "locked";
    return itemPrice(i) <= this.data.coins ? "buyable" : "poor";
  }
  buyItem(id: string): boolean {
    const i = ITEM[id];
    if (!i || this.itemState(i) !== "buyable") return false;
    this.pay(itemPrice(i));
    this.data.owned.push(id);
    this.data.equipped[i.slot] = id;
    this.commit();
    return true;
  }
  equip(id: string): boolean {
    const i = ITEM[id];
    if (!i || !this.data.owned.includes(id)) return false;
    this.data.equipped[i.slot] = id;
    this.commit();
    return true;
  }
  get affordableItems(): number {
    return ITEMS.filter((i) => this.itemState(i) === "buyable").length;
  }

  // Abilities
  abilityUnlocked(id: AbilityId): boolean {
    return this.data.allTimeFt >= ABILITY[id].unlockFt;
  }
  toggleAbility(id: AbilityId): boolean {
    if (!this.abilityUnlocked(id)) return false;
    const l = this.data.loadout;
    const at = l.indexOf(id);
    if (at >= 0) l.splice(at, 1);
    else {
      if (l.length >= MAX_LOADOUT) l.shift();
      l.push(id);
    }
    this.commit();
    return true;
  }

  /** Changes the home field, if it is open. */
  moveTo(id: StadiumId): boolean {
    if (stadiumNeeds(id, this.data)) return false;
    this.data.park = id;
    this.commit();
    return true;
  }

  /** Changes where Classic hits go, if it is open. */
  travelTo(id: WorldId): boolean {
    if (!worldOpen(id, this.data.inductions)) return false;
    this.data.world = id;
    this.commit();
    return true;
  }
  engrave(p: Partial<Plaque>): boolean {
    if (p.finish && !finishOpen(p.finish, this.data.inductions)) return false;
    Object.assign(this.data.plaque, p);
    this.commit();
    return true;
  }

  // Skills
  get skillPoints(): number {
    return skillPoints(this.data.xp) - spent(this.data.skills);
  }
  /** Whether any skill could be learned right now. */
  get canLearn(): boolean {
    const { skills, xp } = this.data;
    return (Object.keys(SKILL) as SkillId[]).some(
      (id) => !skills.includes(id) && !blocked(skills, id, skillPoints(xp)),
    );
  }
  learn(id: SkillId): boolean {
    const { skills, xp } = this.data;
    if (skills.includes(id) || blocked(skills, id, skillPoints(xp))) return false;
    skills.push(id);
    this.commit();
    return true;
  }
  /** Unlearns a skill and whatever stood on it. Points come straight back. */
  forget(ids: readonly SkillId[]): void {
    this.data.skills = legal(
      this.data.skills.filter((s) => !ids.includes(s)),
      skillPoints(this.data.xp),
    );
    this.commit();
  }

  // Attempts
  recordMiss(swung = true): void {
    if (swung) this.data.streak = 0;
    this.data.stats.misses++;
  }
  settle(f: Flight, pitch: Pitch, topMph: number, ghost?: Ghost): AttemptResult {
    const d = this.data;
    const s = d.stats;
    const ft = f.feet;
    const previousBest = d.bestFt;
    const allTimeBefore = d.allTimeFt;
    const xpBefore = d.xp;
    const xp = hitXp(f, previousBest, allTimeBefore);
    d.xp += total(xp);
    const pay = payout(f, pitch, previousBest, d.biomes);
    const discovered = ROUTE.slice(d.biomes + 1, f.furthestBiome + 1).map((b) => b.name);
    for (const { id, name } of ROUTE.slice(0, f.furthestBiome + 1))
      if (PLACE[id] && !d.visited.includes(id)) {
        d.visited.push(id);
        if (!discovered.includes(name)) discovered.push(name);
      }
    if (d.world === "infinite") d.yard += f.furthestBiome;
    const homeRun = f.carryX >= xAtFeet(300);
    d.coins += pay.total;
    d.bestFt = Math.max(d.bestFt, ft);
    d.allTimeFt = Math.max(d.allTimeFt, ft);
    d.biomes = Math.max(d.biomes, biomeIndexAt(f.x));
    s.attempts++;
    if (f.event) d.events[f.event] = (d.events[f.event] ?? 0) + 1;
    // Saves from before ghosts have a record but nothing to fly against, so the best since then counts.
    if (ghost && ft > (d.ghost?.ft ?? 0)) d.ghost = ghost;
    if (f.launch.quality === "perfect") s.perfects++;
    if (f.launch.quality === "legendary") s.legendaries++;
    d.streak = ["great", "perfect", "legendary"].includes(f.launch.quality) ? d.streak + 1 : 0;
    if (homeRun) s.homeRuns++;
    if (f.launch.crit) s.crits++;
    s.smashes += f.smashes;
    s.powerBounces += f.powerBounces;
    s.sweets += f.sweetBounces;
    s.stunts += f.interactions;
    loot.practise(d, f, ft > previousBest);
    const bat = baseId(outfit(d).bat);
    d.bats[bat] = (d.bats[bat] ?? 0) + 1;
    for (const [id, left] of f.uses) {
      const used = ABILITY[id].charges - left;
      if (used > 0) d.powers[id] = (d.powers[id] ?? 0) + used;
    }
    s.bestCombo = Math.max(s.bestCombo, f.maxCombo);
    s.topMph = Math.max(s.topMph, topMph);
    s.topAltitude = Math.max(s.topAltitude, f.maxAltitude);
    s.totalFt += ft;
    s.totalCoins += pay.total;
    const abilities = ABILITIES.filter(
      (a) => a.unlockFt > allTimeBefore && a.unlockFt <= d.allTimeFt,
    ).map((a) => a.id);
    // Fill empty slots with new abilities, so the first unlock is usable straight away.
    for (const id of abilities) if (d.loadout.length < MAX_LOADOUT) d.loadout.push(id);
    for (const t of f.packs) d.loot.packs[t]++;
    const { achievements, rewards } = this.settleRewards();
    if (achievements.length) xp.push({ label: "Awards", xp: achievements.length * XP.achievement });
    this.commit();
    return {
      ft,
      previousBest,
      record: ft > previousBest,
      pay,
      topMph,
      topAltitude: f.maxAltitude,
      discovered,
      achievements,
      abilities,
      homeRun,
      found: [...f.packs],
      rewards,
      xpBefore,
      xp,
    };
  }

  /** Banks a finished run. */
  settleRun(run: Run): RunResult {
    const r = settleRun(this.data, run);
    // Stars can bring a new rank. Awards wait for the next Classic hit.
    loot.claimRewards(this.data);
    wearRank(this.data);
    this.commit();
    return r;
  }

  checkAchievements(): AchievementDef[] {
    const won = ACHIEVEMENTS.filter((a) => {
      if (this.data.achievements.includes(a.id)) return false;
      const [v, goal] = a.at(this.data);
      return v >= goal;
    });
    for (const a of won) {
      this.data.achievements.push(a.id);
      this.data.coins += a.coins;
      this.data.stats.totalCoins += a.coins;
      this.data.xp += XP.achievement;
      if (a.item && !this.data.owned.includes(a.item)) this.data.owned.push(a.item);
    }
    return won;
  }

  // Hall of Fame
  /** Feet this career needs before it can be retired. */
  get hallBar(): number {
    return hallBar(this.data.inductions);
  }
  get canInduct(): boolean {
    return this.data.hallReady || this.data.bestFt >= this.hallBar;
  }
  get pendingRings(): number {
    return ringsFor(this.data.bestFt);
  }
  /** Resets coins, upgrades, shop gear and the career record. Packs, cards and tokens stay. */
  induct(): boolean {
    if (!this.canInduct) return false;
    const old = this.data;
    const fresh = newSave();
    const inductions = old.inductions + 1;
    const earned = ITEMS.filter((i) => i.rings && i.rings <= inductions).map((i) => i.id);
    const prizes = ACHIEVEMENTS.filter((a) => a.item && old.achievements.includes(a.id)).map(
      (a) => a.item!,
    );
    const kept = ITEMS.filter((i) => deserved(i, old)).map((i) => i.id);
    const owned = [...new Set([...Object.values(STARTERS), ...prizes, ...kept, ...earned])];
    this.data = {
      ...fresh,
      rings: old.rings + this.pendingRings,
      inductions,
      owned,
      allTimeFt: old.allTimeFt,
      achievements: old.achievements,
      stats: old.stats,
      settings: old.settings,
      loadout: old.loadout,
      tutorial: old.tutorial,
      worldSeed: old.worldSeed + 1,
      loot: old.loot,
      builds: old.builds,
      tips: old.tips,
      modes: old.modes,
      events: old.events,
      xp: old.xp + XP.induction,
      rankSeen: old.rankSeen,
      skills: old.skills,
      park: old.park,
      world: old.world,
      visited: old.visited,
      yard: old.yard,
      plaque: old.plaque,
      trials: old.trials,
      streak: old.streak,
      bats: old.bats,
      powers: old.powers,
      savedAt: 0,
    };
    for (const slot of Object.keys(old.equipped) as (keyof SaveData["equipped"])[])
      if (owned.includes(old.equipped[slot]) || loot.find(old, old.equipped[slot]))
        this.data.equipped[slot] = old.equipped[slot];
    for (const id of earned)
      if (!loot.find(this.data, this.data.equipped[ITEM[id].slot]))
        this.data.equipped[ITEM[id].slot] = id;
    this.settleRewards();
    this.commit();
    return true;
  }
}

export interface Upcoming {
  icon: string;
  kind: string;
  name: string;
  ft: number;
}
/** The next unlock of every kind, nearest first. All of them count the longest hit ever. */
export function upcoming(s: SaveData): Upcoming[] {
  const at = s.allTimeFt;
  const place = BIOMES.find((b) => b.ft > at);
  const power = ABILITIES.find((a) => a.unlockFt > at);
  const pack = PACKS.find((p) => p.unlockFt > at);
  const item = ITEMS.filter(
    (i) => !i.rings && !i.rank && !i.feat && i.unlockFt > at && Number.isFinite(i.unlockFt),
  ).sort((a, b) => a.unlockFt - b.unlockFt)[0];
  const list: Upcoming[] = [];
  if (place) list.push({ icon: "up", kind: "New place", name: place.name, ft: place.ft });
  if (power) list.push({ icon: power.id, kind: "New power", name: power.name, ft: power.unlockFt });
  if (pack) list.push({ icon: "pack", kind: "New pack", name: pack.name, ft: pack.unlockFt });
  if (item) list.push({ icon: "gear", kind: "Shop gear", name: item.name, ft: item.unlockFt });
  const bar = hallBar(s.inductions);
  if (s.bestFt < bar && !s.hallReady)
    list.push({
      icon: "hall",
      kind: "Hall of Fame",
      name: `Induction ${s.inductions + 1}`,
      ft: bar,
    });
  return list.sort((a, b) => a.ft - b.ft);
}

export interface Milestone {
  ft: number;
  label: string;
  /** Progress 0..1 from the previous milestone, along the world rather than in feet. */
  progress: number;
}
/** The next thing worth reaching from `ft`: a new place, or the standing record. */
export function nextMilestone(ft: number, best: number): Milestone {
  const next = ROUTE.find((b) => b.ft > ft);
  const target =
    best > ft && (!next || best < next.ft)
      ? { ft: best, label: "Your record" }
      : next
        ? { ft: next.ft, label: next.name }
        : { ft: 10 ** Math.ceil(Math.log10(ft + 1)), label: "Deeper space" };
  const from = Math.max(
    0,
    ...ROUTE.filter((b) => b.ft <= ft).map((b) => b.ft),
    best <= ft ? best : 0,
  );
  const a = xAtFeet(from);
  const z = xAtFeet(target.ft);
  return { ...target, progress: Math.max(0, Math.min(1, (xAtFeet(ft) - a) / Math.max(1, z - a))) };
}
export { mphAt };
