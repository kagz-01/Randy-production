import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, CalendarDays, MapPin } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteNav } from "@/components/site/nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { submitQuickServiceEnquiry } from "@/lib/server/studio";

export const Route = createFileRoute("/quick-request")({
  component: QuickRequestPage,
});

const QUICK_SERVICES = [
  "Photo shoot",
  "Video shoot",
  "Brand or promotional content",
  "Event decor",
  "Live sound",
  "Stage setup",
  "Styling",
  "Equipment booking",
  "Something else",
] as const;

type QuickService = (typeof QUICK_SERVICES)[number];

function localDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function QuickRequestPage() {
  const [service, setService] = useState<QuickService | null>(null);
  const [date, setDate] = useState("");
  const [location, setLocation] = useState("");
  const [message, setMessage] = useState("");
  const [customService, setCustomService] = useState("");
  const [clientName, setClientName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!service) {
      setError("Choose the service you need.");
      return;
    }
    if (service === "Something else" && !customService.trim()) {
      setError("Describe the service you need.");
      return;
    }
    if (!clientName.trim()) {
      setError("Add your name.");
      return;
    }
    if (!email.trim() && !phone.trim()) {
      setError("Add an email address or phone number.");
      return;
    }
    setBusy(true);
    try {
      const result = await submitQuickServiceEnquiry({
        data: {
          clientName: clientName.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          service,
          date: date || undefined,
          location: location.trim() || undefined,
          message: [
            service === "Something else" && customService.trim()
              ? `Custom service: ${customService.trim()}`
              : null,
            message.trim() || null,
          ].filter(Boolean).join("\n"),
        },
      });
      setReference(result.reference);
      toast.success("Your quick request was sent.");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "The request could not be sent.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-void text-paper">
      <SiteNav />
      <main className="shell pb-28 pt-28 md:max-w-3xl md:pt-36">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 text-xs uppercase tracking-[0.18em] text-mist hover:text-paper"
        >
          <span aria-hidden>←</span> Home
        </Link>

        <header className="mt-7 border-b border-paper/10 pb-7">
          <p className="eyebrow text-blue-2">Quick request · No account needed</p>
          <h1 className="mt-3 max-w-[13ch] text-4xl leading-[0.94] md:text-6xl">
            What can we help you do?
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-mist">
            Choose one service. Add only the details you know. We’ll confirm availability and next
            steps with you.
          </p>
          <Link
            to="/quote"
            className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm text-blue-2 underline-offset-4 hover:underline"
          >
            Planning a wedding or larger event instead?
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </header>

        {reference ? (
          <div role="status" className="mt-6 rounded-xl border border-emerald-300/20 bg-emerald-300/5 p-5">
            <p className="font-medium text-emerald-100">Quick request sent.</p>
            <p className="mt-2 text-sm leading-relaxed text-mist">
              Reference <span className="font-mono text-paper">{reference}</span>. The production
              team will respond using the contact details you provided.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/work">
                <Button variant="line" className="min-h-11">Browse the work</Button>
              </Link>
              <Link to="/quote">
                <Button variant="primary" className="min-h-11">Discuss a complex event</Button>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-7 space-y-8">
            <fieldset>
              <legend className="text-sm font-medium text-paper">Choose a service</legend>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {QUICK_SERVICES.map((option) => {
                  const active = service === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setService(option);
                        setError(null);
                      }}
                      className={`min-h-20 rounded-lg border px-3 py-3 text-left text-sm leading-snug transition-colors ${
                        active
                          ? "border-blue-2/60 bg-blue/10 text-paper"
                          : "border-paper/10 bg-paper/[0.025] text-mist hover:border-paper/25 hover:text-paper"
                      }`}
                    >
                      <span className="flex items-start justify-between gap-2">
                        {option}
                        {active ? <Check className="mt-0.5 size-4 shrink-0 text-blue-2" aria-hidden /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {service === "Something else" ? (
              <label className="grid gap-2 text-sm text-mist">
                Tell us what you need
                <Input
                  value={customService}
                  maxLength={200}
                  onChange={(event) => setCustomService(event.target.value)}
                  placeholder="Describe the service or request"
                  className="h-12"
                />
              </label>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm text-mist">
                <span className="flex items-center gap-2">
                  <CalendarDays className="size-4 text-blue-2" aria-hidden />
                  Preferred date
                </span>
                <Input
                  type="date"
                  min={localDateValue(new Date())}
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className="h-12"
                />
              </label>
              <label className="grid gap-2 text-sm text-mist">
                <span className="flex items-center gap-2">
                  <MapPin className="size-4 text-blue-2" aria-hidden />
                  Location or venue
                </span>
                <Input
                  value={location}
                  maxLength={240}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="Area or venue"
                  className="h-12"
                />
              </label>
            </div>

            <label className="grid gap-2 text-sm text-mist">
              Short brief
              <textarea
                value={message}
                maxLength={2000}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="What is the occasion, mood or expected result?"
                className="min-h-28 w-full resize-y rounded-md border border-paper/10 bg-void/60 p-4 text-sm text-paper outline-none placeholder:text-mist/80 focus:border-blue-2/60 focus:ring-2 focus:ring-blue/20"
              />
            </label>

            <div className="border-t border-paper/10 pt-7">
              <p className="text-sm font-medium text-paper">How should we reach you?</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2 text-sm text-mist">
                  Your name
                  <Input
                    value={clientName}
                    maxLength={200}
                    onChange={(event) => setClientName(event.target.value)}
                    placeholder="Name"
                    autoComplete="name"
                    className="h-12"
                  />
                </label>
                <label className="grid gap-2 text-sm text-mist">
                  Email address
                  <Input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="h-12"
                  />
                </label>
                <label className="grid gap-2 text-sm text-mist sm:col-span-2">
                  Phone number
                  <Input
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="+254 7XX XXX XXX"
                    autoComplete="tel"
                    className="h-12"
                  />
                </label>
              </div>
            </div>

            {error ? (
              <p role="alert" className="rounded-lg border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-200">
                {error}
              </p>
            ) : null}

            <div className="fixed inset-x-0 bottom-0 z-40 border-t border-paper/10 bg-void/95 px-4 py-3 backdrop-blur-xl sm:static sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
              <Button type="submit" className="min-h-12 w-full" disabled={busy}>
                {busy ? "Sending request…" : "Send quick request"}
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
