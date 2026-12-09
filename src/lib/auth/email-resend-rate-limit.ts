const WINDOW_MS = 10 * 60 * 1000;
const PAIR_LIMIT = 2;
const IP_LIMIT = 10;
const MAX_ENTRIES = 5_000;

const globalState = globalThis as typeof globalThis & {
  __poeEmailResendRateState?: Map<string, number[]>;
};

const buckets = globalState.__poeEmailResendRateState ?? new Map<string, number[]>();
globalState.__poeEmailResendRateState = buckets;

function clientAddress(request: Request) {
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

function activeAttempts(key: string, now: number) {
  const attempts = (buckets.get(key) ?? []).filter((at) => at > now - WINDOW_MS);
  if (attempts.length) buckets.set(key, attempts);
  else buckets.delete(key);
  return attempts;
}

export function consumeEmailResendAllowance(request: Request, email: string) {
  const now = Date.now();
  const ip = clientAddress(request);
  const keys = [
    { key: `pair:${ip}:${email.trim().toLowerCase()}`, limit: PAIR_LIMIT },
    { key: `ip:${ip}`, limit: IP_LIMIT },
  ];

  for (const { key, limit } of keys) {
    if (activeAttempts(key, now).length >= limit) return false;
  }
  for (const { key } of keys) {
    buckets.set(key, [...activeAttempts(key, now), now]);
  }

  if (buckets.size > MAX_ENTRIES) {
    for (const key of buckets.keys()) {
      activeAttempts(key, now);
      if (buckets.size <= MAX_ENTRIES) break;
    }
  }
  return true;
}
