import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Pencil, Send, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useErp } from "@/lib/erp-store";
import { cn } from "@/lib/utils";

export function FacultyMessagesView() {
  const { students, messages, sendStudentParentMessage, editFacultyMessage, deleteFacultyMessage } =
    useErp();

  const classOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))),
    [students],
  );

  const initialStudent = students[0];
  const [selectedClass, setSelectedClass] = useState<string>(initialStudent?.className ?? "");
  const [selectedStudentId, setSelectedStudentId] = useState<string>(initialStudent?.id ?? "");
  const [activeThreadId, setActiveThreadId] = useState<string | null>(messages[0]?.id ?? null);
  const [draftText, setDraftText] = useState("");

  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  const msgListRef = useRef<HTMLDivElement>(null);

  const filteredStudents = useMemo(
    () => students.filter((s) => !selectedClass || s.className === selectedClass),
    [selectedClass, students],
  );

  const selectedStudent = useMemo(
    () =>
      filteredStudents.find((s) => s.id === selectedStudentId) ??
      students.find((s) => s.id === selectedStudentId) ??
      filteredStudents[0],
    [filteredStudents, selectedStudentId, students],
  );

  const findThreadForStudent = (studentId: string) => {
    const stu = students.find((s) => s.id === studentId);
    return messages.find(
      (m) =>
        m.studentId === studentId ||
        (stu && m.studentName === stu.name && m.className === stu.className),
    );
  };

  const handleClassChange = (nextClass: string) => {
    setSelectedClass(nextClass);
    const firstInClass = students.find((s) => s.className === nextClass);
    if (firstInClass) {
      setSelectedStudentId(firstInClass.id);
      const thread = findThreadForStudent(firstInClass.id);
      setActiveThreadId(thread ? thread.id : null);
    } else {
      setSelectedStudentId("");
      setActiveThreadId(null);
    }
    setEditingMsgId(null);
  };

  const handleStudentChange = (nextStudentId: string) => {
    setSelectedStudentId(nextStudentId);
    const thread = findThreadForStudent(nextStudentId);
    setActiveThreadId(thread ? thread.id : null);
    setEditingMsgId(null);
  };

  const handleThreadSelect = (threadId: string) => {
    setActiveThreadId(threadId);
    setEditingMsgId(null);
    const thread = messages.find((m) => m.id === threadId);
    if (!thread) return;
    const stu = students.find(
      (s) =>
        s.id === thread.studentId ||
        (s.name === thread.studentName && s.className === thread.className),
    );
    if (stu) {
      setSelectedClass(stu.className);
      setSelectedStudentId(stu.id);
    }
  };

  const activeThread = useMemo(() => {
    if (activeThreadId) {
      return messages.find((m) => m.id === activeThreadId) ?? null;
    }
    if (selectedStudent) {
      return findThreadForStudent(selectedStudent.id) ?? null;
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeThreadId, messages, selectedStudent, students]);

  useEffect(() => {
    if (msgListRef.current) {
      msgListRef.current.scrollTop = msgListRef.current.scrollHeight;
    }
  }, [activeThread?.id, activeThread?.messages.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftText.trim();
    if (!clean || !selectedStudent) return;
    const threadId = sendStudentParentMessage(selectedStudent.id, clean);
    setActiveThreadId(threadId);
    setDraftText("");
    toast.success(`Message sent to ${selectedStudent.name}'s parent`);
  };

  const handleSaveEdit = (threadId: string, msgId: string) => {
    const clean = editingText.trim();
    if (!clean) return;
    editFacultyMessage(threadId, msgId, clean);
    setEditingMsgId(null);
    setEditingText("");
    toast.success("Message updated");
  };

  return (
    <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-4">
      {/* Compact Class & Student Selector */}
      <div className="order-1 min-w-0 rounded-2xl border border-border bg-surface p-3 space-y-2 lg:col-start-1 lg:row-start-1">
        <div className="flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 shrink-0 text-primary" />
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Select Class & Student
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="chat-class-select"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Class
            </label>
            <select
              id="chat-class-select"
              value={selectedClass}
              onChange={(e) => handleClassChange(e.target.value)}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
            >
              {classOptions.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="chat-student-select"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Student
            </label>
            <select
              id="chat-student-select"
              value={selectedStudent?.id ?? ""}
              onChange={(e) => handleStudentChange(e.target.value)}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
            >
              {filteredStudents.map((stu) => (
                <option key={stu.id} value={stu.id}>
                  {stu.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Active Conversation & Recent Messages (visible directly on mobile) */}
      <div className="order-2 min-w-0 flex flex-col justify-between rounded-2xl border border-border bg-surface p-3.5 sm:p-4 space-y-3 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:min-h-[420px]">
        <div className="min-w-0 space-y-2.5">
          <div className="flex items-start justify-between gap-2 border-b border-border pb-2">
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-sm sm:text-base font-bold">
                {activeThread
                  ? activeThread.parentName
                  : selectedStudent
                    ? `Parent of ${selectedStudent.name}`
                    : "Select a student"}
              </h3>
              <p className="truncate text-xs text-muted-foreground">
                {activeThread
                  ? `${activeThread.studentName} • ${activeThread.className}`
                  : selectedStudent
                    ? `${selectedStudent.name} • ${selectedStudent.className}`
                    : "Choose Class & Student to start messaging"}
              </p>
            </div>
            {selectedStudent && (
              <span className="shrink-0 whitespace-nowrap rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                {activeThread ? "Active Chat" : "New Thread"}
              </span>
            )}
          </div>

          <div
            ref={msgListRef}
            className="max-h-[240px] sm:max-h-[320px] lg:max-h-[400px] space-y-2 overflow-y-auto pr-0.5"
          >
            {activeThread && activeThread.messages.length > 0 ? (
              activeThread.messages.map((msg) => {
                const isFaculty = msg.sender === "faculty";
                const isEditing = editingMsgId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={cn(
                      "min-w-0 max-w-[92%] rounded-2xl px-3 py-2 text-xs sm:text-sm space-y-1",
                      isFaculty
                        ? "ml-auto bg-primary text-primary-foreground"
                        : "bg-secondary text-foreground",
                    )}
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <Input
                          aria-label="Edit message text"
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="h-8 bg-background text-foreground text-xs"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(activeThread.id, msg.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-background px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-accent"
                          >
                            <Check className="h-3 w-3" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(null);
                              setEditingText("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-primary-foreground/15 px-2 py-1 text-[11px] font-semibold text-primary-foreground hover:bg-primary-foreground/25"
                          >
                            <X className="h-3 w-3" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="break-words [overflow-wrap:anywhere]">{msg.text}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] opacity-80">
                          <span>
                            {msg.time}
                            {msg.edited ? " (edited)" : ""}
                          </span>
                          {isFaculty && (
                            <span className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                aria-label={`Edit message ${msg.text}`}
                                onClick={() => {
                                  setEditingMsgId(msg.id);
                                  setEditingText(msg.text);
                                }}
                                className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 hover:bg-primary-foreground/15"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete message ${msg.text}`}
                                onClick={() => {
                                  deleteFacultyMessage(activeThread.id, msg.id);
                                  toast.success("Message deleted");
                                }}
                                className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 hover:bg-primary-foreground/15"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete</span>
                              </button>
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-background/60 p-3.5 text-center text-xs text-muted-foreground">
                {selectedStudent
                  ? `No messages yet for ${selectedStudent.name} (${selectedStudent.className}). Send a message below.`
                  : "Select a class and student to begin."}
              </p>
            )}
          </div>
        </div>

        <form onSubmit={handleSend} className="flex min-w-0 items-center gap-2">
          <Input
            aria-label="Message to parent"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder={
              selectedStudent
                ? `Message ${selectedStudent.name}'s parent...`
                : "Select a student..."
            }
            className="h-9 min-w-0 flex-1 text-xs sm:text-sm"
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Send message"
            disabled={!selectedStudent || !draftText.trim()}
            className="h-9 w-9 shrink-0"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>

      {/* Recent Parent Messages List */}
      <div className="order-3 min-w-0 rounded-2xl border border-border bg-surface p-3 space-y-2 lg:col-start-1 lg:row-start-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Recent Parent Messages
          </p>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            {messages.length}
          </span>
        </div>
        <div className="space-y-1.5">
          {messages.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleThreadSelect(m.id)}
              className={cn(
                "w-full min-w-0 overflow-hidden rounded-xl p-2.5 text-left transition-colors",
                activeThread?.id === m.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary/40 hover:bg-secondary",
              )}
            >
              <div className="flex min-w-0 items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs sm:text-sm font-semibold">{m.parentName}</p>
                  <p
                    className={cn(
                      "truncate text-[11px] font-medium",
                      activeThread?.id === m.id ? "text-primary-foreground/80" : "text-primary",
                    )}
                  >
                    {m.studentName} • {m.time}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                    activeThread?.id === m.id
                      ? "bg-primary-foreground/15 text-primary-foreground"
                      : "bg-background text-muted-foreground",
                  )}
                >
                  {m.className}
                </span>
              </div>
              <p
                className={cn(
                  "mt-1 line-clamp-2 break-words text-xs",
                  activeThread?.id === m.id
                    ? "text-primary-foreground/90"
                    : "text-muted-foreground",
                )}
              >
                {m.lastMessage}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
