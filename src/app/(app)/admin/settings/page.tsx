"use client";

import { Panel, Loading, useJson, action } from "@/components/AdminKit";

type Payload = {
  flags: Record<string, boolean>;
  updatedAt: string | null;
  source: string;
};

const DESCRIPTIONS: Record<string, string> = {
  registration_open: "New members can create accounts.",
  media_uploads: "Stories can carry photos, audio and video.",
  google_signin: "The continue-with-google button appears on the entrance.",
  safe_mode_default: "Every story starts blurred until the reader reveals it.",
  require_content_note: "The compose form requires a content note before posting.",
  scribe_enabled: "The Scribe writing desk is available on the compose form.",
};

export default function SettingsPage() {
  const { data, error, loading, refresh } = useJson<Payload>("/api/admin/settings");

  if (error) return <p className="border border-stamp bg-stamp/10 p-4 font-body text-paper">{error}</p>;

  async function toggle(key: string, value: boolean) {
    const ok = await action(
      "/api/admin/settings",
      { flags: { [key]: value } },
      "PATCH",
      `${key} ${value ? "enabled" : "disabled"}.`,
    );
    if (ok) refresh();
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-taupe/35 pb-4">
        <div>
          <p className="label text-stamp">change behaviour without a redeploy</p>
          <h1 className="mt-2 font-display text-[3rem] uppercase leading-none text-paper">
            Settings
          </h1>
        </div>
        <span className="label text-taupe">
          {data?.updatedAt
            ? `last changed ${new Date(data.updatedAt).toLocaleString()}`
            : "defaults in use"}
        </span>
      </header>

      {loading && !data ? (
        <Loading rows={5} />
      ) : (
        <>
          <Panel title="Feature flags" meta={`${Object.keys(data!.flags).length} switches`}>
            <ul>
              {Object.entries(data!.flags).map(([key, value]) => (
                <li
                  key={key}
                  className="flex items-start justify-between gap-4 border-b border-taupe/30 py-3 last:border-0"
                >
                  <div>
                    <p className="font-mono text-[0.8125rem] text-paper">{key}</p>
                    <p className="mt-1 font-body text-[0.9375rem] leading-snug text-taupe-2">
                      {DESCRIPTIONS[key] ?? "No description recorded."}
                    </p>
                  </div>
                  <button
                    onClick={() => toggle(key, !value)}
                    aria-pressed={value}
                    className={`relative h-6 w-11 shrink-0 border transition-colors ${
                      value ? "border-pine bg-pine/25" : "border-taupe/60 bg-corridor"
                    }`}
                  >
                    <span
                      className={`absolute top-[2px] h-[18px] w-[18px] transition-all ${
                        value ? "left-[24px] bg-pine" : "left-[2px] bg-taupe"
                      }`}
                    />
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="How these work" meta="read before flipping">
            <ul className="space-y-2 font-body text-[0.9375rem] leading-relaxed text-taupe-2">
              <li>
                · Every change is written to the audit log with your handle, the flag and the
                value — there is no silent toggle.
              </li>
              <li>
                · Flags are read at request time, so a change takes effect on the next page load
                rather than after a rebuild.
              </li>
              <li>
                · <code className="font-mono text-paper">registration_open</code> and{" "}
                <code className="font-mono text-paper">google_signin</code> affect the entrance
                page; turning both off leaves password sign-in as the only door.
              </li>
              <li>
                · Turning off <code className="font-mono text-paper">media_uploads</code> stops new
                attachments but does not delete existing files — use the media panel for that.
              </li>
            </ul>
          </Panel>
        </>
      )}
    </div>
  );
}
