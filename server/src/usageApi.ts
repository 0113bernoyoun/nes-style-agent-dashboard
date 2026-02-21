import { execSync } from 'node:child_process';

export interface UsageQuota {
  fiveHourPercent: number;
  weeklyPercent: number;
  fiveHourResetsAt: string | null;
  weeklyResetsAt: string | null;
}

let cachedToken: string | null = null;
let cachedResult: UsageQuota | null = null;
let cacheTimestamp = 0;

const CACHE_TTL_MS = 30_000; // 30 seconds

/** Read OAuth access token from macOS Keychain. */
function getOAuthToken(): string | null {
  if (cachedToken) return cachedToken;
  try {
    const raw = execSync(
      'security find-generic-password -s "Claude Code-credentials" -w',
      { encoding: 'utf-8', timeout: 5000 },
    ).trim();
    // The keychain value is a JSON object with access_token
    const parsed = JSON.parse(raw) as { access_token?: string };
    cachedToken = parsed.access_token ?? null;
    return cachedToken;
  } catch {
    return null;
  }
}

/** Fetch usage data from Anthropic OAuth API. Returns null on failure. */
export async function fetchUsage(): Promise<UsageQuota | null> {
  // Return cached if fresh
  if (cachedResult && Date.now() - cacheTimestamp < CACHE_TTL_MS) {
    return cachedResult;
  }

  const token = getOAuthToken();
  if (!token) {
    console.log('[usage] No OAuth token found in Keychain');
    return null;
  }

  try {
    const res = await fetch('https://api.anthropic.com/api/oauth/usage', {
      headers: {
        Authorization: `Bearer ${token}`,
        'anthropic-beta': 'oauth-2025-04-20',
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      console.log(`[usage] API returned ${res.status}: ${res.statusText}`);
      // Clear token cache on auth errors so it re-reads from keychain
      if (res.status === 401 || res.status === 403) {
        cachedToken = null;
      }
      return cachedResult; // return stale cache if available
    }

    const data = (await res.json()) as {
      rolling_usage?: {
        period?: string;
        percentage_used?: number;
        resets_at?: string;
      }[];
    };

    let fiveHourPercent = 0;
    let weeklyPercent = 0;
    let fiveHourResetsAt: string | null = null;
    let weeklyResetsAt: string | null = null;

    if (Array.isArray(data.rolling_usage)) {
      for (const entry of data.rolling_usage) {
        const pct = entry.percentage_used ?? 0;
        const resetsAt = entry.resets_at ?? null;

        if (entry.period === 'five_hour') {
          fiveHourPercent = Math.round(pct * 100) / 100;
          fiveHourResetsAt = resetsAt;
        } else if (entry.period === 'weekly') {
          weeklyPercent = Math.round(pct * 100) / 100;
          weeklyResetsAt = resetsAt;
        }
      }
    }

    cachedResult = { fiveHourPercent, weeklyPercent, fiveHourResetsAt, weeklyResetsAt };
    cacheTimestamp = Date.now();
    return cachedResult;
  } catch (err) {
    console.log('[usage] Fetch error:', (err as Error).message);
    return cachedResult; // return stale cache if available
  }
}
