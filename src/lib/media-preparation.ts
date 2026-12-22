import { CATALOG_MEDIA_LIMITS } from "@/lib/catalog-media-assets";

export const MEDIA_IMAGE_POLICIES = {
  homepageHeroPoster: {
    label: "Homepage hero poster",
    ratio: 16 / 9,
    minWidth: 1280,
    minHeight: 720,
    maxWidth: 1920,
    maxHeight: 1080,
  },
  homepageSocialImage: {
    label: "Social sharing image",
    ratio: 1200 / 630,
    minWidth: 600,
    minHeight: 315,
    maxWidth: 1200,
    maxHeight: 630,
  },
  catalogCover: {
    label: "Catalog cover",
    ratio: 4 / 3,
    minWidth: 1200,
    minHeight: 900,
    maxWidth: 1600,
    maxHeight: 1200,
  },
  catalogGallery: {
    label: "Catalog gallery image",
    minShortEdge: 800,
    maxEdge: 2560,
  },
  catalogVideoPoster: {
    label: "Video poster",
    ratio: 16 / 9,
    minWidth: 640,
    minHeight: 360,
    maxWidth: 1920,
    maxHeight: 1080,
  },
  studioEventCover: {
    label: "Studio event cover",
    ratio: 16 / 9,
    minWidth: 1280,
    minHeight: 720,
    maxWidth: 1920,
    maxHeight: 1080,
  },
  studioEventGallery: {
    label: "Studio event gallery image",
    minShortEdge: 800,
    maxEdge: 2560,
  },
} as const;

export type ImageMediaPurpose = keyof typeof MEDIA_IMAGE_POLICIES;
export type VideoMediaPurpose = "homepageHeroVideo" | "catalogVideo" | "studioEventVideo";
export type MediaPurpose = ImageMediaPurpose | VideoMediaPurpose;
export type MediaProgress = {
  stage: "preparing" | "converting" | "uploading" | "verifying";
  percent?: number;
};

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"]);
const MAX_VIDEO_DURATION_SECONDS = 5 * 60;
const MAX_VIDEO_INPUT_DIMENSION = 4096;
const MIN_VIDEO_SHORT_EDGE = 480;
const IMAGE_QUALITY = 0.86;

function fileStem(name: string) {
  return (
    name
      .split(/[\\/]/)
      .at(-1)
      ?.replace(/\.[^.]+$/, "")
      .replace(/[^\p{L}\p{N}._-]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "media"
  );
}

function validateImageDimensions(width: number, height: number, purpose: ImageMediaPurpose) {
  const policy = MEDIA_IMAGE_POLICIES[purpose];
  if ("ratio" in policy) {
    const ratioDifference = Math.abs(width / height - policy.ratio) / policy.ratio;
    if (ratioDifference > 0.025) {
      throw new Error(
        `${policy.label} must use a ${policy.ratio === 16 / 9 ? "16:9" : policy.ratio === 4 / 3 ? "4:3" : "1200:630"} aspect ratio.`,
      );
    }
    if (width < policy.minWidth || height < policy.minHeight) {
      throw new Error(
        `${policy.label} must be at least ${policy.minWidth} × ${policy.minHeight} pixels.`,
      );
    }
    return;
  }
  if (Math.min(width, height) < policy.minShortEdge) {
    throw new Error(
      `${policy.label} must be at least ${policy.minShortEdge} pixels on its shorter edge.`,
    );
  }
}

async function prepareImage(file: File, purpose: ImageMediaPurpose): Promise<File> {
  if (!IMAGE_TYPES.has(file.type)) {
    throw new Error(
      "Choose a JPEG, PNG, or WebP image. It will be converted to WebP before upload.",
    );
  }
  if (file.size < 1 || file.size > CATALOG_MEDIA_LIMITS.image) {
    throw new Error("Images must be smaller than 20 MiB before conversion.");
  }
  if (typeof createImageBitmap !== "function") {
    throw new Error(
      "This browser cannot prepare images for upload. Try a current version of Chrome, Edge, Safari, or Firefox.",
    );
  }

  const bitmap = await createImageBitmap(file);
  try {
    validateImageDimensions(bitmap.width, bitmap.height, purpose);
    const policy = MEDIA_IMAGE_POLICIES[purpose];
    let outputWidth: number;
    let outputHeight: number;
    if ("ratio" in policy) {
      outputWidth = policy.maxWidth;
      outputHeight = policy.maxHeight;
    } else {
      const scale = Math.min(1, policy.maxEdge / Math.max(bitmap.width, bitmap.height));
      outputWidth = Math.max(1, Math.round(bitmap.width * scale));
      outputHeight = Math.max(1, Math.round(bitmap.height * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = outputWidth;
    canvas.height = outputHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The browser could not prepare this image.");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    if ("ratio" in policy) {
      const cropWidth = Math.min(bitmap.width, bitmap.height * policy.ratio);
      const cropHeight = Math.min(bitmap.height, bitmap.width / policy.ratio);
      context.drawImage(
        bitmap,
        (bitmap.width - cropWidth) / 2,
        (bitmap.height - cropHeight) / 2,
        cropWidth,
        cropHeight,
        0,
        0,
        outputWidth,
        outputHeight,
      );
    } else {
      context.drawImage(bitmap, 0, 0, outputWidth, outputHeight);
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result
            ? resolve(result)
            : reject(new Error("The browser could not convert this image to WebP.")),
        "image/webp",
        IMAGE_QUALITY,
      );
    });
    if (blob.type !== "image/webp") {
      throw new Error("This browser does not support WebP image conversion.");
    }
    return new File([blob], `${fileStem(file.name)}.webp`, {
      type: "image/webp",
      lastModified: file.lastModified,
    });
  } finally {
    bitmap.close();
  }
}

async function prepareVideo(file: File, onProgress?: (progress: number) => void): Promise<File> {
  const extension = file.name.toLowerCase().split(".").at(-1);
  if (!VIDEO_TYPES.has(file.type) && !["mp4", "m4v", "mov", "webm"].includes(extension ?? "")) {
    throw new Error(
      "Choose an MP4, MOV, M4V, or WebM video. It will be converted to WebM before upload.",
    );
  }
  if (file.size < 1 || file.size > CATALOG_MEDIA_LIMITS.video) {
    throw new Error("Videos must be smaller than 250 MiB before conversion.");
  }
  if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined") {
    throw new Error(
      "Video conversion is not supported in this browser. Use a current version of Chrome or Edge, or upload a WebM video from a supported browser.",
    );
  }

  const {
    BlobSource,
    BufferTarget,
    Conversion,
    Input,
    MP4,
    Output,
    Quality,
    QTFF,
    WebMOutputFormat,
    WEBM,
  } = await import("mediabunny");
  const input = new Input({
    source: new BlobSource(file),
    formats: [MP4, QTFF, WEBM],
  });
  try {
    if (!(await input.canRead())) {
      throw new Error("This video format or codec is not supported by this browser.");
    }
    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) throw new Error("The selected file does not contain a video track.");
    const [width, height] = await Promise.all([
      videoTrack.getDisplayWidth(),
      videoTrack.getDisplayHeight(),
    ]);
    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      Math.min(width, height) < MIN_VIDEO_SHORT_EDGE ||
      Math.max(width, height) > MAX_VIDEO_INPUT_DIMENSION
    ) {
      throw new Error(
        "Video must be at least 480 pixels on its shorter edge and no larger than 4096 pixels on either edge.",
      );
    }
    const duration =
      (await input.getDurationFromMetadata([videoTrack])) ??
      (await input.computeDuration([videoTrack]));
    if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_VIDEO_DURATION_SECONDS) {
      throw new Error("Videos must be 5 minutes or shorter.");
    }

    const scale = Math.min(1, 1920 / width, 1080 / height);
    const outputWidth = Math.max(2, Math.floor((width * scale) / 2) * 2);
    const outputHeight = Math.max(2, Math.floor((height * scale) / 2) * 2);
    const target = new BufferTarget();
    const output = new Output({ format: new WebMOutputFormat(), target });
    const conversion = await Conversion.init({
      input,
      output,
      tracks: "primary",
      video: {
        width: outputWidth,
        height: outputHeight,
        fit: "contain",
        codec: "vp9",
        quality: new Quality("medium"),
        forceTranscode: true,
        frameRate: 30,
      },
      audio: { codec: "opus", quality: new Quality("medium") },
      showWarnings: false,
    });
    if (!conversion.isValid || !conversion.utilizedTracks.some((track) => track.isVideoTrack())) {
      throw new Error(
        "This browser cannot decode and encode this video as WebM. Try a supported MP4 or WebM file in Chrome or Edge.",
      );
    }
    conversion.onProgress = (progress) => onProgress?.(Math.round(progress * 100));
    await conversion.execute();
    if (!target.buffer || target.buffer.byteLength < 1) {
      throw new Error("The WebM conversion produced an empty file.");
    }
    if (target.buffer.byteLength > CATALOG_MEDIA_LIMITS.video) {
      throw new Error("The converted WebM is larger than 250 MiB.");
    }
    return new File([target.buffer], `${fileStem(file.name)}.webm`, {
      type: "video/webm",
      lastModified: file.lastModified,
    });
  } finally {
    input.dispose();
  }
}

export function mediaGuidance(purpose: MediaPurpose): string {
  if (purpose === "homepageHeroVideo")
    return "Video: 16:9 recommended · minimum 720p · maximum 1080p output · 5 minutes max · stored as WebM.";
  if (purpose === "catalogVideo" || purpose === "studioEventVideo")
    return "Video: minimum 480p · maximum 1080p output · 5 minutes max · stored as WebM.";
  const policy = MEDIA_IMAGE_POLICIES[purpose];
  if ("ratio" in policy) {
    const ratio =
      purpose === "homepageSocialImage"
        ? "1200 × 630 (social preview)"
        : purpose === "catalogCover"
          ? "4:3"
          : "16:9";
    return `${ratio} · minimum ${policy.minWidth} × ${policy.minHeight}px · WebP output.`;
  }
  return `Any orientation · shorter edge at least ${policy.minShortEdge}px · maximum ${policy.maxEdge}px on the long edge · WebP output.`;
}

export async function prepareMediaUpload(
  file: File,
  purpose: MediaPurpose,
  onProgress?: (progress: MediaProgress) => void,
): Promise<File> {
  onProgress?.({ stage: "preparing" });
  if (purpose in MEDIA_IMAGE_POLICIES) {
    return prepareImage(file, purpose as ImageMediaPurpose);
  }
  return prepareVideo(file, (percent) => onProgress?.({ stage: "converting", percent }));
}
