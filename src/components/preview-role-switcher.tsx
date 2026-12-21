import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";

type PreviewRole = "admin" | "staff" | "client";

const ROLES: { role: PreviewRole; label: string; path: string }[] = [
  { role: "admin", label: "Admin", path: "/admin" },
  { role: "staff", label: "Staff", path: "/staff" },
  { role: "client", label: "Client", path: "/portal" },
];

export function PreviewRoleSwitcher() {
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const fixtureMode = import.meta.env.VITE_RANDY_PREVIEW_FIXTURES === "true";
  const [role, setRole] = useState<PreviewRole>(
    import.meta.env.VITE_RANDY_PREVIEW_ROLE === "staff"
      ? "staff"
      : import.meta.env.VITE_RANDY_PREVIEW_ROLE === "client"
        ? "client"
        : "admin",
  );

  useEffect(() => {
    if (!fixtureMode) return;
    const active =
      pathname.startsWith("/admin")
        ? "admin"
        : pathname.startsWith("/staff") || pathname.startsWith("/studio")
          ? "staff"
          : pathname.startsWith("/portal")
            ? "client"
            : role;
    setRole(active);
  }, [fixtureMode, pathname, role]);

  if (!fixtureMode) return null;

  return (
    <div
      role="group"
      aria-label="Preview dashboard role"
      className="fixed bottom-3 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-1 rounded-full border border-amber-200/25 bg-ink/95 p-1 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-xl"
    >
      {ROLES.map((item) => (
        <button
          key={item.role}
          type="button"
          aria-pressed={role === item.role}
          onClick={() => {
            setRole(item.role);
            void navigate({ to: item.path });
          }}
          className={`min-h-11 rounded-full px-3 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors ${
            role === item.role
              ? "bg-amber-200 text-void"
              : "text-mist hover:bg-paper/5 hover:text-paper"
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
