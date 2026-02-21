export function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(3, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatGP(amount: number): string {
  return amount.toLocaleString() + ' GP';
}

export function formatCost(amount: number): string {
  return '$' + amount.toFixed(4);
}

export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('en-GB', { hour12: false });
}

export function parseUptime(str: string): number {
  const parts = str.split(':').map(Number);
  const [h, m, s] = parts;
  const result = (h ?? 0) * 3600 + (m ?? 0) * 60 + (s ?? 0);
  return Number.isFinite(result) ? result : 0;
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}
