import { useMemo, useState, type FormEvent } from "react";
import {
  BookMarked,
  CheckCircle2,
  Eye,
  FileCheck2,
  Globe,
  Package,
  Palette,
  ReceiptText,
  ShieldAlert,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { formatINR } from "@/lib/erp-seed";
import {
  AUDIT_LOGS,
  INITIAL_EXPENSES,
  INITIAL_INVENTORY,
  type ExpenseEntry,
  type LeaveRequestItem,
} from "@/lib/erp-services-data";
import { useErp } from "@/lib/erp-store";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { cn } from "@/lib/utils";

export type AdminServiceId = "branding" | "academic" | "payroll" | "expenses" | "library" | "inventory" | "tc" | "cms" | "audit";

export function AdminMoreServices({
  activeService = "branding",
  onServiceChange,
  hideNav = false,
}: {
  activeService?: AdminServiceId;
  onServiceChange?: (id: AdminServiceId) => void;
  hideNav?: boolean;
}) {
  const {
    school,
    students,
    leaves: rawLeaves,
    resolveLeaveRequest,
    libraryBooks: rawLibraryBooks,
    reviewLibraryBookRequest,
    issueLibraryBook,
    returnLibraryBook,
    supportTickets: rawSupportTickets,
    updateSupportTicketStatus,
  } = useErp();
  const leaves = useMemo(() => (Array.isArray(rawLeaves) ? rawLeaves : []), [rawLeaves]);
  const books = useMemo(
    () => (Array.isArray(rawLibraryBooks) ? rawLibraryBooks : []),
    [rawLibraryBooks],
  );
  const pendingLibraryReviews = useMemo(
    () => books.filter((b) => Boolean(b.pendingAction)),
    [books],
  );
  const supportTickets = useMemo(
    () => (Array.isArray(rawSupportTickets) ? rawSupportTickets : []),
    [rawSupportTickets],
  );
  const [ticketReplyById, setTicketReplyById] = useState<Record<string, string>>({});
  const [localActive, setLocalActive] = useState<AdminServiceId>(activeService);
  const active = onServiceChange ? activeService : localActive;
  const setActive = (id: AdminServiceId) => {
    setLocalActive(id);
    onServiceChange?.(id);
  };
  const [leaveRoleFilter, setLeaveRoleFilter] = useState<"All" | "Faculty" | "Student">("All");
  const [leaveStatusFilter, setLeaveStatusFilter] = useState<"All" | "Pending" | "Approved" | "Rejected">("All");
  const [remarkById, setRemarkById] = useState<Record<string, string>>({});
  const [proofPreview, setProofPreview] = useState<LeaveRequestItem | null>(null);
  const [expenses, setExpenses] = useState<ExpenseEntry[]>(INITIAL_EXPENSES);
  const [inventory, setInventory] = useState(INITIAL_INVENTORY);
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [cmsHero, setCmsHero] = useState(`Welcome to ${school.name} — Admissions Open 2026–27`);
  const [tcStudent, setTcStudent] = useState(students[0]?.name ?? "Aditya Rao");

  const services: { id: AdminServiceId; label: string; icon: typeof Palette }[] = [
    { id: "branding", label: "White-Label", icon: Palette },
    { id: "academic", label: "Academic Setup", icon: BookMarked },
    { id: "payroll", label: "HR & Payroll", icon: Wallet },
    { id: "expenses", label: "Accounts & Dues", icon: ReceiptText },
    {
      id: "library",
      label: pendingLibraryReviews.length > 0 ? `Librarian (${pendingLibraryReviews.length})` : "Librarian Desk",
      icon: BookMarked,
    },
    { id: "inventory", label: "Inventory", icon: Package },
    { id: "tc", label: "TC & Hall Tickets", icon: FileCheck2 },
    { id: "cms", label: "Website CMS", icon: Globe },
    { id: "audit", label: "Audit & Backup", icon: ShieldAlert },
  ];

  const handleAddExpense = (e: FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expTitle.trim() || Number.isNaN(amt) || amt <= 0) return;
    setExpenses((p) => [{ id: `exp-${Date.now()}`, title: expTitle.trim(), category: "Utilities", amount: amt, date: "02 Dec 2026", type: "Expense" }, ...p]);
    setExpTitle("");
    setExpAmount("");
    toast.success("Expense recorded in ledger");
  };

  return (
    <div className="space-y-4">
      {!hideNav && (
        <div className="flex flex-wrap gap-2">
          {services.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActive(s.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors",
                  active === s.id ? "bg-primary text-primary-foreground" : "border border-border bg-surface text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {s.label}
              </button>
            );
          })}
        </div>
      )}

      {active === "branding" && (
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
          <h3 className="font-display text-base font-bold">Tenant White-Label Configuration</h3>
          <div className="grid gap-3 sm:grid-cols-2 text-sm">
            <div className="rounded-xl bg-secondary/60 p-3"><p className="text-xs text-muted-foreground">School Name</p><p className="font-bold">{school.name}</p></div>
            <div className="rounded-xl bg-secondary/60 p-3"><p className="text-xs text-muted-foreground">School Code & Subdomain</p><p className="font-bold">{school.code} • {school.shortName.toLowerCase()}.merlinflow.com</p></div>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["merlin", "oakridge", "sunrise"] as const).map((t) => (
              <Button
                key={t}
                size="sm"
                variant="outline"
                onClick={() => {
                  document.documentElement.setAttribute("data-school-theme", t);
                  toast.success(`Live theme switched to ${t}`);
                }}
              >
                Preview {t} theme
              </Button>
            ))}
          </div>
        </div>
      )}

      {active === "academic" && (
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold">Academic Year, Classes & Promotion Setup</h3>
            <Button size="sm" onClick={() => toast.success("Grade promotion rules saved for AY 2026–27")}>
              Save Promotion Rules
            </Button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3 text-sm">
            <div className="rounded-xl bg-kpi-sky p-3"><p className="text-xs text-muted-foreground">Grades Active</p><p className="font-bold">Nursery – Class X</p></div>
            <div className="rounded-xl bg-kpi-mint p-3"><p className="text-xs text-muted-foreground">Total Sections</p><p className="font-bold">34 Sections (A, B, C)</p></div>
            <div className="rounded-xl bg-kpi-lavender p-3"><p className="text-xs text-muted-foreground">Passing Criteria</p><p className="font-bold">35% + 75% Attendance</p></div>
          </div>
        </div>
      )}

      {active === "payroll" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-2">
            <h3 className="font-display text-base font-bold">Monthly Payroll Summary</h3>
            <p className="font-display text-2xl font-bold text-primary">₹18,60,000</p>
            <p className="text-xs text-muted-foreground">186 Staff • Nov 2026 Salary Disbursed</p>
            <Button size="sm" onClick={() => toast.success("All 186 payslips generated & emailed")}>Generate Monthly Payslips</Button>
          </div>
          {proofPreview && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Supporting Proof - ${proofPreview.applicant}`}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
            >
              <div className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <p className="truncate text-sm font-bold">
                    {proofPreview.applicant} — {proofPreview.proofName ?? "Supporting Proof"}
                  </p>
                  <Button type="button" variant="outline" size="sm" onClick={() => setProofPreview(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex-1 overflow-auto p-4">
                  {proofPreview.proofUrl?.startsWith("data:image/") ? (
                    <img src={proofPreview.proofUrl} alt={proofPreview.proofName ?? "Proof"} className="max-h-[55vh] w-full rounded-xl object-contain" />
                  ) : proofPreview.proofUrl ? (
                    <iframe title={proofPreview.proofName ?? "Proof"} src={proofPreview.proofUrl} className="h-[50vh] w-full rounded-xl border border-border bg-white" />
                  ) : (
                    <p className="text-xs text-muted-foreground">File attached: {proofPreview.proofName}</p>
                  )}
                </div>
              </div>
            </div>
          )}
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">Approving Authority — Leave Approvals</h3>
                <p className="text-[11px] text-muted-foreground">
                  Review faculty &amp; student applications, proofs, and maintain complete approval history.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <select
                  aria-label="Filter leaves by role"
                  value={leaveRoleFilter}
                  onChange={(e) => setLeaveRoleFilter(e.target.value as "All" | "Faculty" | "Student")}
                  className="h-8 rounded-lg border border-input bg-background px-2 text-xs font-semibold"
                >
                  <option value="All">All Roles</option>
                  <option value="Faculty">Faculty</option>
                  <option value="Student">Student</option>
                </select>
                <select
                  aria-label="Filter leaves by status"
                  value={leaveStatusFilter}
                  onChange={(e) => setLeaveStatusFilter(e.target.value as "All" | "Pending" | "Approved" | "Rejected")}
                  className="h-8 rounded-lg border border-input bg-background px-2 text-xs font-semibold"
                >
                  <option value="All">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </div>
            <div className="space-y-2.5">
              {leaves
                .filter((l) => (leaveRoleFilter === "All" || l.role === leaveRoleFilter) && (leaveStatusFilter === "All" || l.status === leaveStatusFilter))
                .map((l) => (
                  <div key={l.id} className="rounded-xl border border-border p-3 text-sm space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">
                          {l.applicant} ({l.role}
                          {l.empId ? ` • ${l.empId}` : l.className ? ` • ${l.className}` : ""})
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {l.type} • {l.fromDate} → {l.toDate}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-bold",
                          l.status === "Approved"
                            ? "bg-kpi-mint text-status-present"
                            : l.status === "Rejected"
                              ? "bg-destructive/10 text-destructive"
                              : "bg-kpi-peach text-brand-gold",
                        )}
                      >
                        {l.status}
                      </span>
                    </div>
                    <p className="text-xs font-medium">{l.reason}</p>
                    {l.details && <p className="text-[11px] text-muted-foreground">{l.details}</p>}
                    {l.proofName && (
                      <Button type="button" variant="outline" size="sm" className="h-7 rounded-lg px-2 text-[11px]" onClick={() => setProofPreview(l)}>
                        <Eye className="mr-1 h-3 w-3" /> View Proof ({l.proofName})
                      </Button>
                    )}
                    {l.status === "Pending" ? (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center pt-1">
                        <Input
                          aria-label={`Admin remark for ${l.applicant}`}
                          value={remarkById[l.id] ?? ""}
                          onChange={(e) => setRemarkById((prev) => ({ ...prev, [l.id]: e.target.value }))}
                          placeholder="Approval / rejection remark (optional)..."
                          className="h-8 flex-1 text-xs"
                        />
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="border-destructive/40 text-destructive hover:bg-destructive/10"
                            onClick={() => {
                              const remark = remarkById[l.id]?.trim() || "Rejected by Principal / School Admin.";
                              resolveLeaveRequest(l.id, "Rejected", remark, "Principal / School Admin");
                              toast.info(`Rejected leave for ${l.applicant}`);
                            }}
                          >
                            <XCircle className="mr-1 h-3.5 w-3.5" /> Reject
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              const remark = remarkById[l.id]?.trim() || "Approved by Principal / School Admin.";
                              resolveLeaveRequest(l.id, "Approved", remark, "Principal / School Admin");
                              toast.success(`Approved leave for ${l.applicant}`);
                            }}
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Approve
                          </Button>
                        </div>
                      </div>
                    ) : (
                      (l.reviewedAt || l.reviewRemark) && (
                        <p className="rounded-lg bg-secondary/50 px-2.5 py-1 text-[11px] text-muted-foreground">
                          {l.status} {l.reviewedAt ? `on ${l.reviewedAt}` : ""}
                          {l.reviewedBy ? ` by ${l.reviewedBy}` : ""}
                          {l.reviewRemark ? ` — ${l.reviewRemark}` : ""}
                        </p>
                      )
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {active === "expenses" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={handleAddExpense} className="rounded-2xl border border-border bg-surface p-5 space-y-3">
            <h3 className="font-display text-base font-bold">Record Daily Expense</h3>
            <Input aria-label="Expense description" value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Expense description" required />
            <Input aria-label="Expense amount in rupees" type="number" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Amount (₹)" required />
            <Button type="submit" className="w-full rounded-xl">Add to Accounts Ledger</Button>
          </form>
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Expense Ledger & Dues</h3>
              <Button size="sm" variant="outline" onClick={() => toast.success("WhatsApp fee reminders queued for pending dues")}>Remind Defaulters</Button>
            </div>
            {expenses.map((e) => (
              <div key={e.id} className="flex justify-between rounded-xl border border-border p-3 text-sm">
                <div><p className="font-semibold">{e.title}</p><p className="text-xs text-muted-foreground">{e.category} • {e.date}</p></div>
                <span className="font-bold text-destructive">{formatINR(e.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {active === "library" && (
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-2.5">
          <h3 className="font-display text-base font-bold">Library Catalog &amp; Issue Desk</h3>
          {books.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
              <div>
                <p className="font-semibold">{b.title}</p>
                <p className="text-xs text-muted-foreground">
                  ISBN {b.isbn} • {b.issuedTo ? `Issued to ${b.issuedTo}` : "In Shelf"}
                </p>
                {b.pendingAction && (
                  <p className="text-xs font-semibold text-primary">
                    {b.pendingAction === "take"
                      ? `Request: Take Book by ${b.requestedBy} (Due ${b.requestedDueDate})`
                      : `Request: Book Submitted by ${b.requestedBy}`}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {b.pendingAction ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        reviewLibraryBookRequest(b.id, "reject");
                        toast.info(`Rejected ${b.pendingAction} request for "${b.title}"`);
                      }}
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        const actionLabel = b.pendingAction === "take" ? "Take approved" : "Return accepted";
                        reviewLibraryBookRequest(b.id, "accept");
                        toast.success(`${actionLabel}: "${b.title}"`);
                      }}
                    >
                      {b.pendingAction === "take" ? "Accept Take" : "Accept Return"}
                    </Button>
                  </>
                ) : (
                  <>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", b.fine > 0 ? "bg-destructive/10 text-destructive" : "bg-kpi-mint text-status-present")}>
                      {b.fine > 0 ? `Fine ₹${b.fine}` : b.status}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (b.status === "Issued") {
                          returnLibraryBook(b.id);
                          toast.success(`Returned "${b.title}"`);
                        } else {
                          const defaultStu = students[0];
                          if (!defaultStu) return;
                          issueLibraryBook(b.id, defaultStu.id, "16 Dec 2026");
                          toast.success(`Issued "${b.title}" to ${defaultStu.name}`);
                        }
                      }}
                    >
                      {b.status === "Issued" ? "Return" : "Issue"}
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {active === "inventory" && (
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-2.5">
          <h3 className="font-display text-base font-bold">Campus Inventory & Assets</h3>
          {inventory.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
              <div><p className="font-semibold">{item.name}</p><p className="text-xs text-muted-foreground">{item.category}</p></div>
              <div className="flex items-center gap-2">
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", item.stock < item.minStock ? "bg-destructive/10 text-destructive" : "bg-kpi-mint text-status-present")}>
                  {item.stock} {item.unit} {item.stock < item.minStock ? "(Low)" : ""}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setInventory((prev) => prev.map((x) => (x.id === item.id ? { ...x, stock: x.stock + 10 } : x)));
                    toast.success(`Restocked +10 ${item.unit} of ${item.name}`);
                  }}
                >
                  +10 Restock
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {active === "tc" && (
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-3 max-w-lg">
          <h3 className="font-display text-base font-bold">Transfer Certificate (TC) & Hall Tickets</h3>
          <select aria-label="Select student for Transfer Certificate" value={tcStudent} onChange={(e) => setTcStudent(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            {students.map((s) => <option key={s.id} value={s.name}>{s.name} ({s.className})</option>)}
          </select>
          <div className="flex gap-2">
            <Button onClick={() => { toast.success(`Transfer Certificate generated for ${tcStudent}`); window.print(); }}>Generate TC PDF</Button>
            <Button variant="outline" onClick={() => toast.success("Batch Hall Tickets exported for Class X")}>Batch Hall Tickets</Button>
          </div>
        </div>
      )}

      {active === "cms" && (
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-3 max-w-xl">
          <h3 className="font-display text-base font-bold">Public School Website CMS</h3>
          <Input aria-label="Public website headline" value={cmsHero} onChange={(e) => setCmsHero(e.target.value)} />
          <Button onClick={() => toast.success("Public school website updated!")}>Publish Website Changes</Button>
        </div>
      )}

      {active === "audit" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Security Audit Logs &amp; Daily Backups</h3>
              <Button size="sm" variant="outline" onClick={() => toast.success("Encrypted database backup snapshot triggered")}>Backup Now</Button>
            </div>
            {AUDIT_LOGS.map((log) => (
              <div key={log.id} className="flex justify-between rounded-xl border border-border p-3 text-xs">
                <div><p className="font-semibold text-sm">{log.action}</p><p className="text-muted-foreground">{log.actor} • IP {log.ip}</p></div>
                <span className="text-muted-foreground">{log.time}</span>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
            <h3 className="font-display text-base font-bold">Faculty Help &amp; Support Tickets ({supportTickets.length})</h3>
            <div className="space-y-2.5">
              {supportTickets.map((t) => (
                <div key={t.id} className="rounded-xl border border-border p-3 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-sm">
                      {t.ticketNo} • {t.subject}
                    </p>
                    <span className="rounded-full bg-kpi-sky px-2.5 py-0.5 text-[11px] font-bold text-primary">
                      {t.status}
                    </span>
                  </div>
                  <p className="text-muted-foreground">
                    {t.facultyName} • {t.category} • Priority: {t.priority} • {t.createdAt}
                  </p>
                  <p>{t.description}</p>
                  {t.status !== "Resolved" && (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Input
                        aria-label={`Support reply for ${t.ticketNo}`}
                        value={ticketReplyById[t.id] ?? ""}
                        onChange={(e) => setTicketReplyById((p) => ({ ...p, [t.id]: e.target.value }))}
                        placeholder="Administration response..."
                        className="h-8 flex-1 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          updateSupportTicketStatus(
                            t.id,
                            "Resolved",
                            ticketReplyById[t.id] || "Resolved by School Administration.",
                          );
                          toast.success(`Resolved ${t.ticketNo}`);
                        }}
                      >
                        Mark Resolved
                      </Button>
                    </div>
                  )}
                  {t.adminResponse && (
                    <p className="rounded-lg bg-kpi-mint/50 px-2.5 py-1 text-status-present">
                      Response: {t.adminResponse}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}