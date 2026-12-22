import { useContext } from "react";
import { WebsiteContentContext } from "@/components/site/website-content-context";

export function useWebsiteContent() {
  return useContext(WebsiteContentContext);
}
