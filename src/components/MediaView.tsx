"use client";

import { useState } from "react";
import type { MediaDTO } from "@/lib/queries";

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Renders one uploaded file on a paper slip.
 *
 * Images open full-size in a lightbox on click rather than being sized by the
 * container, so a photograph never forces the text column wider. Audio and
 * video keep their own controls and are capped in height so a tall clip cannot
 * push the story off screen.
 */
export function MediaView({ items }: { items: MediaDTO[] }) {
  const [lightbox, setLightbox] = useState<MediaDTO | null>(null);

  if (!items.length) return null;

  const images = items.filter((m) => m.kind === "image");
  const rest = items.filter((m) => m.kind !== "image");

  return (
    <>
      <div className="mt-5 space-y-3">
        {images.map((m) => (
          <figure key={m.id} className="border border-ink/25 bg-paper-2/60">
            <button
              type="button"
              onClick={() => setLightbox(m)}
              className="block w-full cursor-zoom-in"
              aria-label="View image full size"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.url}
                alt={m.alt || "An image attached to this story"}
                loading="lazy"
                decoding="async"
                className="max-h-[460px] w-full object-cover"
              />
            </button>
            <figcaption className="flex items-center justify-between gap-3 border-t border-ink/20 px-3 py-1.5">
              <span className="label text-ink/45">image</span>
              <span className="font-mono text-[0.6875rem] text-ink/40">
                {formatBytes(m.bytes)}
              </span>
            </figcaption>
          </figure>
        ))}

        {rest.map((m) => (
          <figure key={m.id} className="border border-ink/25 bg-paper-2/60 p-3">
            {m.kind === "audio" ? (
              <audio
                controls
                preload="metadata"
                src={m.url}
                className="w-full"
              >
                <track kind="captions" />
                Your browser cannot play audio.
              </audio>
            ) : (
              <video
                controls
                preload="metadata"
                src={m.url}
                className="max-h-[420px] w-full bg-ink"
              >
                Your browser cannot play video.
              </video>
            )}
            <figcaption className="mt-2 flex items-center justify-between gap-3">
              <span className="label text-ink/45">{m.kind}</span>
              <span className="font-mono text-[0.6875rem] text-ink/40">
                {formatBytes(m.bytes)}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/90 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox.url}
            alt={lightbox.alt || "An image attached to this story"}
            className="max-h-[88vh] max-w-[92vw] object-contain"
          />
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="label absolute right-4 top-4 border border-paper/50 px-3 py-2 text-paper transition-colors hover:border-stamp hover:bg-stamp"
            aria-label="Close"
          >
            close
          </button>
        </div>
      )}
    </>
  );
}
