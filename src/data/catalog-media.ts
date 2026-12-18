export const CATALOG_MEDIA_BUCKET = "randy-production-media";

const supabaseUrl =
  import.meta.env?.VITE_SUPABASE_URL ??
  (typeof process !== "undefined" ? process.env.SUPABASE_URL : undefined);

export function catalogMediaUrl(objectPath: string): string {
  if (!supabaseUrl?.trim()) {
    throw new Error("SUPABASE_URL is required to serve catalog media from Supabase Storage.");
  }

  const path = objectPath.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${CATALOG_MEDIA_BUCKET}/${path}`;
}
