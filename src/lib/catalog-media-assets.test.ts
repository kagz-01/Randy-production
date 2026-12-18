import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CATALOG_MEDIA_LIMITS,
  catalogMediaAssetId,
  catalogMediaTypeDetails,
  isApprovedCatalogPublicMediaUrl,
  isCatalogMediaReference,
  validateCatalogMediaSize,
  verifyCatalogMediaSignature,
} from "./catalog-media-assets.ts";

process.env.SUPABASE_URL = "https://randy-test.supabase.co";

describe("catalog media assets", () => {
  it("accepts only supported image and video types within their size limits", () => {
    assert.equal(catalogMediaTypeDetails("image/webp").extension, "webp");
    assert.equal(validateCatalogMediaSize("video/mp4", CATALOG_MEDIA_LIMITS.video).kind, "video");
    assert.throws(
      () => validateCatalogMediaSize("image/svg+xml", 128),
      /Choose a JPEG, PNG, or WebP image/,
    );
    assert.throws(
      () => validateCatalogMediaSize("image/png", CATALOG_MEDIA_LIMITS.image + 1),
      /smaller than 20 MiB/,
    );
  });

  it("recognizes only UUID-scoped private asset references", () => {
    const assetId = "6aee9a31-e2d6-4d60-a823-288dce67b2fd";
    assert.equal(catalogMediaAssetId(`catalog-media://${assetId}`), assetId);
    assert.equal(isCatalogMediaReference(`catalog-media://${assetId}`), true);
    assert.equal(isCatalogMediaReference("catalog-media://not-an-id"), false);
  });

  it("only accepts public URLs from the configured catalog media bucket", () => {
    assert.equal(
      isApprovedCatalogPublicMediaUrl(
        "https://randy-test.supabase.co/storage/v1/object/public/randy-production-media/catalog/cover.webp",
      ),
      true,
    );
    assert.equal(
      isApprovedCatalogPublicMediaUrl("https://media.example.test/cover.webp"),
      false,
    );
    assert.equal(
      isApprovedCatalogPublicMediaUrl(
        "https://randy-test.supabase.co/storage/v1/object/public/other-bucket/cover.webp",
      ),
      false,
    );
  });

  it("checks media signatures instead of trusting browser-provided MIME types", () => {
    assert.equal(
      verifyCatalogMediaSignature("image/png", Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])),
      true,
    );
    assert.equal(
      verifyCatalogMediaSignature("image/png", Uint8Array.from([0x3c, 0x73, 0x76, 0x67])),
      false,
    );
    assert.equal(
      verifyCatalogMediaSignature("video/mp4", Uint8Array.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70])),
      true,
    );
  });
});
