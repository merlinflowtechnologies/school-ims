import { useMemo, useState, type FormEvent } from "react";
import { HelpCircle, LifeBuoy, Paperclip, Send, Upload, X } from "lucide-react";
import { toast } from "sonner";
import type { SupportTicket } from "@/lib/erp-services-data";
import { useErp } from "@/lib/erp-store";
import { readFileAsDataOrBlobUrl } from "@/lib/file-utils";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const CATEGORIES: SupportTicket["category"][] = [
  "Technical Issue",
  "Academic / ERP Query",
  "Payroll / HR Assistance",
  "Campus / Facility Support",
];

function getTicketBadge(status: SupportTicket["status"]) {
  if (status === "Resolved") return "bg-kpi-mint text-status-present";
  if (status === "In Progress") return "bg-kpi-sky text-primary";
  return "bg-kpi-peach text-brand-gold";
}

export function FacultyHelpSupportView() {
  const { facultyAccess, supportTickets: rawTickets, submitSupportTicket } = useErp();

  const tickets = useMemo(
    () =>
      (Array.isArray(rawTickets) ? rawTickets : []).filter(
        (t) => t.facultyId === facultyAccess.empId || t.facultyName === facultyAccess.facultyName,
      ),
    [facultyAccess.empId, facultyAccess.facultyName, rawTickets],
  );

  const [category, setCategory] = useState<SupportTicket["category"]>("Technical Issue");
  const [priority, setPriority] = useState<SupportTicket["priority"]>("Normal");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | SupportTicket["status"]>("All");

  const filteredTickets = useMemo(
    () => tickets.filter((t) => statusFilter === "All" || t.status === statusFilter),
    [statusFilter, tickets],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      toast.error("Please fill in the issue subject and details.");
      return;
    }
    submitSupportTicket({
      category,
      priority,
      subject: subject.trim(),
      description: description.trim(),
      ...(attachmentName ? { attachmentName } : {}),
      ...(attachmentUrl ? { attachmentUrl } : {}),
    });
    setSubject("");
    setDescription("");
    setAttachmentName("");
    setAttachmentUrl("");
    setPriority("Normal");
    toast.success("Support request raised to School Administration");
  };

  return (
    <div className="space-y-4 min-w-0">
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-primary" /> Help &amp; Support
            </h2>
            <p className="text-xs text-muted-foreground">
              Raise academic queries, report ERP/classroom technical issues, or request admin
              assistance.
            </p>
          </div>
          <span className="rounded-full bg-kpi-sky px-3 py-1 text-[11px] font-bold text-primary">
            IT Helpdesk • Ext. 204
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
        {/* Submit Query Form */}
        <form
          onSubmit={handleSubmit}
          className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
        >
          <h3 className="font-display text-base font-bold flex items-center gap-1.5">
            <HelpCircle className="h-4 w-4 text-primary" /> Raise Support Ticket
          </h3>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="sup-cat" className="mb-1 block text-xs font-semibold">
                Category
              </label>
              <select
                id="sup-cat"
                aria-label="Support Category"
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicket["category"])}
                className="flex h-9 w-full rounded-xl border border-input bg-background px-2 text-xs font-semibold"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sup-prio" className="mb-1 block text-xs font-semibold">
                Priority
              </label>
              <select
                id="sup-prio"
                aria-label="Support Priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as SupportTicket["priority"])}
                className="flex h-9 w-full rounded-xl border border-input bg-background px-2 text-xs font-semibold"
              >
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="sup-subject" className="mb-1 block text-xs font-semibold">
              Subject
            </label>
            <Input
              id="sup-subject"
              aria-label="Support Subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Projector HDMI cable issue / Biometric sync query..."
              required
            />
          </div>

          <div>
            <label htmlFor="sup-desc" className="mb-1 block text-xs font-semibold">
              Description
            </label>
            <textarea
              id="sup-desc"
              aria-label="Support Description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue or assistance needed..."
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              required
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="sup-file"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-3 py-1.5 text-xs font-semibold hover:bg-secondary"
            >
              <Upload className="h-3.5 w-3.5 text-primary" />
              {attachmentName ? "Change Screenshot / File" : "Attach Screenshot (Optional)"}
              <input
                id="sup-file"
                type="file"
                accept="image/*,.pdf"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  readFileAsDataOrBlobUrl(file, (info) => {
                    setAttachmentName(info.name);
                    setAttachmentUrl(info.url);
                  });
                }}
              />
            </label>
            {attachmentName && (
              <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint px-2.5 py-0.5 text-[11px] font-semibold text-status-present">
                <Paperclip className="h-3 w-3" /> {attachmentName}
                <button
                  type="button"
                  aria-label="Clear attachment"
                  onClick={() => {
                    setAttachmentName("");
                    setAttachmentUrl("");
                  }}
                >
                  <X className="h-3 w-3 text-destructive" />
                </button>
              </span>
            )}
          </div>

          <Button type="submit" className="w-full rounded-xl">
            <Send className="mr-1.5 h-4 w-4" /> Submit to Administration
          </Button>
        </form>

        {/* Ticket History */}
        <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold">
              My Support Tickets ({filteredTickets.length})
            </h3>
            <div className="flex flex-wrap gap-1">
              {(["All", "Open", "In Progress", "Resolved"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    statusFilter === st
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary/70 text-muted-foreground hover:bg-secondary",
                  )}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredTickets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                No support tickets under this status filter.
              </div>
            ) : (
              filteredTickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-border bg-background/60 p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold text-primary">
                        {t.ticketNo} • {t.category} • {t.priority} Priority
                      </p>
                      <h4 className="font-display text-sm font-bold">{t.subject}</h4>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        getTicketBadge(t.status),
                      )}
                    >
                      {t.status}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{t.description}</p>
                  <p className="text-[11px] text-muted-foreground">Raised: {t.createdAt}</p>
                  {t.attachmentName && (
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                      <Paperclip className="h-3 w-3" /> {t.attachmentName}
                    </p>
                  )}
                  {t.adminResponse && (
                    <div className="rounded-lg bg-kpi-mint/55 px-3 py-1.5 text-[11px] text-status-present">
                      <strong>Admin Response ({t.respondedAt ?? "Updated"}):</strong>{" "}
                      {t.adminResponse}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
