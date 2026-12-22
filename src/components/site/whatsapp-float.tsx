import { useLocation } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { useWebsiteContent } from "@/components/site/use-website-content";

export const RANDY_WHATSAPP_NUMBER = "254758567949";

function whatsappTemplate(
  pathname: string,
  templates: NonNullable<ReturnType<typeof useWebsiteContent>>["whatsappTemplates"] | undefined,
): string {
  if (pathname === "/quick-request") {
    return templates?.quickRequest ?? "Hello Randy Production, I’d like to request a quick service. Could you help confirm availability and the next steps?";
  }
  if (pathname === "/quote") {
    return templates?.quote ?? "Hello Randy Production, I’d like to discuss a larger event or production. Could you help with availability and a quotation?";
  }
  if (pathname === "/look") {
    return templates?.eventPlanner ?? "Hello Randy Production, I’ve been planning a room and would like your team to help with the production.";
  }
  if (pathname === "/match") {
    return templates?.match ?? "Hello Randy Production, I need help choosing the right production package. Could you guide me?";
  }
  if (pathname.startsWith("/cases/")) {
    return templates?.caseStudy ?? "Hello Randy Production, I’m interested in a project similar to the one I’m viewing. Could we discuss availability?";
  }
  if (pathname.startsWith("/events/")) {
    return templates?.eventInfo ?? "Hello Randy Production, I’d like more information about this upcoming event.";
  }
  if (pathname === "/work") {
    return templates?.portfolio ?? "Hello Randy Production, I’m viewing your work and would like to discuss a similar project.";
  }
  if (pathname === "/transparency") {
    return templates?.studioUpdates ?? "Hello Randy Production, I’m viewing Studio Updates and would like more information.";
  }
  return templates?.default ?? "Hello Randy Production, I’d like to discuss a production or event. Could you help with availability and next steps?";
}

export function WhatsAppFloat() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const websiteContent = useWebsiteContent();
  const isWorkspace = [
    "/admin",
    "/staff",
    "/studio",
    "/portal",
    "/login",
    "/book",
  ].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  if (isWorkspace) return null;

  const whatsappNumber = websiteContent?.whatsappNumber ?? RANDY_WHATSAPP_NUMBER;
  const href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappTemplate(pathname, websiteContent?.whatsappTemplates))}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Randy Production on WhatsApp"
      title="Chat with Randy Production"
      className="group fixed bottom-[5.25rem] right-4 z-[70] flex min-h-14 items-center gap-2 rounded-full bg-[#25D366] px-3.5 text-void shadow-[0_14px_38px_rgba(0,0,0,0.38)] outline-offset-4 transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white md:bottom-5 md:right-5 md:px-4"
    >
      <MessageCircle className="size-6 shrink-0" strokeWidth={2.2} aria-hidden="true" />
      <span className="hidden text-sm font-semibold sm:inline">WhatsApp</span>
    </a>
  );
}
