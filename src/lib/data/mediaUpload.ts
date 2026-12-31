import { Platform } from "react-native";
import { supabase } from "@/integrations/supabase/client";

const AVATAR_OUTPUT_SIZE = 400; // 400x400 crisp JPEG (~20-45 KB)
const HERO_IMAGE_MAX_WIDTH = 960; // max 960px wide (~60-130 KB)
export const MAX_HERO_VIDEO_SECONDS = 5.5; // slight grace over 5s
export const MAX_TRIMMABLE_VIDEO_SECONDS = 60.5; // up to 1 minute -> offer 5s trimmer
export const MAX_AVATAR_BUCKET_BYTES = 3 * 1024 * 1024; // matches Postgres bucket limit (3 MB)
export const MAX_POST_MEDIA_BYTES = 10 * 1024 * 1024; // matches Postgres `post-media` bucket limit (10 MB)
export const MAX_RAW_PHOTO_INPUT_BYTES = 50 * 1024 * 1024; // raw photo input up to 50 MB (compressed silently before upload)
const POST_IMAGE_MAX_WIDTH = 1280;

function requireClient() {
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  return supabase;
}

/**
 * Compresses a cropped image blob/URI to a 400x400 JPEG (~20-45 KB)
 * and overwrites `{userId}/avatar.jpg` in Supabase Storage (`upsert: true`).
 */
export async function uploadOptimizedAvatar(
  userId: string,
  blob: Blob
): Promise<string> {
  const client = requireClient();
  if (blob.size > MAX_AVATAR_BUCKET_BYTES) {
    throw new Error("Could not save that photo. Try a different image.");
  }

  const path = `${userId}/avatar.jpg`;
  const { error: uploadErr } = await client.storage
    .from("avatars")
    .upload(path, blob, {
      contentType: "image/jpeg",
      upsert: true,
      cacheControl: "3600",
    });
  if (uploadErr) throw uploadErr;

  // Keep only 1 profile photo — clean up any old alternative extensions / hero image.
  await client.storage
    .from("avatars")
    .remove([
      `${userId}/avatar.png`,
      `${userId}/avatar.webp`,
      `${userId}/hero-bg.jpg`,
      `${userId}/hero-bg.png`,
      `${userId}/hero-bg.webp`,
    ]);

  const { data } = client.storage.from("avatars").getPublicUrl(path);
  const publicUrl = `${data.publicUrl}?v=${Date.now()}`;

  const { error: dbErr } = await client
    .from("profiles")
    .update({ avatar_url: publicUrl, hero_image_url: null })
    .eq("id", userId);
  if (dbErr) throw dbErr;

  return publicUrl;
}

/**
 * Compresses an image file on web via HTML canvas to max 960px wide JPEG (q0.72),
 * keeping storage tiny (~60-130 KB), and replaces `{userId}/hero-bg.jpg`.
 */
export async function uploadOptimizedHeroImage(
  userId: string,
  fileUri: string
): Promise<string> {
  const client = requireClient();
  let finalBlob: Blob;

  if (Platform.OS === "web" && typeof document !== "undefined") {
    finalBlob = await compressImageToJpegBlob(fileUri, HERO_IMAGE_MAX_WIDTH, 0.72);
  } else {
    const resp = await fetch(fileUri);
    finalBlob = await resp.blob();
  }

  if (finalBlob.size > MAX_AVATAR_BUCKET_BYTES) {
    throw new Error("Image is larger than 3 MB after compression. Try a smaller photo.");
  }

  const path = `${userId}/hero-bg.jpg`;
  const { error: uploadErr } = await client.storage
    .from("avatars")
    .upload(path, finalBlob, {
      contentType: "image/jpeg",
      upsert: true,
      cacheControl: "3600",
    });
  if (uploadErr) throw uploadErr;

  const { data } = client.storage.from("avatars").getPublicUrl(path);
  const publicUrl = `${data.publicUrl}?v=${Date.now()}`;

  const { error: dbErr } = await client
    .from("profiles")
    .update({ hero_image_url: publicUrl, hero_video_url: null })
    .eq("id", userId);
  if (dbErr) throw dbErr;

  return publicUrl;
}

/**
 * Validates that a hero background video is <= 5 seconds and <= 3 MB
 * (strictly enforced by the Postgres `avatars` bucket too) and overwrites `{userId}/hero-bg.mp4`.
 */
export async function uploadHeroVideo(
  userId: string,
  fileOrBlob: Blob,
  durationHintSec?: number
): Promise<string> {
  const client = requireClient();

  if (typeof durationHintSec === "number" && durationHintSec > MAX_HERO_VIDEO_SECONDS) {
    throw new Error("Please choose a video that is 5 seconds or shorter.");
  }

  if (Platform.OS === "web" && typeof document !== "undefined" && typeof durationHintSec !== "number") {
    const detectedDuration = await readVideoDurationWeb(fileOrBlob);
    if (detectedDuration > MAX_HERO_VIDEO_SECONDS) {
      throw new Error(
        `That video is ${detectedDuration.toFixed(1)}s long. Max allowed is 5 seconds.`
      );
    }
  }

  if (fileOrBlob.size > MAX_AVATAR_BUCKET_BYTES) {
    throw new Error("This video is too large. Try selecting a shorter clip.");
  }

  const mime = fileOrBlob.type.toLowerCase().startsWith("video/webm")
    ? "video/webm"
    : "video/mp4";
  const ext = mime === "video/webm" ? "webm" : "mp4";
  const otherExt = ext === "mp4" ? "webm" : "mp4";
  const path = `${userId}/hero-bg.${ext}`;

  const { error: uploadErr } = await client.storage
    .from("avatars")
    .upload(path, fileOrBlob, {
      contentType: mime,
      upsert: true,
      cacheControl: "3600",
    });
  if (uploadErr) throw uploadErr;

  // Keep only 1 background video — remove old format & any legacy hero images.
  await client.storage
    .from("avatars")
    .remove([
      `${userId}/hero-bg.${otherExt}`,
      `${userId}/hero-bg.jpg`,
      `${userId}/hero-bg.png`,
      `${userId}/hero-bg.webp`,
    ]);

  const { data } = client.storage.from("avatars").getPublicUrl(path);
  const publicUrl = `${data.publicUrl}?v=${Date.now()}`;

  const { error: dbErr } = await client
    .from("profiles")
    .update({ hero_video_url: publicUrl, hero_image_url: null })
    .eq("id", userId);
  if (dbErr) throw dbErr;

  return publicUrl;
}

export async function removeProfileAvatar(userId: string): Promise<void> {
  const client = requireClient();
  await client.storage
    .from("avatars")
    .remove([
      `${userId}/avatar.jpg`,
      `${userId}/avatar.png`,
      `${userId}/avatar.webp`,
    ]);
  const { error } = await client
    .from("profiles")
    .update({ avatar_url: null })
    .eq("id", userId);
  if (error) throw error;
}

export async function clearProfileHeroMedia(userId: string): Promise<void> {
  const client = requireClient();
  // Delete actual stored files so zero orphan videos remain in Storage.
  await client.storage
    .from("avatars")
    .remove([
      `${userId}/hero-bg.mp4`,
      `${userId}/hero-bg.webm`,
      `${userId}/hero-bg.jpg`,
      `${userId}/hero-bg.png`,
      `${userId}/hero-bg.webp`,
    ]);
  const { error } = await client
    .from("profiles")
    .update({ hero_video_url: null, hero_image_url: null })
    .eq("id", userId);
  if (error) throw error;
}

/**
 * Uploads compressed image (max 1280px JPEG q0.78) or validated video (<= 10 MB)
 * to the `post-media` Supabase Storage bucket and returns its public URL.
 */
export async function uploadPostMedia(
  userId: string,
  source: { file?: Blob; uri: string; kind: "image" | "video"; mimeType?: string }
): Promise<{ url: string; mediaType: "image" | "video" }> {
  const client = requireClient();

  if (source.kind === "image") {
    let blob: Blob;
    if (Platform.OS === "web" && typeof document !== "undefined") {
      // Progressively optimize even giant (up to 50 MB) raw photos down to crisp lightweight JPEGs.
      blob = await compressImageToJpegBlob(source.uri, POST_IMAGE_MAX_WIDTH, 0.78);
      if (blob.size > MAX_POST_MEDIA_BYTES) {
        blob = await compressImageToJpegBlob(source.uri, 1024, 0.68);
      }
      if (blob.size > MAX_POST_MEDIA_BYTES) {
        blob = await compressImageToJpegBlob(source.uri, 800, 0.56);
      }
    } else if (source.file) {
      blob = source.file;
    } else {
      const resp = await fetch(source.uri);
      blob = await resp.blob();
    }

    if (blob.size > MAX_POST_MEDIA_BYTES) {
      throw new Error("Could not process that photo. Try another image.");
    }

    const path = `${userId}/post-${Date.now()}.jpg`;
    const { error } = await client.storage
      .from("post-media")
      .upload(path, blob, {
        contentType: "image/jpeg",
        upsert: false,
        cacheControl: "31536000",
      });
    if (error) throw error;

    const { data } = client.storage.from("post-media").getPublicUrl(path);
    return { url: data.publicUrl, mediaType: "image" };
  }

  // Video upload: validate against 10 MB Postgres `post-media` bucket limit
  let videoBlob: Blob;
  if (source.file) {
    videoBlob = source.file;
  } else {
    const resp = await fetch(source.uri);
    videoBlob = await resp.blob();
  }

  if (videoBlob.size > MAX_POST_MEDIA_BYTES) {
    throw new Error("This video is too large. Try a shorter clip.");
  }

  const rawMime = (source.mimeType || videoBlob.type || "video/mp4").toLowerCase();
  const isWebm = rawMime.startsWith("video/webm");
  const mime = isWebm ? "video/webm" : "video/mp4";
  const ext = isWebm ? "webm" : "mp4";
  const path = `${userId}/post-${Date.now()}.${ext}`;

  const { error } = await client.storage
    .from("post-media")
    .upload(path, videoBlob, {
      contentType: mime,
      upsert: false,
      cacheControl: "31536000",
    });
  if (error) throw error;

  const { data } = client.storage.from("post-media").getPublicUrl(path);
  return { url: data.publicUrl, mediaType: "video" };
}

export async function compressSquareAvatarFromUri(
  uri: string
): Promise<Blob> {
  if (Platform.OS === "web" && typeof document !== "undefined") {
    return compressImageToJpegBlob(uri, AVATAR_OUTPUT_SIZE, 0.78, true);
  }
  const resp = await fetch(uri);
  return resp.blob();
}

export function readVideoDurationWeb(blob: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      URL.revokeObjectURL(objectUrl);
      resolve(dur);
    };
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read video duration. Try an MP4 or WebM file."));
    };
    video.src = objectUrl;
  });
}

function compressImageToJpegBlob(
  uri: string,
  maxSize: number,
  quality: number,
  squareCrop = false
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas not supported"));
        return;
      }

      if (squareCrop) {
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - side) / 2;
        const sy = (img.naturalHeight - side) / 2;
        canvas.width = maxSize;
        canvas.height = maxSize;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);
      } else {
        const ratio = Math.min(1, maxSize / Math.max(img.naturalWidth, 1));
        canvas.width = Math.round(img.naturalWidth * ratio);
        canvas.height = Math.round(img.naturalHeight * ratio);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }

      canvas.toBlob(
        (blob) => {
          if (!blob) reject(new Error("Image compression failed"));
          else resolve(blob);
        },
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => reject(new Error("Could not load selected image."));
    img.src = uri;
  });
}
