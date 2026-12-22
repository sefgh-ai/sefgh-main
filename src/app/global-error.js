"use client";

/**
 * Last-resort boundary. Replaces Next.js's bare "Application error: a
 * client-side exception has occurred" with something that actually names the
 * failure, so it can be reported without opening devtools.
 *
 * global-error.js replaces the root layout entirely, so it must render its own
 * <html> and <body>. globals.css may not have loaded, so the matte palette is
 * written out here as hex.
 */
export default function GlobalError({ error, reset }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#080809",
          color: "#f1f1f0",
          font: "400 15px/1.6 ui-sans-serif, system-ui, sans-serif",
          padding: 24,
        }}
      >
        <main style={{ maxWidth: "32rem" }}>
          <h1 style={{ fontSize: "1.5rem", margin: "0 0 .5rem" }}>
            Something broke
          </h1>
          <p style={{ color: "#b4b5b8", margin: "0 0 1rem" }}>
            The app hit an error it could not recover from.
          </p>
          {error?.message ? (
            <pre
              style={{
                background: "#251a1a",
                borderRadius: 11,
                padding: 12,
                overflowX: "auto",
                fontSize: 13,
                color: "#e3a09e",
                marginBottom: "1rem",
              }}
            >
              {error.message}
              {error.digest ? `\n\ndigest: ${error.digest}` : ""}
            </pre>
          ) : null}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              font: "inherit",
              fontWeight: 600,
              cursor: "pointer",
              background: "#3e745a",
              color: "#f7faf8",
              border: 0,
              borderRadius: 14,
              padding: ".5rem 1.15rem",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
