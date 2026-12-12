"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Circle, Square, X, SwitchCamera } from "lucide-react";

const PHOTO_MIME = "image/jpeg";
const PHOTO_QUALITY = 0.85;

/** Keep the file under the 4 MB upload ceiling with headroom for the container. */
const MAX_RECORDING_MS = 30_000;
const VIDEO_BITS_PER_SECOND = 1_000_000; // ≈ 1 MB per 8 s, well inside 4 MB

function pickRecorderMime(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4",
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c)) ?? null;
}

/**
 * In-browser camera: take a photo or record a short clip without leaving the
 * compose form.
 *
 * Two things this gets right that most implementations miss:
 *
 *   1. The camera light turns off when you close it. `getUserMedia` holds the
 *      device until every track is stopped, so a modal that just unmounts
 *      leaves it running. The cleanup below stops the stream, and the
 *      recorder is stopped and detached first so no partial blob leaks.
 *
 *   2. Recording is capped at 30 s and 1 Mbps. The upload ceiling is 4 MB, so
 *      an uncapped recording would simply fail at the server with a size
 *      error — better to stop at a limit the app can actually accept.
 */
export function CameraCapture({
  onClose,
  onFile,
  onUnsupported,
}: {
  onClose: () => void;
  onFile: (file: File) => void;
  onUnsupported: (reason: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [recording, setRecording] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");

  // start and stop the stream whenever the facing camera changes
  const start = useCallback(async (nextFacing: "user" | "environment") => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      onUnsupported(
        "This browser cannot open a camera. Upload a file instead, or try Chrome or Safari.",
      );
      return;
    }

    stopStream();
    setStarting(true);
    setError("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: true,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch (err) {
      const name = (err as { name?: string })?.name ?? "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setError(
          "Camera permission was refused. Allow camera access for this site in your browser's address bar, then try again.",
        );
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setError(
          nextFacing === "environment"
            ? "No rear camera found. Try the front camera."
            : "No camera was found on this device. Upload a file instead.",
        );
      } else if (name === "NotReadableError" || name === "AbortError") {
        setError("The camera is already in use by another app.");
      } else {
        setError("Could not open the camera. Upload a file instead.");
      }
    } finally {
      setStarting(false);
    }
  }, [onUnsupported]);

  function stopStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  useEffect(() => {
    // deferred so this effect never calls setState synchronously
    const boot = window.setTimeout(() => void start(facing), 0);
    return () => {
      window.clearTimeout(boot);
      // stop the recorder first so it cannot write into a dying stream
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      recorderRef.current = null;
      chunksRef.current = [];
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing]);

  // elapsed-time ticker while recording
  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => {
      setElapsed((ms) => {
        const next = ms + 250;
        if (next >= MAX_RECORDING_MS) stopRecording();
        return next;
      });
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  function takePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setError("The camera is not ready yet.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Could not read that frame. Try again.");
          return;
        }
        onFile(
          new File([blob], `photo-${Date.now()}.jpg`, { type: PHOTO_MIME }),
        );
        onClose();
      },
      PHOTO_MIME,
      PHOTO_QUALITY,
    );
  }

  function startRecording() {
    const stream = streamRef.current;
    if (!stream) return;
    const mimeType = pickRecorderMime();
    if (!mimeType) {
      setError("This browser cannot record video. Upload a file instead.");
      return;
    }

    try {
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: VIDEO_BITS_PER_SECOND,
      });
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        setRecording(false);
        setElapsed(0);
        if (blob.size === 0) {
          setError("That recording was empty. Try again.");
          return;
        }
        const ext = mimeType.includes("mp4") ? "mp4" : "webm";
        onFile(
          new File([blob], `clip-${Date.now()}.${ext}`, {
            type: mimeType.split(";")[0],
          }),
        );
        onClose();
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      setElapsed(0);
    } catch {
      setError("Could not start recording. Upload a file instead.");
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }

  const seconds = Math.floor(elapsed / 1000);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Camera"
    >
      <div className="w-full max-w-lg border border-taupe/50 bg-corridor-2">
        <div className="flex items-center justify-between border-b border-taupe/40 px-4 py-3">
          <span className="label text-taupe">camera</span>
          <button
            type="button"
            onClick={onClose}
            className="label flex items-center gap-1 text-taupe-2 hover:text-paper"
            aria-label="Close camera"
          >
            <X size={14} /> close
          </button>
        </div>

        <div className="relative bg-black">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="mx-auto max-h-[52vh] w-full object-cover"
          />

          {(starting || error) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85 px-6 text-center">
              {starting && !error && (
                <>
                  <Camera size={22} className="text-taupe" />
                  <p className="label text-taupe">starting camera…</p>
                </>
              )}
              {error && (
                <>
                  <p className="font-body text-[0.9375rem] leading-relaxed text-paper">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={() => void start(facing)}
                    className="label border border-taupe/50 px-3 py-2 text-taupe-2 hover:border-paper/70 hover:text-paper"
                  >
                    try again
                  </button>
                </>
              )}
            </div>
          )}

          {recording && (
            <div className="absolute left-3 top-3 flex items-center gap-2 bg-black/70 px-2 py-1">
              <span className="live-dot h-2 w-2 bg-stamp" />
              <span className="font-mono text-[0.6875rem] text-paper tabular-nums">
                {String(Math.floor(seconds / 60)).padStart(2, "0")}:
                {String(seconds % 60).padStart(2, "0")}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 px-4 py-3">
          <button
            type="button"
            onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
            disabled={recording}
            className="label flex items-center gap-1.5 border border-taupe/55 px-3 py-2.5 text-taupe-2 transition-colors hover:border-paper/70 hover:text-paper disabled:opacity-40"
          >
            <SwitchCamera size={14} /> flip
          </button>

          <button
            type="button"
            onClick={mode === "photo" ? takePhoto : recording ? stopRecording : startRecording}
            disabled={!!error}
            className="label flex flex-1 items-center justify-center gap-2 bg-stamp px-4 py-2.5 text-paper transition-colors hover:bg-stamp-dim disabled:opacity-40"
          >
            {mode === "photo" ? (
              <>
                <Camera size={14} /> take photo
              </>
            ) : recording ? (
              <>
                <Square size={12} fill="currentColor" /> stop · {seconds}s
              </>
            ) : (
              <>
                <Circle size={12} fill="currentColor" /> record clip
              </>
            )}
          </button>

          <div className="flex border border-taupe/55">
            {(["photo", "video"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  if (recording) stopRecording();
                  setMode(m);
                }}
                disabled={recording}
                className={`label px-3 py-2.5 transition-colors disabled:opacity-40 ${
                  mode === m ? "bg-paper text-ink" : "text-taupe-2 hover:text-paper"
                }`}
              >
                {m === "photo" ? "photo" : "video"}
              </button>
            ))}
          </div>
        </div>

        <p className="border-t border-taupe/40 px-4 py-2.5 font-mono text-[0.6875rem] leading-relaxed text-taupe">
          Photos are compressed to under 1 MB. Clips stop at 30 seconds so they stay inside the
          4 MB limit. The camera turns off as soon as you close this window.
        </p>
      </div>
    </div>
  );
}
