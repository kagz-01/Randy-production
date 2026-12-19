import {
  CATALOG_MEDIA_STAGING_BUCKET,
  CATALOG_MEDIA_LIMITS,
  type CatalogMediaType,
  verifyCatalogMediaSignature,
} from "./catalog-media-assets.ts";
import { CATALOG_MEDIA_BUCKET } from "../data/catalog-media.ts";

const PREVIEW_URL_TTL_SECONDS = 10 * 60;

type StorageBucket = {
  id: string;
  public: boolean;
  file_size_limit: number | null;
};

class StorageRequestError extends Error {
  readonly status: number;

  constructor(
    message: string,
    status: number,
  ) {
    super(message);
    this.name = "StorageRequestError";
    this.status = status;
  }
}

function storageConfig() {
  const projectUrl = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!projectUrl || !secretKey) {
    throw new Error("Catalog media uploads require SUPABASE_URL and server-only SUPABASE_SECRET_KEY.");
  }
  const parsedUrl = new URL(projectUrl);
  if (parsedUrl.protocol !== "https:") {
    throw new Error("Catalog media storage must use an HTTPS Supabase project URL.");
  }
  return {
    projectUrl,
    storageUrl: `${projectUrl}/storage/v1`,
    headers: {
      apikey: secretKey,
    },
  };
}

function objectPath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

function storageResponseUrl(path: string, routePrefix: string) {
  const { storageUrl } = storageConfig();
  const parsed = new URL(`${storageUrl}${path}`);
  if (
    parsed.origin !== new URL(storageUrl).origin ||
    !parsed.pathname.startsWith(`/storage/v1${routePrefix}`)
  ) {
    throw new Error("Supabase Storage returned an invalid signed URL.");
  }
  return parsed.toString();
}

async function storageJson<T>(
  path: string,
  init: RequestInit,
): Promise<T> {
  const { storageUrl, headers } = storageConfig();
  const response = await fetch(`${storageUrl}${path}`, {
    ...init,
    headers: {
      ...headers,
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  const body = await response.text();
  if (!response.ok) {
    throw new StorageRequestError(
      `Supabase Storage request failed (${response.status}): ${body.slice(0, 300)}`,
      response.status,
    );
  }
  try {
    return JSON.parse(body) as T;
  } catch {
    throw new Error("Supabase Storage returned an invalid response.");
  }
}

async function getBucket(bucketId: string): Promise<StorageBucket> {
  return storageJson<StorageBucket>(`/bucket/${encodeURIComponent(bucketId)}`, {
    method: "GET",
  });
}

async function assertBucket(bucketId: string, expectedPublic: boolean) {
  const bucket = await getBucket(bucketId);
  if (bucket.public !== expectedPublic) {
    const expected = expectedPublic ? "public" : "private";
    throw new Error(`Configure the "${bucketId}" Storage bucket as ${expected} before using catalog media.`);
  }
  return bucket;
}

export async function createCatalogMediaUploadUrl(
  path: string,
  expectedSize: number,
): Promise<string> {
  const bucket = await assertBucket(CATALOG_MEDIA_STAGING_BUCKET, false);
  const fileSizeLimit = Number(bucket.file_size_limit);
  if (!Number.isSafeInteger(fileSizeLimit) || fileSizeLimit < 1) {
    throw new Error("Set a maximum file size on the private catalog staging bucket before accepting uploads.");
  }
  if (expectedSize > fileSizeLimit) {
    throw new Error("The selected file exceeds the configured Supabase staging-bucket size limit.");
  }
  const result = await storageJson<{ url: string; token?: string }>(
    `/object/upload/sign/${encodeURIComponent(CATALOG_MEDIA_STAGING_BUCKET)}/${objectPath(path)}`,
    { method: "POST", headers: { "content-type": "application/json" }, body: "{}" },
  );
  if (!result.url) throw new Error("Supabase Storage did not return a signed upload URL.");
  return storageResponseUrl(result.url, "/object/upload/sign/");
}

export async function createCatalogMediaPreviewUrl(path: string): Promise<string> {
  await assertBucket(CATALOG_MEDIA_STAGING_BUCKET, false);
  const result = await storageJson<{ signedURL: string }>(
    `/object/sign/${encodeURIComponent(CATALOG_MEDIA_STAGING_BUCKET)}/${objectPath(path)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ expiresIn: PREVIEW_URL_TTL_SECONDS }),
    },
  );
  if (!result.signedURL) throw new Error("Supabase Storage did not return a signed preview URL.");
  return storageResponseUrl(result.signedURL, "/object/sign/");
}

export async function verifyStagedCatalogMedia(
  path: string,
  contentType: CatalogMediaType,
  expectedSize: number,
): Promise<void> {
  const { storageUrl, headers } = storageConfig();
  const bucket = await assertBucket(CATALOG_MEDIA_STAGING_BUCKET, false);
  const encodedPath = objectPath(path);
  const endpoint = `${storageUrl}/object/${encodeURIComponent(CATALOG_MEDIA_STAGING_BUCKET)}/${encodedPath}`;
  const head = await fetch(endpoint, { method: "HEAD", headers });
  if (!head.ok) {
    throw new StorageRequestError(`The uploaded file could not be verified (${head.status}).`, head.status);
  }
  const actualSize = Number(head.headers.get("content-length"));
  const actualType = head.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  const expectedMax = contentType.startsWith("image/")
    ? CATALOG_MEDIA_LIMITS.image
    : CATALOG_MEDIA_LIMITS.video;
  if (
    !Number.isSafeInteger(actualSize) ||
    actualSize < 1 ||
    actualSize !== expectedSize ||
    actualSize > expectedMax ||
    !Number.isSafeInteger(Number(bucket.file_size_limit)) ||
    actualSize > Number(bucket.file_size_limit) ||
    actualType !== contentType
  ) {
    throw new Error("The uploaded file size or content type does not match the declared media.");
  }

  const ranged = await fetch(endpoint, {
    method: "GET",
    headers: { ...headers, range: "bytes=0-15" },
  });
  if (!ranged.ok) {
    throw new StorageRequestError(`The uploaded file signature could not be checked (${ranged.status}).`, ranged.status);
  }
  const reader = ranged.body?.getReader();
  if (!reader) throw new Error("Supabase Storage returned no file data to verify.");
  const prefix: number[] = [];
  try {
    while (prefix.length < 16) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const byte of value) {
        prefix.push(byte);
        if (prefix.length === 16) break;
      }
    }
  } finally {
    await reader.cancel();
  }
  if (!verifyCatalogMediaSignature(contentType, Uint8Array.from(prefix))) {
    throw new Error("The uploaded file contents do not match the selected image or video type.");
  }
}

export async function promoteStagedCatalogMedia(
  sourcePath: string,
  destinationPath: string,
  contentType: CatalogMediaType,
  byteSize: number,
): Promise<void> {
  await assertBucket(CATALOG_MEDIA_STAGING_BUCKET, false);
  await assertBucket(CATALOG_MEDIA_BUCKET, true);
  try {
    await storageJson<{ Key?: string }>("/object/copy", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        bucketId: CATALOG_MEDIA_STAGING_BUCKET,
        sourceKey: sourcePath,
        destinationKey: destinationPath,
        destinationBucket: CATALOG_MEDIA_BUCKET,
      }),
    });
  } catch (cause) {
    if (!(cause instanceof StorageRequestError) || ![400, 409].includes(cause.status)) {
      throw cause;
    }
    const existing = await getObjectMetadata(CATALOG_MEDIA_BUCKET, destinationPath);
    if (existing.size !== byteSize || existing.contentType !== contentType) throw cause;
  }
}

export async function deleteCatalogMediaObject(bucketId: string, path: string): Promise<void> {
  try {
    await storageJson(`/object/${encodeURIComponent(bucketId)}`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prefixes: [path] }),
    });
  } catch (cause) {
    if (cause instanceof StorageRequestError && cause.status === 404) return;
    throw cause;
  }
}

export function publicCatalogMediaUrl(path: string): string {
  const { projectUrl } = storageConfig();
  const encodedPath = objectPath(path);
  return `${projectUrl}/storage/v1/object/public/${encodeURIComponent(CATALOG_MEDIA_BUCKET)}/${encodedPath}`;
}

async function getObjectMetadata(bucketId: string, path: string) {
  const { storageUrl, headers } = storageConfig();
  const response = await fetch(
    `${storageUrl}/object/${encodeURIComponent(bucketId)}/${objectPath(path)}`,
    { method: "HEAD", headers },
  );
  if (!response.ok) {
    throw new StorageRequestError(
      `The existing public media object could not be verified (${response.status}).`,
      response.status,
    );
  }
  return {
    size: Number(response.headers.get("content-length")),
    contentType: response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase(),
  };
}
