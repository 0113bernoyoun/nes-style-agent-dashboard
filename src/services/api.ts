const BASE_URL = import.meta.env.VITE_API_BASE_URL as string | undefined;

export const isApiAvailable = (): boolean => Boolean(BASE_URL);

export async function saveState(): Promise<void> {
  const res = await fetch(`${BASE_URL}/control/save`, { method: 'POST' });
  if (!res.ok) throw new Error(`Save failed: ${res.status} ${res.statusText}`);
}

export async function stopService(): Promise<void> {
  const res = await fetch(`${BASE_URL}/control/stop`, { method: 'POST' });
  if (!res.ok) throw new Error(`Stop failed: ${res.status} ${res.statusText}`);
}
