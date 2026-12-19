import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createCatalogMediaPreviewUrl,
  createCatalogMediaUploadUrl,
  deleteCatalogMediaObject,
  promoteStagedCatalogMedia,
  verifyStagedCatalogMedia,
} from "./catalog-storage.server.ts";

const originalUrl = process.env.SUPABASE_URL;
const originalSecret = process.env.SUPABASE_SECRET_KEY;
const originalFetch = globalThis.fetch;

async function withStorage(
  fetcher: typeof fetch,
  run: () => Promise<void>,
) {
  process.env.SUPABASE_URL = "https://randy-test.supabase.co";
  process.env.SUPABASE_SECRET_KEY = "test-server-secret";
  globalThis.fetch = fetcher;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = originalSecret;
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("private catalog storage", () => {
  it("creates a scoped upload URL only when the staging bucket is private", async () => {
    await withStorage(async (input, init) => {
      const url = new URL(String(input));
      assert.equal(init?.headers && new Headers(init.headers).get("apikey"), "test-server-secret");
      assert.equal(init?.headers && new Headers(init.headers).has("authorization"), false);
      if (url.pathname.endsWith("/bucket/randy-production-media-staging")) {
        return jsonResponse({
          id: "randy-production-media-staging",
          public: false,
          file_size_limit: 250 * 1024 * 1024,
        });
      }
      assert.match(url.pathname, /\/object\/upload\/sign\/randy-production-media-staging\//);
      assert.equal(init?.method, "POST");
      return jsonResponse({
        url: "/object/upload/sign/randy-production-media-staging/catalog-staging/asset.webp?token=short-lived",
      });
    }, async () => {
      const url = await createCatalogMediaUploadUrl("catalog-staging/asset.webp", 800);
      assert.equal(
        url,
        "https://randy-test.supabase.co/storage/v1/object/upload/sign/randy-production-media-staging/catalog-staging/asset.webp?token=short-lived",
      );
    });

    await withStorage(async () => jsonResponse({ public: true }), async () => {
      await assert.rejects(
        createCatalogMediaUploadUrl("catalog-staging/asset.webp", 800),
        /Configure the .* as private/,
      );
    });

    await withStorage(
      async () => jsonResponse({ public: false, file_size_limit: null }),
      async () => {
        await assert.rejects(
          createCatalogMediaUploadUrl("catalog-staging/asset.webp", 800),
          /Set a maximum file size/,
        );
      },
    );
  });

  it("checks stored size, MIME metadata, and the actual image signature", async () => {
    await withStorage(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/bucket/randy-production-media-staging")) {
        return jsonResponse({
          id: "randy-production-media-staging",
          public: false,
          file_size_limit: 250 * 1024 * 1024,
        });
      }
      if (init?.method === "HEAD") {
        return new Response(null, {
          status: 200,
          headers: { "content-length": "8", "content-type": "image/png" },
        });
      }
      assert.equal(new Headers(init?.headers).get("range"), "bytes=0-15");
      return new Response(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), {
        status: 206,
        headers: { "content-range": "bytes 0-7/8", "content-type": "image/png" },
      });
    }, async () => {
      await verifyStagedCatalogMedia(
        "catalog-staging/asset.png",
        "image/png",
        8,
      );
    });
  });

  it("creates short-lived private preview links and copies staged assets to the public bucket", async () => {
    await withStorage(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/bucket/randy-production-media-staging")) {
        return jsonResponse({ id: "randy-production-media-staging", public: false });
      }
      if (url.pathname.includes("/object/sign/")) {
        assert.deepEqual(JSON.parse(String(init?.body)), { expiresIn: 600 });
        return jsonResponse({
          signedURL: "/object/sign/randy-production-media-staging/catalog-staging/asset.webp?token=preview",
        });
      }
      if (url.pathname.endsWith("/bucket/randy-production-media")) {
        return jsonResponse({ id: "randy-production-media", public: true });
      }
      assert.equal(url.pathname, "/storage/v1/object/copy");
      assert.deepEqual(JSON.parse(String(init?.body)), {
        bucketId: "randy-production-media-staging",
        sourceKey: "catalog-staging/asset.webp",
        destinationKey: "catalog/asset.webp",
        destinationBucket: "randy-production-media",
      });
      return jsonResponse({ Key: "randy-production-media/catalog/asset.webp" });
    }, async () => {
      const preview = await createCatalogMediaPreviewUrl("catalog-staging/asset.webp");
      assert.equal(
        preview,
        "https://randy-test.supabase.co/storage/v1/object/sign/randy-production-media-staging/catalog-staging/asset.webp?token=preview",
      );
      await promoteStagedCatalogMedia(
        "catalog-staging/asset.webp",
        "catalog/asset.webp",
        "image/webp",
        800,
      );
    });
  });

  it("allows retryable object cleanup when an earlier attempt already removed an object", async () => {
    await withStorage(async (input, init) => {
      const url = new URL(String(input));
      assert.equal(url.pathname, "/storage/v1/object/randy-production-media-staging");
      assert.equal(init?.method, "DELETE");
      assert.deepEqual(JSON.parse(String(init?.body)), {
        prefixes: ["catalog-staging/asset.webp"],
      });
      return jsonResponse({ message: "Object not found" }, 404);
    }, async () => {
      await deleteCatalogMediaObject(
        "randy-production-media-staging",
        "catalog-staging/asset.webp",
      );
    });

    await withStorage(async () => jsonResponse({ message: "Storage unavailable" }, 503), async () => {
      await assert.rejects(
        deleteCatalogMediaObject("randy-production-media-staging", "catalog-staging/asset.webp"),
        /Supabase Storage request failed \(503\)/,
      );
    });
  });
});
