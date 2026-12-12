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

/**
 * Google's "G", drawn as vector paths so it ships as markup rather than a
 * fetched asset. Uses the four brand colours on a dark surface, where the
 * blue and green need a slightly lighter value to stay legible.
 */
export function GoogleMark({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z"
      />
      <path
        fill="#34A853"
        d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z"
      />
      <path
        fill="#FBBC05"
        d="M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24s.85 6.91 2.34 9.88l7.35-5.7z"
      />
      <path
        fill="#EA4335"
        d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.19 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z"
      />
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
