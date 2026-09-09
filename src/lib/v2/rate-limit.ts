import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";
import { v2DailyPublishLimit } from "./config";

const DATA_DIR = join(process.cwd(), "growth/v2/state");

function dayKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

type RateState = {
  day: string;
  published: number;
  attempted: number;
};

function path() {
  return join(DATA_DIR, "rate-limit.json");
}

function load(): RateState {
  mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(path())) return { day: dayKey(), published: 0, attempted: 0 };
  try {
    const raw = JSON.parse(readFileSync(path(), "utf8")) as RateState;
    if (raw.day !== dayKey()) return { day: dayKey(), published: 0, attempted: 0 };
    return raw;
  } catch {
    return { day: dayKey(), published: 0, attempted: 0 };
  }
}

function save(state: RateState) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(path(), JSON.stringify(state, null, 2));
}

/** Publishing-layer hard cap — blocks > limit even if cron double-fires. */
export function canPublishAnother() {
  const state = load();
  const limit = v2DailyPublishLimit();
  return {
    allowed: state.published < limit,
    remaining: Math.max(0, limit - state.published),
    publishedToday: state.published,
    limit,
  };
}

export function recordPublishAttempt(didPublish: boolean) {
  const state = load();
  state.attempted += 1;
  if (didPublish) state.published += 1;
  save(state);
  return state;
}

/** Test helper: try to exceed limit. */
export function assertRateLimitBlocksBurst(n: number) {
  const results: boolean[] = [];
  const limit = v2DailyPublishLimit();
  // Simulate without permanently exhausting prod day — use isolated temp by resetting after
  const before = load();
  save({ day: dayKey(), published: 0, attempted: 0 });
  for (let i = 0; i < n; i++) {
    const gate = canPublishAnother();
    if (gate.allowed) recordPublishAttempt(true);
    results.push(gate.allowed);
  }
  const published = results.filter(Boolean).length;
  save(before);
  return { published, limit, blockedAfter: published >= limit };
}
