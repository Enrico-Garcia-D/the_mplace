const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatPrice(price: number | string | undefined | null): string {
  const value = Number(price);
  if (price === undefined || price === null || price === "" || Number.isNaN(value)) {
    return "N/A";
  }
  return `₱${value.toLocaleString()}`;
}

export function timeAgo(isoDate: string | undefined, now: number = Date.now()): string {
  if (!isoDate) return "";
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) return "";
  const diff = Math.max(0, now - time);
  if (diff < MINUTE) return "just now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`;
  return `${Math.floor(diff / DAY)}d ago`;
}

export function isNewListing(isoDate: string | undefined, now: number = Date.now()): boolean {
  if (!isoDate) return false;
  const time = new Date(isoDate).getTime();
  return !Number.isNaN(time) && now - time < DAY;
}
