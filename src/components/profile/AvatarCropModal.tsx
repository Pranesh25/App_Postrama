import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Minus, Plus, X } from "lucide-react-native";
import { DoodleLoader } from "@/components/ui/DoodleLoader";

const CROP_VIEW = 240;
const OUTPUT_SIZE = 400; // Compressed 400x400 JPEG (~20-45 KB)

interface AvatarCropModalProps {
  visible: boolean;
  imageUri: string | null;
  uploading: boolean;
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
}

/**
 * Circular avatar cropper & compressor (400x400 JPEG q0.78).
 * Supports drag-to-reposition and zoom on web/mobile before uploading.
 */
export function AvatarCropModal({
  visible,
  imageUri,
  uploading,
  onCancel,
  onConfirm,
}: AvatarCropModalProps) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [natural, setNatural] = useState<{ w: number; h: number }>({
    w: 1,
    h: 1,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  useEffect(() => {
    if (!visible || !imageUri) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setErrorMsg(null);
    Image.getSize(
      imageUri,
      (w, h) => setNatural({ w: Math.max(1, w), h: Math.max(1, h) }),
      () => setNatural({ w: 1, h: 1 })
    );
  }, [visible, imageUri]);

  const baseScale = CROP_VIEW / Math.min(natural.w, natural.h);
  const displayW = natural.w * baseScale * zoom;
  const displayH = natural.h * baseScale * zoom;

  const clampOffset = (x: number, y: number, z = zoom) => {
    const dw = natural.w * baseScale * z;
    const dh = natural.h * baseScale * z;
    const maxX = Math.max(0, (dw - CROP_VIEW) / 2);
    const maxY = Math.max(0, (dh - CROP_VIEW) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const adjustZoom = (delta: number) => {
    const next = Math.max(1, Math.min(3, Number((zoom + delta).toFixed(2))));
    setZoom(next);
    setOffset((prev) => clampOffset(prev.x, prev.y, next));
  };

  const handleSave = async () => {
    if (!imageUri) return;
    setErrorMsg(null);
    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const img = new window.Image();
        img.crossOrigin = "anonymous";
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej(new Error("Could not load photo."));
          img.src = imageUri;
        });

        const canvas = document.createElement("canvas");
        canvas.width = OUTPUT_SIZE;
        canvas.height = OUTPUT_SIZE;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas unavailable.");

        // Map crop window coordinates cleanly back to original image pixels
        const scale = baseScale * zoom;
        const drawLeft = CROP_VIEW / 2 - (img.naturalWidth * scale) / 2 + offset.x;
        const drawTop = CROP_VIEW / 2 - (img.naturalHeight * scale) / 2 + offset.y;
        const sx = Math.max(0, -drawLeft / scale);
        const sy = Math.max(0, -drawTop / scale);
        const sSize = Math.min(
          img.naturalWidth - sx,
          img.naturalHeight - sy,
          CROP_VIEW / scale
        );

        ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

        const blob = await new Promise<Blob>((res, rej) => {
          canvas.toBlob(
            (b) => (b ? res(b) : rej(new Error("Compression failed."))),
            "image/jpeg",
            0.78
          );
        });
        onConfirm(blob);
      } else {
        const resp = await fetch(imageUri);
        const blob = await resp.blob();
        onConfirm(blob);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not crop this photo."
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!uploading) onCancel();
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Crop your photo</Text>
            <Pressable
              onPress={onCancel}
              disabled={uploading}
              style={styles.closeBtn}
            >
              <X size={18} color="#c8c2b8" />
            </Pressable>
          </View>

          <Text style={styles.hint}>
            Drag to position & zoom — auto-compressed to 400×400 JPEG to keep
            Postrama fast.
          </Text>

          <View
            style={styles.cropFrame}
            onStartShouldSetResponder={() => !uploading}
            onResponderGrant={(e) => {
              dragRef.current = {
                active: true,
                startX: e.nativeEvent.pageX,
                startY: e.nativeEvent.pageY,
                origX: offset.x,
                origY: offset.y,
              };
            }}
            onResponderMove={(e) => {
              if (!dragRef.current.active) return;
              const dx = e.nativeEvent.pageX - dragRef.current.startX;
              const dy = e.nativeEvent.pageY - dragRef.current.startY;
              setOffset(
                clampOffset(
                  dragRef.current.origX + dx,
                  dragRef.current.origY + dy
                )
              );
            }}
            onResponderRelease={() => {
              dragRef.current.active = false;
            }}
          >
            {imageUri ? (
              <Image
                source={{ uri: imageUri }}
                style={{
                  position: "absolute",
                  width: displayW,
                  height: displayH,
                  left: CROP_VIEW / 2 - displayW / 2 + offset.x,
                  top: CROP_VIEW / 2 - displayH / 2 + offset.y,
                }}
                resizeMode="cover"
              />
            ) : null}

            {/* Scribble crop ring */}
            <View pointerEvents="none" style={styles.circleGuide} />

            {uploading ? (
              <View style={styles.uploadingOverlay}>
                <DoodleLoader size={46} label="Compressing & saving..." />
              </View>
            ) : null}
          </View>

          {/* Zoom Controls */}
          <View style={styles.zoomRow}>
            <Pressable
              onPress={() => adjustZoom(-0.25)}
              disabled={uploading || zoom <= 1}
              style={styles.zoomBtn}
            >
              <Minus size={16} color="#f5f0e6" />
            </Pressable>
            <Text style={styles.zoomText}>{Math.round(zoom * 100)}%</Text>
            <Pressable
              onPress={() => adjustZoom(0.25)}
              disabled={uploading || zoom >= 3}
              style={styles.zoomBtn}
            >
              <Plus size={16} color="#f5f0e6" />
            </Pressable>
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              disabled={uploading}
              style={styles.cancelBtn}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSave()}
              disabled={uploading}
              style={[styles.saveBtn, uploading && { opacity: 0.65 }]}
            >
              <Text style={styles.saveText}>
                {uploading ? "Saving..." : "Save photo"}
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
    backgroundColor: "rgba(0,0,0,0.82)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  card: {
    width: "100%",
    maxWidth: 360,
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
  cropFrame: {
    width: CROP_VIEW,
    height: CROP_VIEW,
    alignSelf: "center",
    borderRadius: CROP_VIEW / 2,
    overflow: "hidden",
    backgroundColor: "#0a0a0b",
    borderWidth: 2,
    borderColor: "#fa8231",
    position: "relative",
  },
  circleGuide: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: CROP_VIEW / 2,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(200,163,75,0.65)",
  },
  uploadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  zoomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  zoomBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#2e2c2a",
    backgroundColor: "#0a0a0b",
    alignItems: "center",
    justifyContent: "center",
  },
  zoomText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#e8dec8",
    minWidth: 46,
    textAlign: "center",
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
    marginTop: 4,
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
