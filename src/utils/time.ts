export function getNow() {
  const now = new Date();
  return now;
}

export function formatTime(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

export function formatDateDisplay(date: Date): string {
  const day = DAY_NAMES[date.getDay()];
  return `${formatDate(date)} (${day})`;
}

export function minutesSince(timeStr: string, dateStr: string): number {
  const [h, min] = timeStr.split(':').map(Number);
  const ref = new Date(dateStr);
  ref.setHours(h!, min!, 0, 0);
  return Math.floor((Date.now() - ref.getTime()) / 60000);
}
