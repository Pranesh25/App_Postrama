import React, { useEffect, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ChevronLeft, ChevronRight, Scissors, X } from "lucide-react-native";
import { DoodleLoader } from "@/components/ui/DoodleLoader";

const CLIP_SECONDS = 5;
const MAX_VIDEO_WIDTH = 720; // crisp background loop, tiny file size
const TARGET_BITRATE = 1_500_000; // ~0.94 MB for 5s (well below 3 MB limit)
const MAX_OUTPUT_BYTES = 3 * 1024 * 1024;

interface VideoTrimModalProps {
  visible: boolean;
  videoFile: Blob | null;
  durationSec: number;
  uploading: boolean;
  externalError?: string | null;
  onCancel: () => void;
  onConfirm: (trimmedBlob: Blob, trimmedDurationSec: number) => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${mins}:${rem.toFixed(1).padStart(4, "0")}`;
}

function pickRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4;codecs=avc1",
    "video/mp4",
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // ignore unsupported check errors
    }
  }
  return undefined;
}

/**
 * Interactive 5-second video trimmer & compressor (Web).
 * Lets users pick any 5s window from videos up to 60s, previews that loop live,
 * and exports a compressed <= 3 MB clip with no audio track.
 */
export function VideoTrimModal({
  visible,
  videoFile,
  durationSec,
  uploading,
  externalError,
  onCancel,
  onConfirm,
}: VideoTrimModalProps) {
  const clipLen = Math.min(CLIP_SECONDS, Math.max(0.5, durationSec));
  const maxStart = Math.max(0, durationSec - clipLen);

  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [startSec, setStartSec] = useState(0);
  const [trackWidth, setTrackWidth] = useState(280);
  const [trimming, setTrimming] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const previewRef = useRef<HTMLVideoElement | null>(null);
  const trackLeftRef = useRef(0);
  const trackViewRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const startSecRef = useRef(0);
  startSecRef.current = startSec;

  const busy = trimming || uploading;

  useEffect(() => {
    if (!visible || !videoFile || Platform.OS !== "web") {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(videoFile);
    setObjectUrl(url);
    setStartSec(0);
    setProgress(0);
    setTrimming(false);
    setErrorMsg(null);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [visible, videoFile]);

  // Keep preview video looping strictly within [startSec, startSec + clipLen].
  useEffect(() => {
    if (!visible || !objectUrl || Platform.OS !== "web") return;
    const el = previewRef.current;
    if (!el) return;

    const jumpToStart = () => {
      try {
        el.currentTime = startSecRef.current;
        void el.play().catch(() => {});
      } catch {
        // ignore seek before ready
      }
    };

    const handleTimeUpdate = () => {
      const end = Math.min(durationSec, startSecRef.current + clipLen);
      if (el.currentTime >= end - 0.05 || el.currentTime < startSecRef.current - 0.25) {
        el.currentTime = startSecRef.current;
      }
    };

    el.addEventListener("loadedmetadata", jumpToStart);
    el.addEventListener("timeupdate", handleTimeUpdate);
    jumpToStart();

    return () => {
      el.removeEventListener("loadedmetadata", jumpToStart);
      el.removeEventListener("timeupdate", handleTimeUpdate);
    };
  }, [visible, objectUrl, durationSec, clipLen]);

  const setClampedStart = (next: number) => {
    const clamped = Math.max(0, Math.min(maxStart, next));
    const rounded = Number(clamped.toFixed(1));
    setStartSec(rounded);
    const el = previewRef.current;
    if (el && Number.isFinite(el.duration)) {
      try {
        el.currentTime = rounded;
      } catch {
        // ignore
      }
    }
  };

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(Math.max(120, e.nativeEvent.layout.width));
    if (Platform.OS === "web" && trackViewRef.current) {
      const node = trackViewRef.current as unknown as HTMLElement;
      if (typeof node.getBoundingClientRect === "function") {
        trackLeftRef.current = node.getBoundingClientRect().left;
      }
    }
  };

  const updateStartFromPageX = (pageX: number) => {
    if (maxStart <= 0) return;
    let left = trackLeftRef.current;
    if (Platform.OS === "web" && trackViewRef.current) {
      const node = trackViewRef.current as unknown as HTMLElement;
      if (typeof node.getBoundingClientRect === "function") {
        left = node.getBoundingClientRect().left;
        trackLeftRef.current = left;
      }
    }
    const ratio = Math.max(0, Math.min(1, (pageX - left) / Math.max(1, trackWidth)));
    // Center the 5s selection window around the dragged/tapped point
    const targetCenterSec = ratio * durationSec;
    setClampedStart(targetCenterSec - clipLen / 2);
  };

  const handleTrimAndUpload = async () => {
    if (!videoFile || !objectUrl) return;
    if (Platform.OS !== "web" || typeof document === "undefined") {
      onConfirm(videoFile, durationSec);
      return;
    }

    if (typeof MediaRecorder === "undefined") {
      setErrorMsg("Your browser cannot trim videos. Please upload a 5-second MP4 under 3 MB.");
      return;
    }

    setErrorMsg(null);
    setTrimming(true);
    setProgress(2);

    const hiddenVideo = document.createElement("video");
    hiddenVideo.src = objectUrl;
    hiddenVideo.muted = true;
    hiddenVideo.playsInline = true;
    hiddenVideo.preload = "auto";

    let recorder: MediaRecorder | null = null;
    let rafId = 0;
    let stopTimer: ReturnType<typeof setTimeout> | null = null;
    let stream: MediaStream | null = null;

    try {
      await new Promise<void>((res, rej) => {
        const timeout = setTimeout(() => rej(new Error("Video took too long to load.")), 10000);
        hiddenVideo.onloadeddata = () => {
          clearTimeout(timeout);
          res();
        };
        hiddenVideo.onerror = () => {
          clearTimeout(timeout);
          rej(new Error("Could not decode this video. Try an MP4 or WebM file."));
        };
        hiddenVideo.load();
      });

      const vw = hiddenVideo.videoWidth || 720;
      const vh = hiddenVideo.videoHeight || 720;
      const scale = Math.min(1, MAX_VIDEO_WIDTH / Math.max(vw, vh, 1));
      const outW = Math.max(2, Math.round((vw * scale) / 2) * 2);
      const outH = Math.max(2, Math.round((vh * scale) / 2) * 2);

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not supported in this browser.");

      // Seek precisely to startSec before recording starts
      const endSec = Math.min(durationSec, startSec + clipLen);
      const recordDurationMs = Math.max(600, Math.round((endSec - startSec) * 1000));

      await new Promise<void>((res) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          res();
        };
        const t = setTimeout(finish, 2500);
        hiddenVideo.onseeked = () => {
          clearTimeout(t);
          finish();
        };
        hiddenVideo.currentTime = startSec;
      });

      // Draw initial frame so stream isn't blank
      ctx.drawImage(hiddenVideo, 0, 0, outW, outH);

      if (typeof canvas.captureStream !== "function") {
        throw new Error("Video trimming is not supported in this browser. Try Chrome, Edge, or Firefox.");
      }

      stream = canvas.captureStream(24);
      const mimeType = pickRecorderMimeType();
      const recOptions: MediaRecorderOptions = {
        videoBitsPerSecond: TARGET_BITRATE,
      };
      if (mimeType) recOptions.mimeType = mimeType;

      recorder = new MediaRecorder(stream, recOptions);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const blobPromise = new Promise<Blob>((res, rej) => {
        recorder!.onstop = () => {
          const outMime = (mimeType || "video/webm").split(";")[0];
          const blob = new Blob(chunks, { type: outMime });
          if (blob.size < 1024) {
            rej(new Error("Trimmed video was empty. Please try again."));
          } else {
            res(blob);
          }
        };
        recorder!.onerror = () => rej(new Error("Video encoding failed."));
      });

      // Pause preview while exporting so browser doesn't decode twice
      previewRef.current?.pause();

      recorder.start(250);
      await hiddenVideo.play().catch(() => {});

      const startedWall = performance.now();
      let stopped = false;
      const stopRecording = () => {
        if (stopped) return;
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (stopTimer) clearTimeout(stopTimer);
        hiddenVideo.pause();
        if (recorder && recorder.state !== "inactive") {
          recorder.stop();
        }
      };

      const drawLoop = () => {
        if (stopped) return;
        ctx.drawImage(hiddenVideo, 0, 0, outW, outH);
        const elapsed = performance.now() - startedWall;
        const videoElapsed = (hiddenVideo.currentTime - startSec) * 1000;
        const pct = Math.min(99, Math.max(2, Math.round((Math.max(elapsed, videoElapsed) / recordDurationMs) * 100)));
        setProgress(pct);
        if (hiddenVideo.currentTime >= endSec - 0.04 || hiddenVideo.ended || elapsed >= recordDurationMs + 250) {
          stopRecording();
          return;
        }
        rafId = requestAnimationFrame(drawLoop);
      };

      stopTimer = setTimeout(stopRecording, recordDurationMs + 500);
      rafId = requestAnimationFrame(drawLoop);

      const finalBlob = await blobPromise;
      setProgress(100);

      if (finalBlob.size > MAX_OUTPUT_BYTES) {
        throw new Error(
          `Trimmed clip was ${(finalBlob.size / (1024 * 1024)).toFixed(1)} MB (max 3 MB). Try a calmer scene or shorter video.`
        );
      }

      onConfirm(finalBlob, Number((endSec - startSec).toFixed(2)));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not trim this video."
      );
      void previewRef.current?.play().catch(() => {});
    } finally {
      if (rafId) cancelAnimationFrame(rafId);
      if (stopTimer) clearTimeout(stopTimer);
      stream?.getTracks().forEach((t) => t.stop());
      hiddenVideo.pause();
      hiddenVideo.removeAttribute("src");
      hiddenVideo.load();
      setTrimming(false);
    }
  };

  const windowLeftPct = durationSec > 0 ? (startSec / durationSec) * 100 : 0;
  const windowWidthPct = durationSec > 0 ? Math.min(100, (clipLen / durationSec) * 100) : 100;
  const endSec = Math.min(durationSec, startSec + clipLen);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Scissors size={17} color="#fa8231" />
              <Text style={styles.title}>Pick your 5s clip</Text>
            </View>
            <Pressable
              onPress={onCancel}
              disabled={busy}
              style={styles.closeBtn}
            >
              <X size={18} color="#c8c2b8" />
            </Pressable>
          </View>

          <Text style={styles.hint}>
            Slide the orange window to choose any 5-second moment. We&apos;ll
            compress it under 3 MB automatically (muted loop).
          </Text>

          {/* Live 5s looping preview */}
          <View style={styles.previewBox}>
            {objectUrl && Platform.OS === "web" ? (
              React.createElement("video", {
                ref: previewRef,
                src: objectUrl,
                autoPlay: true,
                muted: true,
                playsInline: true,
                style: {
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                },
              })
            ) : null}

            <View style={styles.timeBadge}>
              <Text style={styles.timeBadgeText}>
                {formatTime(startSec)} – {formatTime(endSec)}
              </Text>
            </View>

            {busy ? (
              <View style={styles.busyOverlay}>
                <DoodleLoader
                  size={44}
                  label={
                    trimming
                      ? `Trimming clip... ${progress}%`
                      : "Uploading to profile..."
                  }
                />
              </View>
            ) : null}
          </View>

          {/* Interactive Timeline Scrubber */}
          <View style={{ gap: 8 }}>
            <View
              ref={trackViewRef}
              onLayout={handleTrackLayout}
              style={styles.track}
              onStartShouldSetResponder={() => !busy && maxStart > 0}
              onResponderGrant={(e) => updateStartFromPageX(e.nativeEvent.pageX)}
              onResponderMove={(e) => updateStartFromPageX(e.nativeEvent.pageX)}
            >
              <View
                style={[
                  styles.windowPill,
                  {
                    left: `${windowLeftPct}%`,
                    width: `${Math.max(10, windowWidthPct)}%`,
                  },
                ]}
              >
                <View style={styles.handleBar} />
                <View style={styles.handleBar} />
              </View>
            </View>

            <View style={styles.rangeRow}>
              <Text style={styles.rangeText}>0:00.0</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Pressable
                  onPress={() => setClampedStart(startSec - 1)}
                  disabled={busy || startSec <= 0}
                  style={[styles.nudgeBtn, (busy || startSec <= 0) && { opacity: 0.4 }]}
                >
                  <ChevronLeft size={14} color="#f5f0e6" />
                  <Text style={styles.nudgeText}>1s</Text>
                </Pressable>
                <Text style={styles.selectedLenText}>
                  {Math.max(0.5, endSec - startSec).toFixed(1)}s loop
                </Text>
                <Pressable
                  onPress={() => setClampedStart(startSec + 1)}
                  disabled={busy || startSec >= maxStart}
                  style={[styles.nudgeBtn, (busy || startSec >= maxStart) && { opacity: 0.4 }]}
                >
                  <Text style={styles.nudgeText}>1s</Text>
                  <ChevronRight size={14} color="#f5f0e6" />
                </Pressable>
              </View>
              <Text style={styles.rangeText}>{formatTime(durationSec)}</Text>
            </View>
          </View>

          {errorMsg || externalError ? (
            <Text style={styles.errorText}>{errorMsg || externalError}</Text>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              disabled={busy}
              style={styles.cancelBtn}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleTrimAndUpload()}
              disabled={busy}
              style={[styles.saveBtn, busy && { opacity: 0.65 }]}
            >
              <Text style={styles.saveText}>
                {trimming
                  ? `Trimming ${progress}%`
                  : uploading
                    ? "Uploading..."
                    : "Use this 5s clip"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#2e2c2a",
    backgroundColor: "#131315",
    padding: 18,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
    color: "#f5f0e6",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#1f1e1c",
    alignItems: "center",
    justifyContent: "center",
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    color: "#9e9890",
  },
  previewBox: {
    width: "100%",
    height: 196,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#0a0a0b",
    borderWidth: 1.4,
    borderColor: "#2e2c2a",
    position: "relative",
  },
  timeBadge: {
    position: "absolute",
    bottom: 10,
    left: 10,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.72)",
    borderWidth: 1,
    borderColor: "rgba(250,130,49,0.5)",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  timeBadgeText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#f5f0e6",
  },
  busyOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.78)",
    alignItems: "center",
    justifyContent: "center",
  },
  track: {
    width: "100%",
    height: 44,
    borderRadius: 12,
    backgroundColor: "#0a0a0b",
    borderWidth: 1.2,
    borderColor: "#2e2c2a",
    overflow: "hidden",
    position: "relative",
    justifyContent: "center",
  },
  windowPill: {
    position: "absolute",
    top: 2,
    bottom: 2,
    borderRadius: 10,
    backgroundColor: "rgba(250,130,49,0.28)",
    borderWidth: 2,
    borderColor: "#fa8231",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  handleBar: {
    width: 3,
    height: 18,
    borderRadius: 2,
    backgroundColor: "#f5f0e6",
  },
  rangeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rangeText: {
    fontSize: 11,
    color: "#9e9890",
    fontWeight: "600",
  },
  selectedLenText: {
    fontSize: 11.5,
    color: "#fa8231",
    fontWeight: "700",
  },
  nudgeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#2e2c2a",
    backgroundColor: "#0a0a0b",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  nudgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#f5f0e6",
  },
  errorText: {
    fontSize: 12,
    color: "#fca5a5",
    textAlign: "center",
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 2,
  },
  cancelBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#2e2c2a",
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  cancelText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#c8c2b8",
  },
  saveBtn: {
    borderRadius: 999,
    backgroundColor: "#fa8231",
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  saveText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#ffffff",
  },
});
