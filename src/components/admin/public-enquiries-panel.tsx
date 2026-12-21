import { useEffect, useState } from "react";
import { Inbox, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  listPublicEnquiries,
  updatePublicEnquiryStatus,
  type PublicEnquiryRow,
} from "@/lib/server/studio";

const STATUS_OPTIONS: { value: PublicEnquiryRow["status"]; label: string }[] = [
  { value: "new", label: "New enquiry" },
  { value: "reviewed", label: "Reviewed" },
  { value: "availability_confirmed", label: "Availability confirmed" },
  { value: "quote_ready", label: "Quote handed to client" },
  { value: "cancelled", label: "Cancelled" },
  { value: "archived", label: "Archived" },
];

export function PublicEnquiriesPanel() {
  const [enquiries, setEnquiries] = useState<PublicEnquiryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [staffNotes, setStaffNotes] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setEnquiries(await listPublicEnquiries());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enquiries could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function updateStatus(enquiry: PublicEnquiryRow, status: PublicEnquiryRow["status"], staffNotes?: string) {
    setSavingId(enquiry.id);
    try {
      await updatePublicEnquiryStatus({ data: { enquiryId: enquiry.id, status, staffNotes } });
      await load();
      toast.success(
        status === "availability_confirmed"
          ? "Availability confirmed. The client can now claim the proposal after signing in."
          : "Enquiry status updated.",
      );
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "The enquiry could not be updated.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="space-y-5" aria-labelledby="public-enquiries-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-blue-2">Public enquiries</p>
          <h2 id="public-enquiries-heading" className="mt-2 font-sans text-2xl font-semibold">
            Event discussions
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-mist">
            Review anonymous requests first. Confirm availability before asking the client to create an account and claim the proposal.
          </p>
        </div>
        <Button type="button" variant="line" size="sm" className="min-h-11" disabled={loading} onClick={() => void load()}>
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-200">{error}</p>
      ) : null}

      {loading ? (
        <p role="status" className="text-sm text-mist">Loading enquiries…</p>
      ) : enquiries.length === 0 ? (
        <div className="rounded-xl border border-paper/10 bg-ink/60 p-8 text-center">
          <Inbox className="mx-auto size-6 text-mist" aria-hidden="true" />
          <p className="mt-3 font-medium text-paper">No open enquiries</p>
          <p className="mt-1 text-sm text-mist">New event discussions submitted from the website will appear here.</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {enquiries.map((enquiry) => (
            <li key={enquiry.id} className="rounded-xl border border-paper/10 bg-ink/60 p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-blue-2">
                    {enquiry.request_type === "quick_service"
                      ? `Quick service · ${enquiry.quick_service || "Simple request"}`
                      : `${enquiry.event_type} · ${enquiry.guests} guests`}
                  </p>
                  <h3 className="mt-2 font-serif text-xl text-paper">
                    {enquiry.title || `${enquiry.client_name}’s event`}
                  </h3>
                  <p className="mt-1 text-sm text-mist">
                    {enquiry.client_name}
                    {enquiry.email ? ` · ${enquiry.email}` : ""}
                    {enquiry.phone ? ` · ${enquiry.phone}` : ""}
                  </p>
                  <p className="mt-2 text-xs text-mist">
                    {enquiry.venue || "Venue to be confirmed"}
                    {enquiry.event_date ? ` · ${enquiry.event_date}` : ""}
                    {` · ${enquiry.services}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-mist">
                    {enquiry.request_type === "quick_service" ? "Request type" : "Planning estimate"}
                  </p>
                  <p className="mt-1 font-serif text-2xl text-paper">
                    {enquiry.request_type === "quick_service"
                      ? (enquiry.quick_service || "Quick")
                      : `KES ${enquiry.estimated_amount.toLocaleString("en-KE")}`}
                  </p>
                </div>
              </div>
              {enquiry.message ? (
                <p className="mt-4 whitespace-pre-wrap rounded-lg border border-paper/10 bg-void/40 p-3 text-sm leading-relaxed text-mist">
                  {enquiry.message}
                </p>
              ) : null}
              <label className="mt-4 grid gap-1.5 text-xs text-mist">
                Internal team note
                <textarea
                  value={staffNotes[enquiry.id] ?? enquiry.staff_notes ?? ""}
                  maxLength={4000}
                  onChange={(event) =>
                    setStaffNotes((current) => ({
                      ...current,
                      [enquiry.id]: event.target.value,
                    }))
                  }
                  placeholder="Availability, call-back details or next action"
                  className="min-h-20 resize-y rounded-lg border border-paper/10 bg-void/50 p-3 text-sm text-paper"
                />
              </label>
              <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-paper/10 pt-4">
                <label className="grid gap-1.5 text-xs text-mist">
                  Status
                  <select
                    value={enquiry.status}
                    disabled={savingId === enquiry.id || enquiry.status === "quote_ready" || enquiry.status === "archived"}
                    onChange={(event) =>
                      void updateStatus(
                        enquiry,
                        event.target.value as PublicEnquiryRow["status"],
                        staffNotes[enquiry.id] ?? enquiry.staff_notes ?? undefined,
                      )
                    }
                    className="min-h-11 min-w-52 rounded-lg border border-paper/15 bg-void px-3 text-sm text-paper"
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <p className="font-mono text-[10px] text-mist">{enquiry.id}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
