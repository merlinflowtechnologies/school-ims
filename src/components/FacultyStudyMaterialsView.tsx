import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Download, Eye, FileText, Pencil, Upload, Video, X, Check } from "lucide-react";
import { toast } from "sonner";
import type { StudyMaterial } from "@/lib/erp-services-data";
import { useErp } from "@/lib/erp-store";
import { readFileAsDataOrBlobUrl } from "@/lib/file-utils";
import { createDocumentPdfUrl } from "@/lib/pdf-preview";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

const SUBJECT_OPTIONS = ["Mathematics", "Science", "English", "Social Studies", "Hindi"];

export function FacultyStudyMaterialsView() {
  const { students, studyMaterials, addStudyMaterial, updateStudyMaterial } = useErp();

  const classOptions = useMemo(
    () =>
      Array.from(
        new Set([...students.map((s) => s.className), ...studyMaterials.map((m) => m.className)]),
      ),
    [students, studyMaterials],
  );

  // Filters
  const [filterClass, setFilterClass] = useState<string>("ALL");
  const [filterSubject, setFilterSubject] = useState<string>("ALL");

  // Upload Form
  const [formClass, setFormClass] = useState<string>(classOptions[0] ?? "Class X - A");
  const [formSubject, setFormSubject] = useState<string>("Mathematics");
  const [formTitle, setFormTitle] = useState<string>("");
  const [formYoutube, setFormYoutube] = useState<string>("");
  const [formDesc, setFormDesc] = useState<string>("");
  const [formPdfName, setFormPdfName] = useState<string>("");
  const [formPdfUrl, setFormPdfUrl] = useState<string>("");

  // Inline Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editClass, setEditClass] = useState<string>("");
  const [editSubject, setEditSubject] = useState<string>("");
  const [editTitle, setEditTitle] = useState<string>("");
  const [editYoutube, setEditYoutube] = useState<string>("");
  const [editDesc, setEditDesc] = useState<string>("");
  const [editPdfName, setEditPdfName] = useState<string>("");
  const [editPdfUrl, setEditPdfUrl] = useState<string>("");

  // PDF Preview Modal State
  const [previewMat, setPreviewMat] = useState<StudyMaterial | null>(null);
  const [previewUrl, setPreviewUrl] = useState<{ url: string; isRevocable: boolean } | null>(null);

  useEffect(() => {
    if (!previewMat) {
      setPreviewUrl(null);
      return;
    }
    const doc = createDocumentPdfUrl(
      [
        "MERLINFLOW SCHOOL ERP - STUDY MATERIAL",
        "------------------------------------------------------------------",
        `Title: ${previewMat.title}`,
        `Class: ${previewMat.className} | Subject: ${previewMat.subject}`,
        `File: ${previewMat.pdfName ?? "study_material.pdf"}`,
        `Uploaded By: ${previewMat.uploadedBy} (${previewMat.date})`,
        ...(previewMat.youtubeUrl ? [`Video Link: ${previewMat.youtubeUrl}`] : []),
        "------------------------------------------------------------------",
        ...(previewMat.description ? [previewMat.description] : ["Attached study notes PDF."]),
      ],
      previewMat.pdfUrl,
    );
    setPreviewUrl(doc);
    return () => {
      if (doc.isRevocable) URL.revokeObjectURL(doc.url);
    };
  }, [previewMat]);

  const filteredMaterials = useMemo(
    () =>
      studyMaterials.filter((m) => {
        if (filterClass !== "ALL" && m.className !== filterClass) return false;
        if (filterSubject !== "ALL" && m.subject !== filterSubject) return false;
        return true;
      }),
    [filterClass, filterSubject, studyMaterials],
  );

  const handleUploadSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = formTitle.trim();
    if (!cleanTitle) return;
    const cleanYt = formYoutube.trim();
    const derivedType: StudyMaterial["type"] = cleanYt && !formPdfName ? "Video Link" : "PDF Notes";

    addStudyMaterial({
      className: formClass,
      subject: formSubject,
      title: cleanTitle,
      type: derivedType,
      ...(cleanYt ? { youtubeUrl: cleanYt } : {}),
      ...(formPdfName ? { pdfName: formPdfName } : {}),
      ...(formPdfUrl ? { pdfUrl: formPdfUrl } : {}),
      ...(formDesc.trim() ? { description: formDesc.trim() } : {}),
    });

    setFormTitle("");
    setFormYoutube("");
    setFormDesc("");
    setFormPdfName("");
    setFormPdfUrl("");
    toast.success(`Study material published for ${formClass} (${formSubject})`);
  };

  const startEditing = (m: StudyMaterial) => {
    setEditingId(m.id);
    setEditClass(m.className);
    setEditSubject(m.subject);
    setEditTitle(m.title);
    setEditYoutube(m.youtubeUrl ?? "");
    setEditDesc(m.description ?? "");
    setEditPdfName(m.pdfName ?? "");
    setEditPdfUrl(m.pdfUrl ?? "");
  };

  const handleSaveEdit = (m: StudyMaterial) => {
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      toast.error("Material title cannot be empty");
      return;
    }
    const cleanYt = editYoutube.trim();
    const nextType: StudyMaterial["type"] =
      cleanYt && !editPdfName ? "Video Link" : m.type === "Worksheet" ? "Worksheet" : "PDF Notes";

    updateStudyMaterial(m.id, {
      className: editClass,
      subject: editSubject,
      title: cleanTitle,
      type: nextType,
      ...(cleanYt ? { youtubeUrl: cleanYt } : {}),
      ...(editPdfName ? { pdfName: editPdfName } : {}),
      ...(editPdfUrl ? { pdfUrl: editPdfUrl } : {}),
      ...(editDesc.trim() ? { description: editDesc.trim() } : {}),
    });
    setEditingId(null);
    toast.success("Study material updated");
  };

  return (
    <div className="space-y-4">
      {/* Inline PDF Preview Modal */}
      {previewMat && previewUrl && (
        <div
          role="dialog"
          aria-label={`Preview ${previewMat.pdfName ?? previewMat.title}`}
          className="rounded-2xl border-2 border-primary/40 bg-surface p-4 space-y-3 shadow-md"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold">
                {previewMat.pdfName ?? previewMat.title}
              </p>
              <p className="text-xs text-muted-foreground">
                {previewMat.className} • {previewMat.subject} • {previewMat.date}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <a
                href={previewUrl.url}
                download={previewMat.pdfName ?? `${previewMat.title}.pdf`}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:bg-accent"
              >
                <Download className="h-3.5 w-3.5" />
                Save
              </a>
              <button
                type="button"
                aria-label="Close material PDF preview"
                onClick={() => setPreviewMat(null)}
                className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <iframe
            src={previewUrl.url}
            title={previewMat.title}
            className="h-72 w-full rounded-xl border border-border bg-white"
          />
        </div>
      )}

      <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2 lg:items-start">
        {/* Upload Study Material Form */}
        <form
          onSubmit={handleUploadSubmit}
          className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
        >
          <h3 className="font-display text-base font-bold">Upload Study Material</h3>

          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0 space-y-1">
              <Label htmlFor="mat-class" className="text-xs font-semibold">
                Class
              </Label>
              <select
                id="mat-class"
                value={formClass}
                onChange={(e) => setFormClass(e.target.value)}
                className="h-9 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-2.5 text-xs sm:text-sm font-medium"
              >
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0 space-y-1">
              <Label htmlFor="mat-subject" className="text-xs font-semibold">
                Subject
              </Label>
              <select
                id="mat-subject"
                value={formSubject}
                onChange={(e) => setFormSubject(e.target.value)}
                className="h-9 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-2.5 text-xs sm:text-sm font-medium"
              >
                {SUBJECT_OPTIONS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="mat-title" className="text-xs font-semibold">
              Material Title
            </Label>
            <Input
              id="mat-title"
              aria-label="Study material title"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Chapter 5 Revision Notes & Solved Examples"
              className="h-9 text-xs sm:text-sm"
              required
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="mat-yt" className="text-xs font-semibold">
              YouTube Video Link (Optional)
            </Label>
            <Input
              id="mat-yt"
              type="url"
              value={formYoutube}
              onChange={(e) => setFormYoutube(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... (optional)"
              className="h-9 text-xs sm:text-sm"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="mat-pdf" className="text-xs font-semibold">
              Upload PDF (Optional)
            </Label>
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-background px-3 py-2 text-xs hover:bg-accent">
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium">
                <Upload className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">{formPdfName || "Choose PDF file to attach"}</span>
              </span>
              <input
                id="mat-pdf"
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setFormPdfName(file.name);
                  readFileAsDataOrBlobUrl(file, ({ url }) => setFormPdfUrl(url));
                }}
              />
            </label>
          </div>

          <div className="space-y-1">
            <Label htmlFor="mat-desc" className="text-xs font-semibold">
              Notes / Instructions (Optional)
            </Label>
            <Input
              id="mat-desc"
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              placeholder="Brief notes for students..."
              className="h-9 text-xs sm:text-sm"
            />
          </div>

          <Button type="submit" className="w-full rounded-xl">
            Publish Resource
          </Button>
        </form>

        {/* Uploaded Study Materials List (with Class/Subject Filter & Edit) */}
        <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold">
              Uploaded Resources ({filteredMaterials.length})
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0 space-y-1">
              <label
                htmlFor="mat-filter-class"
                className="block text-[11px] font-medium text-muted-foreground"
              >
                Class Filter
              </label>
              <select
                id="mat-filter-class"
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2.5 text-xs font-semibold"
              >
                <option value="ALL">All Classes</option>
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0 space-y-1">
              <label
                htmlFor="mat-filter-subject"
                className="block text-[11px] font-medium text-muted-foreground"
              >
                Subject Filter
              </label>
              <select
                id="mat-filter-subject"
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
                className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2.5 text-xs font-semibold"
              >
                <option value="ALL">All Subjects</option>
                {SUBJECT_OPTIONS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredMaterials.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background/60 p-5 text-center text-xs text-muted-foreground">
              No study materials match the selected class & subject.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredMaterials.map((m) => {
                const isEditing = editingId === m.id;
                return (
                  <div
                    key={m.id}
                    className="min-w-0 rounded-xl border border-border bg-background/40 p-3 space-y-2"
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            aria-label="Edit material class"
                            value={editClass}
                            onChange={(e) => setEditClass(e.target.value)}
                            className="h-8 w-full min-w-0 rounded-lg border border-border bg-background px-2 text-xs font-semibold"
                          >
                            {classOptions.map((cls) => (
                              <option key={cls} value={cls}>
                                {cls}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Edit material subject"
                            value={editSubject}
                            onChange={(e) => setEditSubject(e.target.value)}
                            className="h-8 w-full min-w-0 rounded-lg border border-border bg-background px-2 text-xs font-semibold"
                          >
                            {SUBJECT_OPTIONS.map((sub) => (
                              <option key={sub} value={sub}>
                                {sub}
                              </option>
                            ))}
                          </select>
                        </div>
                        <Input
                          aria-label="Edit material title"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="h-8 text-xs"
                        />
                        <Input
                          aria-label="Edit material YouTube link"
                          value={editYoutube}
                          onChange={(e) => setEditYoutube(e.target.value)}
                          placeholder="YouTube URL (optional)"
                          className="h-8 text-xs"
                        />
                        <Input
                          aria-label="Edit material description"
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          placeholder="Notes / instructions..."
                          className="h-8 text-xs"
                        />
                        <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed border-border bg-background px-2.5 py-1.5 text-xs">
                          <span className="truncate">
                            {editPdfName ? `PDF: ${editPdfName}` : "Replace / upload PDF"}
                          </span>
                          <input
                            type="file"
                            accept=".pdf,application/pdf"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setEditPdfName(file.name);
                              readFileAsDataOrBlobUrl(file, ({ url }) => setEditPdfUrl(url));
                            }}
                          />
                        </label>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold hover:bg-accent"
                          >
                            <X className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(m)}
                            className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-sm font-bold break-words">{m.title}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {m.className} • {m.subject} • {m.date}
                              {m.updatedAt ? ` (Edited ${m.updatedAt})` : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Edit study material ${m.title}`}
                            onClick={() => startEditing(m)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-semibold hover:bg-accent"
                          >
                            <Pencil className="h-3 w-3 text-primary" />
                            Edit
                          </button>
                        </div>

                        {m.description && (
                          <p className="text-xs text-muted-foreground break-words">
                            {m.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {m.pdfName && (
                            <button
                              type="button"
                              onClick={() => setPreviewMat(m)}
                              className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90"
                            >
                              <Eye className="h-3 w-3" />
                              View PDF ({m.pdfName})
                            </button>
                          )}
                          {!m.pdfName && m.type !== "Video Link" && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-[11px] font-medium">
                              <FileText className="h-3 w-3 text-primary" />
                              {m.type}
                            </span>
                          )}
                          {m.youtubeUrl && (
                            <a
                              href={m.youtubeUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-kpi-peach px-2.5 py-1 text-[11px] font-semibold text-foreground hover:opacity-90"
                            >
                              <Video className="h-3 w-3 text-destructive" />
                              YouTube Lesson
                            </a>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
