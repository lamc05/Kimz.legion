/** Hand-drawn vector marks — no raster logos. */

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-baseline gap-2 ${className}`}>
      <span className="font-display text-[1.6rem] leading-none tracking-[0.06em] text-paper">
        KIMZ
      </span>
      <span className="inline-block h-2 w-2 shrink-0 translate-y-[-2px] bg-stamp" />
      <span className="font-display text-[1.6rem] leading-none tracking-[0.06em] text-taupe-2">
        LEGION
      </span>
    </span>
  );
}

/** The rubber stamp that thuds onto a paper slip when you mark "I've been here". */
export function HeldStamp({ size = 118 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="pointer-events-none select-none"
    >
      <defs>
        <path
          id="kl-arc-top"
          d="M 60 60 m -42 0 a 42 42 0 0 1 84 0"
          fill="none"
        />
        <path
          id="kl-arc-bottom"
          d="M 60 60 m -34 0 a 34 34 0 0 0 68 0"
          fill="none"
        />
        <filter id="kl-bleed" x="-25%" y="-25%" width="150%" height="150%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
        </filter>
      </defs>
      <g filter="url(#kl-bleed)" fill="none" stroke="#C4342A" strokeWidth="3.4">
        <circle cx="60" cy="60" r="52" />
        <circle cx="60" cy="60" r="45.5" strokeWidth="1.4" />
      </g>
      <g fill="#C4342A" fontFamily="var(--font-plex), monospace" fontWeight="600">
        <text fontSize="9.4" letterSpacing="2.6" textAnchor="middle">
          <textPath href="#kl-arc-top" startOffset="50%">
            I&apos;VE BEEN HERE
          </textPath>
        </text>
        <text fontSize="7.4" letterSpacing="2.2" textAnchor="middle">
          <textPath href="#kl-arc-bottom" startOffset="50%">
            KIMZ LEGION
          </textPath>
        </text>
        <path d="M60 44 l4.6 9.6 10.4 1.4 -7.6 7.3 1.9 10.4 -9.3 -5 -9.3 5 1.9 -10.4 -7.6 -7.3 10.4 -1.4 Z" />
      </g>
    </svg>
  );
}

/** Small institutional mark used beside section headings. */
export function Tick({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-taupe">
      <span className="h-px w-6 bg-taupe/60" />
      <span className="label">{label}</span>
    </span>
  );
}
