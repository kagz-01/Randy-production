import { useEffect, useState, type ReactNode } from "react";
import { homepageContentSchema } from "@/lib/homepage-content";
import type { HomepageContent } from "@/lib/homepage-content";
import { WebsiteContentContext } from "@/components/site/website-content-context";

export function WebsiteContentProvider({
  children,
  initialContent,
}: {
  children: ReactNode;
  initialContent: HomepageContent | null;
}) {
  const [content, setContent] = useState(initialContent);

  useEffect(() => {
    if (window.parent === window) return;
    const receivePreview = (event: MessageEvent<unknown>) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      if (!event.data || typeof event.data !== "object" || !("type" in event.data) || event.data.type !== "randy-homepage-preview" || !("content" in event.data)) return;
      const parsed = homepageContentSchema.safeParse(event.data.content);
      if (parsed.success) setContent(parsed.data);
    };
    window.addEventListener("message", receivePreview);
    return () => window.removeEventListener("message", receivePreview);
  }, []);

  useEffect(() => {
    if (!content) return;
    document.title = content.siteTitle;
    const setMeta = (selector: string, attribute: "name" | "property", key: string, value: string) => {
      let element = document.head.querySelector<HTMLMetaElement>(selector);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, key);
        document.head.append(element);
      }
      element.content = value;
    };
    setMeta('meta[name="description"]', "name", "description", content.siteDescription);
    setMeta('meta[property="og:title"]', "property", "og:title", content.siteTitle);
    setMeta('meta[property="og:description"]', "property", "og:description", content.siteDescription);
    if (content.socialImage) {
      setMeta('meta[property="og:image"]', "property", "og:image", content.socialImage);
      setMeta('meta[property="og:image:alt"]', "property", "og:image:alt", content.socialImageAlt);
      setMeta('meta[name="twitter:image"]', "name", "twitter:image", content.socialImage);
    } else {
      document.head.querySelector('meta[property="og:image"]')?.remove();
      document.head.querySelector('meta[property="og:image:alt"]')?.remove();
      document.head.querySelector('meta[name="twitter:image"]')?.remove();
    }
  }, [content]);

  return (
    <WebsiteContentContext.Provider value={content}>
      {children}
    </WebsiteContentContext.Provider>
  );
}
