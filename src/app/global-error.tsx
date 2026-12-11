"use client";

/**
 * Root error boundary — replaces the whole document, so it must bring its own
 * <html> and <body>. Used only when the root layout itself fails.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          background: "#14100d",
          color: "#f2ede3",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem",
        }}
      >
        <div style={{ maxWidth: "42rem" }}>
          <p
            style={{
              textTransform: "uppercase",
              letterSpacing: "0.18em",
              fontSize: "0.6875rem",
              color: "#c4342a",
              margin: 0,
            }}
          >
            the wall is unavailable
          </p>
          <h1
            style={{
              fontFamily: "Impact, Haettenschweiler, sans-serif",
              fontWeight: 400,
              fontSize: "clamp(2.5rem, 9vw, 5rem)",
              lineHeight: 0.9,
              textTransform: "uppercase",
              margin: "1rem 0",
            }}
          >
            Something broke
            <br />
            on our side
          </h1>
          <p style={{ lineHeight: 1.6, color: "#a49a8e", fontSize: "1.0625rem" }}>
            Nothing you wrote was lost. Reload the page to carry on — if it keeps failing, come
            back a little later.
          </p>
          {error.digest && (
            <p style={{ fontSize: "0.6875rem", color: "#7a7168", marginTop: "1rem" }}>
              reference {error.digest}
            </p>
          )}
          <div style={{ display: "flex", gap: "0.75rem", marginTop: "2rem", flexWrap: "wrap" }}>
            <button
              onClick={reset}
              style={{
                background: "#c4342a",
                color: "#f2ede3",
                border: 0,
                padding: "0.85rem 1.25rem",
                fontSize: "0.6875rem",
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              try again
            </button>
            <a
              href="/wall"
              style={{
                border: "1px solid #7a7168",
                color: "#a49a8e",
                padding: "0.85rem 1.25rem",
                fontSize: "0.6875rem",
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                textDecoration: "none",
              }}
            >
              back to the wall
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
