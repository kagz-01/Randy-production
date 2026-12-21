import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { ArrowLeft, Mail, Save, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SiteNav } from "@/components/site/nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getClientProfile, getMe, saveClientProfile } from "@/lib/server/studio";

export const Route = createFileRoute("/portal/profile")({ component: ClientProfile });

function ClientProfile() {
  const { user, isPending } = useCurrentUserState();
  const [role, setRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [roleRetry, setRoleRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [form, setForm] = useState({
    displayName: "",
    phone: "",
    organizationName: "",
    alternatePhone: "",
    preferredContact: "email" as "email" | "phone" | "whatsapp",
    billingAddress: "",
  });
  const userId = user?.id;
  const email = user?.isDevFallback
    ? "Not shown in presentation mode"
    : user?.primaryEmail || "Not provided";

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setRole(null);
    setError(null);
    getMe()
      .then((profile) => {
        if (active) setRole(profile.role);
      })
      .catch((cause) => {
        console.error("[client-profile] Could not verify workspace role", cause);
        if (active) setError("Your profile could not be verified. Please refresh and try again.");
      });

    return () => {
      active = false;
    };
  }, [roleRetry, userId]);

  useEffect(() => {
    if (!userId) return;
    if (user?.isDevFallback) {
      setForm((current) => ({
        ...current,
        displayName: current.displayName || "Randy Production",
      }));
      setProfileLoaded(true);
      return;
    }
    let active = true;
    getClientProfile()
      .then((profile) => {
        if (!active) return;
        setForm({
          displayName: profile.display_name || user.displayName || "",
          phone: profile.phone,
          organizationName: profile.organization_name,
          alternatePhone: profile.alternate_phone,
          preferredContact: profile.preferred_contact,
          billingAddress: profile.billing_address,
        });
        setProfileLoaded(true);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Your profile could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, [user, userId]);

  async function saveProfile() {
    setSaving(true);
    setError(null);
    try {
      await saveClientProfile({ data: form });
      toast.success("Profile saved.");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Profile could not be saved.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  if (isPending) {
    return (
      <div className="min-h-dvh bg-void">
        <SiteNav />
        <main className="shell pb-20 pt-28">
          <p role="status" className="text-sm text-mist">Checking your account…</p>
        </main>
      </div>
    );
  }
  if (!user) return <RedirectToSignIn />;
  if (!user.isDevFallback && (role === "staff" || role === "admin")) {
    return <Navigate to="/studio/profile" />;
  }

  return (
    <div className="min-h-dvh bg-void">
      <SiteNav />
      <main className="shell pb-20 pt-28">
        <Link
          to="/portal"
          className="inline-flex min-h-11 items-center gap-2 text-sm text-mist transition-colors hover:text-paper"
        >
          <ArrowLeft className="size-4" />
          Client workspace
        </Link>

        <header className="mt-7 border-b border-paper/10 pb-6">
          <p className="eyebrow">Client account</p>
          <h1 className="mt-2 text-4xl md:text-5xl">Your profile.</h1>
          <p className="mt-3 max-w-xl text-sm text-mist">
            The account details connected to your Randy Production workspace.
          </p>
        </header>

        {error ? (
          <div className="mt-6 max-w-xl">
            <p role="alert" className="text-sm text-red-300">{error}</p>
            <Button
              type="button"
              variant="line"
              className="mt-4 min-h-11"
              onClick={() => setRoleRetry((count) => count + 1)}
            >
              Try again
            </Button>
          </div>
        ) : role === null && !user.isDevFallback ? (
          <p className="mt-6 text-sm text-mist">Verifying your account…</p>
        ) : role && role !== "client" && !user.isDevFallback ? (
          <p role="alert" className="mt-6 max-w-xl text-sm text-red-300">
            Your account does not have client workspace access.
          </p>
        ) : (
          <section className="mt-7 max-w-3xl rounded-xl border border-paper/10 bg-ink/75 p-5 sm:p-7">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-full border border-paper/15 bg-paper/6 text-lg font-semibold text-paper">
                R
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-paper">
                  {form.displayName || (user?.isDevFallback ? "Randy Production" : "Not provided")}
                </p>
                <p className="mt-1 text-sm text-mist">Client account</p>
              </div>
            </div>

            <dl className="mt-6 grid gap-3 border-t border-paper/10 pt-5 sm:grid-cols-2">
              <div className="rounded-lg bg-paper/[0.035] p-4">
                <dt className="flex items-center gap-2 text-xs font-medium text-mist">
                  <UserRound className="size-4" />
                  Name
                </dt>
                <dd className="mt-2 wrap-break-word text-sm text-paper">
                  {form.displayName || (user?.isDevFallback ? "Randy Production" : "Not provided")}
                </dd>
              </div>
              <div className="rounded-lg bg-paper/[0.035] p-4">
                <dt className="flex items-center gap-2 text-xs font-medium text-mist">
                  <Mail className="size-4" />
                  Email
                </dt>
                <dd className="mt-2 break-all text-sm text-paper">{email}</dd>
              </div>
            </dl>

            {profileLoaded ? (
              <form
                className="mt-6 border-t border-paper/10 pt-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveProfile();
                }}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-sm text-mist">
                    Full name
                    <Input
                      required
                      maxLength={80}
                      autoComplete="name"
                      value={form.displayName}
                      onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))}
                      className="h-12"
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist">
                    Phone
                    <Input
                      type="tel"
                      maxLength={40}
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                      placeholder="+254 7XX XXX XXX"
                      className="h-12"
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist">
                    Organization or family name
                    <Input
                      maxLength={160}
                      value={form.organizationName}
                      onChange={(event) => setForm((current) => ({ ...current, organizationName: event.target.value }))}
                      placeholder="Company, family or group"
                      className="h-12"
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist">
                    Alternate phone
                    <Input
                      type="tel"
                      maxLength={40}
                      value={form.alternatePhone}
                      onChange={(event) => setForm((current) => ({ ...current, alternatePhone: event.target.value }))}
                      placeholder="Optional"
                      className="h-12"
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist">
                    Preferred contact
                    <select
                      value={form.preferredContact}
                      onChange={(event) => setForm((current) => ({
                        ...current,
                        preferredContact: event.target.value as typeof form.preferredContact,
                      }))}
                      className="min-h-12 rounded-md border border-paper/15 bg-void px-3 text-sm text-paper"
                    >
                      <option value="email">Email</option>
                      <option value="phone">Phone call</option>
                      <option value="whatsapp">WhatsApp</option>
                    </select>
                  </label>
                  <label className="grid gap-1.5 text-sm text-mist sm:col-span-2">
                    Billing address
                    <textarea
                      maxLength={500}
                      rows={3}
                      value={form.billingAddress}
                      onChange={(event) => setForm((current) => ({ ...current, billingAddress: event.target.value }))}
                      placeholder="Address used for invoices or documents"
                      className="w-full rounded-md border border-paper/10 bg-void/60 p-3 text-sm text-paper outline-none placeholder:text-mist/70 focus:border-blue-2/60 focus:ring-2 focus:ring-blue/20"
                    />
                  </label>
                </div>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button type="submit" className="min-h-11" disabled={saving}>
                    <Save className="size-4" aria-hidden="true" />
                    {saving ? "Saving…" : "Save profile"}
                  </Button>
                  <Link to="/portal">
                    <Button type="button" variant="line" className="min-h-11">
                      Back to your projects
                    </Button>
                  </Link>
                </div>
              </form>
            ) : (
              <p className="mt-5 text-sm text-mist">Loading editable profile fields…</p>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
