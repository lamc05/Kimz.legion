export function timeAgo(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export function stampDate(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const months = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC",
  ];
  return `${String(d.getDate()).padStart(2, "0")} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function padIndex(n: number): string {
  return String(n).padStart(2, "0");
}

export const ALL_TAGS = [
  "grief",
  "money",
  "sobriety",
  "caregiving",
  "burnout",
  "work",
  "family",
  "immigration",
  "shame",
  "identity",
  "relapse",
  "divorce",
  "first-gen",
  "mental-health",
  "home",
  "marriage",
];

export const ALL_CARRIES = [
  "grief",
  "money",
  "sobriety",
  "caregiving",
  "burnout",
  "new parenthood",
  "chronic illness",
  "addiction in the family",
  "first-gen",
  "unemployment",
  "divorce",
  "immigration",
  "disability",
  "miscarriage",
];
