import { createFileRoute } from "@tanstack/react-router";
import { CatalogCms } from "@/components/admin/catalog-cms";

export const Route = createFileRoute("/admin/catalog")({
  component: CatalogCms,
});
