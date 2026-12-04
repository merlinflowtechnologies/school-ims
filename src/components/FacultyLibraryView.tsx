import { useMemo, useState, type FormEvent } from "react";
import { BookMarked, BookOpen, Lock, Plus, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useErp } from "@/lib/erp-store";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export function FacultyLibraryView() {
  const {
    facultyAccess,
    students,
    libraryBooks: rawBooks,
    issueLibraryBook,
    returnLibraryBook,
    updateBookFine,
    addLibraryBook,
  } = useErp();

  const books = useMemo(() => (Array.isArray(rawBooks) ? rawBooks : []), [rawBooks]);

  const assignedClass = facultyAccess.isClassTeacher ? facultyAccess.classTeacherOf : null;

  const classStudents = useMemo(
    () =>
      assignedClass
        ? students.filter((s) => s.className === assignedClass).sort((a, b) => a.rollNo - b.rollNo)
        : [],
    [assignedClass, students],
  );

  const availableBooks = useMemo(() => books.filter((b) => b.status === "Available"), [books]);

  const classIssuedBooks = useMemo(
    () =>
      books.filter(
        (b) =>
          b.status === "Issued" &&
          assignedClass &&
          (b.issuedClassName === assignedClass ||
            classStudents.some((s) => s.id === b.issuedToStudentId || s.name === b.issuedTo)),
      ),
    [assignedClass, books, classStudents],
  );

  const [selectedBookId, setSelectedBookId] = useState<string>("");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("2026-12-20");

  // Add catalog book state
  const [newTitle, setNewTitle] = useState("");
  const [newAuthor, setNewAuthor] = useState("");
  const [newIsbn, setNewIsbn] = useState("");

  // Filters
  const [filterMode, setFilterMode] = useState<"ClassIssued" | "Available" | "All">("ClassIssued");
  const [searchQuery, setSearchQuery] = useState("");

  if (!assignedClass) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 text-center space-y-2">
        <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
        <h2 className="font-display text-base font-bold">Class Teacher Assignment Required</h2>
        <p className="mx-auto max-w-md text-xs text-muted-foreground">
          Library Management is restricted to faculty members assigned as Class Teachers.
        </p>
      </div>
    );
  }

  const effectiveBookId =
    availableBooks.find((b) => b.id === selectedBookId)?.id ?? availableBooks[0]?.id ?? "";
  const effectiveStudentId =
    classStudents.find((s) => s.id === selectedStudentId)?.id ?? classStudents[0]?.id ?? "";

  const totalFines = classIssuedBooks.reduce((sum, b) => sum + b.fine, 0);

  const displayedBooks = (
    filterMode === "ClassIssued"
      ? classIssuedBooks
      : filterMode === "Available"
        ? availableBooks
        : books.filter(
            (b) =>
              b.status === "Available" ||
              b.issuedClassName === assignedClass ||
              classStudents.some((s) => s.id === b.issuedToStudentId || s.name === b.issuedTo),
          )
  ).filter((b) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      (b.issuedTo ?? "").toLowerCase().includes(q)
    );
  });

  const handleIssue = (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveBookId || !effectiveStudentId) {
      toast.error("Select an available book and student first.");
      return;
    }
    const book = availableBooks.find((b) => b.id === effectiveBookId);
    const stu = classStudents.find((s) => s.id === effectiveStudentId);
    issueLibraryBook(effectiveBookId, effectiveStudentId, dueDate);
    toast.success(`Issued "${book?.title ?? "Book"}" to ${stu?.name ?? "student"}`);
  };

  const handleAddBook = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newAuthor.trim() || !newIsbn.trim()) return;
    addLibraryBook({
      title: newTitle.trim(),
      author: newAuthor.trim(),
      isbn: newIsbn.trim(),
      category: "Class Reference",
    });
    setNewTitle("");
    setNewAuthor("");
    setNewIsbn("");
    toast.success(`Added "${newTitle.trim()}" to class library catalog`);
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* Header & Class KPIs */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <BookMarked className="h-5 w-5 text-primary" /> Library Management — {assignedClass}
            </h2>
            <p className="text-xs text-muted-foreground">
              Manage book issues, returns, and overdue fines for students in {assignedClass}.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint px-3 py-1 text-[11px] font-bold text-status-present">
            <ShieldCheck className="h-3.5 w-3.5" /> Class Teacher Only
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-kpi-sky p-2.5">
            <p className="text-[11px] text-muted-foreground">Issued ({assignedClass})</p>
            <p className="font-display text-lg font-extrabold text-primary">
              {classIssuedBooks.length}
            </p>
          </div>
          <div className="rounded-xl bg-kpi-mint p-2.5">
            <p className="text-[11px] text-muted-foreground">Available Books</p>
            <p className="font-display text-lg font-extrabold text-status-present">
              {availableBooks.length}
            </p>
          </div>
          <div className="rounded-xl bg-kpi-peach p-2.5">
            <p className="text-[11px] text-muted-foreground">Pending Fines</p>
            <p className="font-display text-lg font-extrabold text-destructive">₹{totalFines}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
        {/* Left: Issue Book + Quick Catalog Add */}
        <div className="space-y-4 min-w-0">
          <form
            onSubmit={handleIssue}
            className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
          >
            <h3 className="font-display text-base font-bold flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-primary" /> Issue Book to {assignedClass} Student
            </h3>

            <div>
              <label htmlFor="lib-student" className="mb-1 block text-xs font-semibold">
                Student ({assignedClass})
              </label>
              <select
                id="lib-student"
                aria-label="Select class student"
                value={effectiveStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="flex h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                {classStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (Roll #{s.rollNo})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lib-book" className="mb-1 block text-xs font-semibold">
                Available Book
              </label>
              <select
                id="lib-book"
                aria-label="Select available book"
                value={effectiveBookId}
                onChange={(e) => setSelectedBookId(e.target.value)}
                className="flex h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                {availableBooks.length === 0 ? (
                  <option value="">No available books right now</option>
                ) : (
                  availableBooks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} — {b.author}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="lib-due" className="mb-1 block text-xs font-semibold">
                Return Due Date
              </label>
              <Input
                id="lib-due"
                aria-label="Library return due date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </div>

            <Button
              type="submit"
              disabled={availableBooks.length === 0}
              className="w-full rounded-xl"
            >
              Issue Library Book
            </Button>
          </form>

          <form
            onSubmit={handleAddBook}
            className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-2.5"
          >
            <h3 className="font-display text-sm font-bold flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-primary" /> Add Book to Catalog
            </h3>
            <Input
              aria-label="New book title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Book title..."
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                aria-label="Book author"
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder="Author..."
                required
              />
              <Input
                aria-label="Book ISBN"
                value={newIsbn}
                onChange={(e) => setNewIsbn(e.target.value)}
                placeholder="ISBN..."
                required
              />
            </div>
            <Button type="submit" size="sm" variant="outline" className="w-full">
              Add Book
            </Button>
          </form>
        </div>

        {/* Right: Class Library Records & Return / Fine Management */}
        <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold">
              Class Records ({displayedBooks.length})
            </h3>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: "ClassIssued", label: `${assignedClass} Issued` },
                  { id: "Available", label: "Available" },
                  { id: "All", label: "All" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFilterMode(m.id)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    filterMode === m.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary/70 text-muted-foreground hover:bg-secondary",
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search class library records"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, book, or author..."
              className="h-9 pl-8 text-xs"
            />
          </div>

          <div className="space-y-2.5">
            {displayedBooks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                No library records match the current view.
              </div>
            ) : (
              displayedBooks.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-border bg-background/60 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold">{b.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {b.author} • ISBN {b.isbn}
                      </p>
                      {b.status === "Issued" && (
                        <p className="text-[11px] font-medium text-primary">
                          Issued to: {b.issuedTo} ({b.issuedClassName ?? assignedClass}) • Due{" "}
                          {b.dueDate}
                        </p>
                      )}
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        b.status === "Available"
                          ? "bg-kpi-mint text-status-present"
                          : b.fine > 0
                            ? "bg-destructive/10 text-destructive"
                            : "bg-kpi-peach text-brand-gold",
                      )}
                    >
                      {b.status === "Available"
                        ? "Available"
                        : b.fine > 0
                          ? `Overdue • Fine ₹${b.fine}`
                          : "Issued"}
                    </span>
                  </div>

                  {b.status === "Issued" && (
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          returnLibraryBook(b.id);
                          toast.success(`Marked "${b.title}" as returned`);
                        }}
                      >
                        <RotateCcw className="mr-1 h-3.5 w-3.5" /> Mark Returned
                      </Button>
                      {b.fine > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            updateBookFine(b.id, 0);
                            toast.info(`Waived fine on "${b.title}"`);
                          }}
                        >
                          Waive Fine
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            updateBookFine(b.id, b.fine + 20);
                            toast.info(`Recorded ₹20 late fee on "${b.title}"`);
                          }}
                        >
                          Add Late Fee (₹20)
                        </Button>
                      )}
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
