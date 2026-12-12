import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { put } from "@vercel/blob";
import { db } from "@/db";
import { media } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/id";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

/**
 * Media upload limits.
 *
 * Vercel's serverless request-body ceiling is 4.5 MB, so 4 MB keeps multipart
 * overhead inside it. Anything larger needs a presigned client-side upload
 * (see DEPLOY.md — Vercel Blob supports up to 5 TB that way).
 */
const MAX_BYTES = {
  image: 4 * 1024 * 1024,
  audio: 4 * 1024 * 1024,
  video: 4 * 1024 * 1024,
} as const;

const ALLOWED: Record<string, { type: "image" | "audio" | "video"; ext: RegExp }> = {
  "image/jpeg": { type: "image", ext: /\.(jpe?g)$/i },
  "image/png": { type: "image", ext: /\.(png)$/i },
  "image/webp": { type: "image", ext: /\.(webp)$/i },
  "image/gif": { type: "image", ext: /\.(gif)$/i },
  "image/avif": { type: "image", ext: /\.(avif)$/i },
  "audio/mpeg": { type: "audio", ext: /\.(mp3)$/i },
  "audio/mp3": { type: "audio", ext: /\.(mp3)$/i },
  "audio/wav": { type: "audio", ext: /\.(wav)$/i },
  "audio/x-wav": { type: "audio", ext: /\.(wav)$/i },
  "audio/ogg": { type: "audio", ext: /\.(ogg)$/i },
  "audio/webm": { type: "audio", ext: /\.(webm)$/i },
  "audio/mp4": { type: "audio", ext: /\.(m4a)$/i },
  "audio/x-m4a": { type: "audio", ext: /\.(m4a)$/i },
  "audio/aac": { type: "audio", ext: /\.(aac)$/i },
  "video/mp4": { type: "video", ext: /\.(mp4)$/i },
  "video/webm": { type: "video", ext: /\.(webm)$/i },
  "video/quicktime": { type: "video", ext: /\.(mov)$/i },
  "video/ogg": { type: "video", ext: /\.(ogv)$/i },
};

function fail(status: number, error: string, code: string) {
  return NextResponse.json({ error, code }, { status });
}

/**
 * Uploads one file to Vercel Blob and records its metadata.
 *
 * The row is created with `post_id = NULL` — a pending upload — and the story
 * claims it when it is published. Ownership is re-checked at publish time, so
 * a token from one member cannot attach another member's file.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return fail(401, "Sign in to attach media.", "not_signed_in");

  await ensureSeeded();

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return fail(
      503,
      "File uploads are not enabled on this deployment yet.",
      "storage_not_configured",
    );
  }

  const form = await req.formData().catch(() => null);
  if (!form) return fail(400, "Expected a file upload.", "bad_request");

  const file = form.get("file");
  if (!(file instanceof File)) return fail(400, "No file received.", "no_file");

  const declared = (file.type || "").toLowerCase();
  const rule = ALLOWED[declared];
  if (!rule) {
    const supported = [...new Set(Object.values(ALLOWED).map((r) => r.type))].join(", ");
    return fail(
      415,
      `That file type is not supported. Upload ${supported}.`,
      "unsupported_type",
    );
  }

  const max = MAX_BYTES[rule.type];
  if (file.size === 0) return fail(400, "That file is empty.", "empty_file");
  if (file.size > max) {
    const mb = (max / (1024 * 1024)).toFixed(0);
    return fail(
      413,
      `That file is ${(file.size / (1024 * 1024)).toFixed(1)} MB. The limit is ${mb} MB.`,
      "file_too_large",
    );
  }

  // the extension must match the declared type, or a renamed file slips through
  const ext = rule.ext.exec(file.name ?? "")?.[0] ?? "";
  if (!ext) {
    return fail(400, "That file has no usable extension.", "bad_extension");
  }

  const pathname = `media/${user.id}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}${ext}`;

  try {
    const blob = await put(pathname, file, {
      access: "public",
      contentType: declared,
      addRandomSuffix: false,
      allowOverwrite: false,
    });

    const [row] = await db
      .insert(media)
      .values({
        postId: null,
        uploaderId: user.id,
        kind: rule.type,
        url: blob.url,
        pathname: blob.pathname,
        mimeType: declared,
        bytes: file.size,
        alt: "",
      })
      .returning({
        id: media.id,
        kind: media.kind,
        url: media.url,
        bytes: media.bytes,
        mimeType: media.mimeType,
      });

    return NextResponse.json(
      {
        media: {
          ...row,
          name: file.name,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 200) : "Upload failed.";
    return fail(500, `Could not store that file: ${message}`, "upload_failed");
  }
}

/** Removes a pending upload the visitor discarded before publishing. */
export async function DELETE(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return fail(401, "Not signed in.", "not_signed_in");

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail(400, "Missing id.", "bad_request");
  if (!isUuid(id)) return fail(404, "That file is gone.", "not_found");

  const [row] = await db
    .select({
      id: media.id,
      pathname: media.pathname,
      uploaderId: media.uploaderId,
      postId: media.postId,
    })
    .from(media)
    .where(eq(media.id, id))
    .limit(1);

  if (!row) return fail(404, "That file is gone.", "not_found");
  if (row.uploaderId !== user.id) return fail(403, "Not your file.", "forbidden");
  if (row.postId) return fail(409, "That file is already published.", "published");

  await db.delete(media).where(eq(media.id, id));

  try {
    const { del } = await import("@vercel/blob");
    await del(row.pathname);
  } catch {
    /* an orphaned blob is recoverable; the row is gone either way */
  }

  return NextResponse.json({ ok: true });
}
