import { useState, type FormEvent } from "react";
import { Award, BookOpen, Check, Clock, Mail, Pencil, Phone, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { useErp } from "@/lib/erp-store";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

export function FacultyProfileView() {
  const { school, facultyProfile, updateFacultyProfile } = useErp();

  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState(facultyProfile.phone);
  const [email, setEmail] = useState(facultyProfile.email);
  const [qualification, setQualification] = useState(facultyProfile.qualification);
  const [subjectsTaught, setSubjectsTaught] = useState(facultyProfile.subjectsTaught);
  const [assignedClasses, setAssignedClasses] = useState(facultyProfile.assignedClasses);
  const [officeHours, setOfficeHours] = useState(facultyProfile.officeHours);
  const [bio, setBio] = useState(facultyProfile.bio);

  const initials = facultyProfile.name
    .replace(/^Dr\.\s*/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();

  const openEdit = () => {
    setPhone(facultyProfile.phone);
    setEmail(facultyProfile.email);
    setQualification(facultyProfile.qualification);
    setSubjectsTaught(facultyProfile.subjectsTaught);
    setAssignedClasses(facultyProfile.assignedClasses);
    setOfficeHours(facultyProfile.officeHours);
    setBio(facultyProfile.bio);
    setEditing(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    updateFacultyProfile({
      phone: phone.trim() || facultyProfile.phone,
      email: email.trim() || facultyProfile.email,
      qualification: qualification.trim() || facultyProfile.qualification,
      subjectsTaught: subjectsTaught.trim() || facultyProfile.subjectsTaught,
      assignedClasses: assignedClasses.trim() || facultyProfile.assignedClasses,
      officeHours: officeHours.trim() || facultyProfile.officeHours,
      bio: bio.trim() || facultyProfile.bio,
    });
    setEditing(false);
    toast.success("Faculty profile updated");
  };

  return (
    <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary font-display text-base font-bold text-primary-foreground">
            {initials || "FP"}
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold truncate">
              {facultyProfile.name}
            </h3>
            <p className="text-xs font-medium text-primary">
              {facultyProfile.designation} • Emp ID: {facultyProfile.empId}
            </p>
            <p className="text-xs text-muted-foreground">
              {school.name} • AY {school.academicYear}
            </p>
          </div>
        </div>

        {!editing && (
          <Button type="button" size="sm" variant="outline" onClick={openEdit}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" />
            Edit Profile
          </Button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="prof-phone" className="text-xs font-semibold">
                Phone
              </Label>
              <Input
                id="prof-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-9 text-xs sm:text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prof-email" className="text-xs font-semibold">
                Email
              </Label>
              <Input
                id="prof-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 text-xs sm:text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prof-qual" className="text-xs font-semibold">
                Qualification
              </Label>
              <Input
                id="prof-qual"
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                className="h-9 text-xs sm:text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prof-hours" className="text-xs font-semibold">
                Office / Consultation Hours
              </Label>
              <Input
                id="prof-hours"
                value={officeHours}
                onChange={(e) => setOfficeHours(e.target.value)}
                className="h-9 text-xs sm:text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prof-subjects" className="text-xs font-semibold">
                Subjects Taught
              </Label>
              <Input
                id="prof-subjects"
                value={subjectsTaught}
                onChange={(e) => setSubjectsTaught(e.target.value)}
                className="h-9 text-xs sm:text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prof-classes" className="text-xs font-semibold">
                Assigned Classes
              </Label>
              <Input
                id="prof-classes"
                value={assignedClasses}
                onChange={(e) => setAssignedClasses(e.target.value)}
                className="h-9 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="prof-bio" className="text-xs font-semibold">
              Faculty Bio
            </Label>
            <textarea
              id="prof-bio"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)}>
              <X className="mr-1 h-3.5 w-3.5" />
              Cancel
            </Button>
            <Button type="submit" size="sm">
              <Check className="mr-1 h-3.5 w-3.5" />
              Save Profile
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl bg-kpi-sky/70 p-3 space-y-0.5">
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                <UserCheck className="h-3.5 w-3.5 text-primary" /> Class Teacher & Dept
              </p>
              <p className="text-sm font-bold">{facultyProfile.classTeacherOf}</p>
              <p className="text-xs text-muted-foreground">{facultyProfile.department}</p>
            </div>

            <div className="rounded-xl bg-kpi-mint/70 p-3 space-y-0.5">
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5 text-primary" /> Subjects & Classes
              </p>
              <p className="text-sm font-bold">{facultyProfile.subjectsTaught}</p>
              <p className="text-xs text-muted-foreground">{facultyProfile.assignedClasses}</p>
            </div>

            <div className="rounded-xl border border-border p-3 space-y-1">
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                <Award className="h-3.5 w-3.5 text-primary" /> Qualification
              </p>
              <p className="text-xs font-semibold">{facultyProfile.qualification}</p>
            </div>

            <div className="rounded-xl border border-border p-3 space-y-1">
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" /> Consultation Hours
              </p>
              <p className="text-xs font-semibold">{facultyProfile.officeHours}</p>
            </div>

            <div className="rounded-xl border border-border p-3 space-y-1">
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                <Phone className="h-3.5 w-3.5 text-primary" /> Contact Number
              </p>
              <p className="text-xs font-semibold">{facultyProfile.phone}</p>
            </div>

            <div className="rounded-xl border border-border p-3 space-y-1">
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                <Mail className="h-3.5 w-3.5 text-primary" /> Official Email
              </p>
              <p className="text-xs font-semibold break-all">{facultyProfile.email}</p>
            </div>
          </div>

          <div className="rounded-xl bg-secondary/50 p-3 text-xs text-foreground">
            <span className="font-semibold">About: </span>
            {facultyProfile.bio}
          </div>
        </div>
      )}
    </div>
  );
}
