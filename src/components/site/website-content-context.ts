import { createContext } from "react";
import type { HomepageContent } from "@/lib/homepage-content";

export const WebsiteContentContext = createContext<HomepageContent | null>(null);
