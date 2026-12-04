import { useState, type FormEvent } from "react";
import { BellRing, Check, KeyRound, Lock, RotateCcw, Settings, UserCog } from "lucide-react";
import { toast } from "sonner";
import { INITIAL_FACULTY_SETTINGS, type FacultySettings } from "@/lib/erp-services-data";
import { formatAttendanceDateLabel, getLocalTodayIso } from "@/lib/erp-seed";
import { useErp } from "@/lib/erp-store";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";

export function FacultySettingsView() {
  const {
    school,
    facultyProfile,
    facultyAccess,
    facultySettings,
    updateFacultyProfile,
    updateFacultySettings,
  } = useErp();

  const [phone, setPhone] = useState(facultyProfile.phone);
  const [email, setEmail] = useState(facultyProfile.email);
  const [officeHours, setOfficeHours] = useState(facultyProfile.officeHours);
  const [qualification, setQualification] = useState(facultyProfile.qualification);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSaveProfilePrefs = (e: FormEvent) => {
    e.preventDefault();
    updateFacultyProfile({
      phone: phone.trim() || facultyProfile.phone,
      email: email.trim() || facultyProfile.email,
      officeHours: officeHours.trim() || facultyProfile.officeHours,
      qualification: qualification.trim() || facultyProfile.qualification,
    });
    toast.success("Account contact & profile details saved");
  };

  const handlePasswordChange = (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    updateFacultySettings({ passwordUpdatedAt: todayLabel });
    setNewPassword("");
    setConfirmPassword("");
    toast.success("Account password updated securely");
  };

  const notificationItems: {
    key:
      | "notifyAdminNotices"
      | "notifySubstitutions"
      | "notifyParentChats"
      | "notifyLeaveUpdates"
      | "notifyQuizAnalytics";
    label: string;
    description: string;
  }[] = [
    {
      key: "notifyAdminNotices",
      label: "Official Administration Circulars",
      description: "Receive instant alerts when School Admin publishes notices or circulars.",
    },
    {
      key: "notifySubstitutions",
      label: "Substitution & Period Exchanges",
      description: "Notify immediately when a colleague requests cover or exchanges a period.",
    },
    {
      key: "notifyParentChats",
      label: "Parent Messages & Doubts",
      description: "Alert on incoming parent chat messages and student academic doubts.",
    },
    {
      key: "notifyLeaveUpdates",
      label: "Leave Application Decisions",
      description: "Notify on Admin approval or rejection of your submitted leave requests.",
    },
    {
      key: "notifyQuizAnalytics",
      label: "Quiz Submission Summaries",
      description: "Show summary alerts when students complete assigned MCQ quizzes.",
    },
  ];

  return (
    <div className="space-y-4 min-w-0">
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Settings className="h-5 w-5 text-primary" /> Settings &amp; Preferences
            </h2>
            <p className="text-xs text-muted-foreground">
              Manage profile contact info, notification alerts, landing view, and security.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              updateFacultySettings(INITIAL_FACULTY_SETTINGS);
              toast.info("Restored default preferences");
            }}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset Defaults
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Account & Profile Settings */}
        <form
          onSubmit={handleSaveProfilePrefs}
          className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
        >
          <h3 className="font-display text-base font-bold flex items-center gap-1.5">
            <UserCog className="h-4 w-4 text-primary" /> Account &amp; Profile Details
          </h3>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-secondary/55 px-3 py-2">
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">Name</p>
              <p className="font-bold">{facultyAccess.facultyName}</p>
            </div>
            <div className="rounded-xl bg-secondary/55 px-3 py-2">
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                Emp ID &amp; School
              </p>
              <p className="font-bold">
                {facultyAccess.empId} • {school.code}
              </p>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <Label htmlFor="set-phone" className="text-xs font-semibold">
                Contact Phone
              </Label>
              <Input
                id="set-phone"
                aria-label="Contact Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="set-email" className="text-xs font-semibold">
                Official Email
              </Label>
              <Input
                id="set-email"
                aria-label="Official Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="set-hours" className="text-xs font-semibold">
                Consultation Hours
              </Label>
              <Input
                id="set-hours"
                aria-label="Consultation Hours"
                value={officeHours}
                onChange={(e) => setOfficeHours(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="set-qual" className="text-xs font-semibold">
                Qualification
              </Label>
              <Input
                id="set-qual"
                aria-label="Qualification"
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
              />
            </div>
          </div>

          <Button type="submit" size="sm" className="rounded-xl">
            <Check className="mr-1.5 h-3.5 w-3.5" /> Save Account Profile
          </Button>
        </form>

        {/* Notification Preferences */}
        <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
          <h3 className="font-display text-base font-bold flex items-center gap-1.5">
            <BellRing className="h-4 w-4 text-primary" /> Notification Controls
          </h3>

          <div className="divide-y divide-border">
            {notificationItems.map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground">{item.label}</p>
                  <p className="text-[11px] text-muted-foreground">{item.description}</p>
                </div>
                <Switch
                  checked={facultySettings[item.key]}
                  aria-label={item.label}
                  onCheckedChange={(checked) => {
                    updateFacultySettings({ [item.key]: checked });
                    toast.info(`${item.label} ${checked ? "enabled" : "muted"}`);
                  }}
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div>
              <label htmlFor="set-digest" className="mb-1 block text-xs font-semibold">
                Email Summary Digest
              </label>
              <select
                id="set-digest"
                aria-label="Email Summary Digest"
                value={facultySettings.emailDigest}
                onChange={(e) => {
                  updateFacultySettings({
                    emailDigest: e.target.value as FacultySettings["emailDigest"],
                  });
                  toast.success(`Digest set to ${e.target.value}`);
                }}
                className="flex h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                <option value="Instant">Instant</option>
                <option value="Daily Evening">Daily Evening</option>
                <option value="Weekly">Weekly</option>
              </select>
            </div>
            <div>
              <label htmlFor="set-landing" className="mb-1 block text-xs font-semibold">
                Default Landing View
              </label>
              <select
                id="set-landing"
                aria-label="Default Landing View"
                value={facultySettings.defaultLandingTab}
                onChange={(e) => {
                  updateFacultySettings({
                    defaultLandingTab: e.target.value as FacultySettings["defaultLandingTab"],
                  });
                  toast.success(`Default landing screen updated`);
                }}
                className="flex h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                <option value="home">Faculty Home</option>
                <option value="attendance">AM/PM Attendance</option>
                <option value="timetable">Class Timetable</option>
                <option value="notices">Notice Board</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Security & Display Configurations */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
          <h3 className="font-display text-base font-bold flex items-center gap-1.5">
            <Lock className="h-4 w-4 text-primary" /> Display &amp; Security Options
          </h3>
          <div className="divide-y divide-border">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <p className="text-xs font-bold">Two-Factor Login Protection (2FA)</p>
                <p className="text-[11px] text-muted-foreground">
                  Require OTP verification when signing in from an unrecognized device.
                </p>
              </div>
              <Switch
                checked={facultySettings.twoFactorAuth}
                aria-label="Two-Factor Login Protection"
                onCheckedChange={(checked) => {
                  updateFacultySettings({ twoFactorAuth: checked });
                  toast.info(`Two-factor authentication ${checked ? "enabled" : "disabled"}`);
                }}
              />
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <p className="text-xs font-bold">Compact Mobile Dashboard Cards</p>
                <p className="text-[11px] text-muted-foreground">
                  Display condensed spacing across attendance, marks, and schedule cards.
                </p>
              </div>
              <Switch
                checked={facultySettings.compactCards}
                aria-label="Compact Mobile Dashboard Cards"
                onCheckedChange={(checked) => {
                  updateFacultySettings({ compactCards: checked });
                  toast.info(`Compact card density ${checked ? "enabled" : "disabled"}`);
                }}
              />
            </div>
          </div>
        </div>

        <form
          onSubmit={handlePasswordChange}
          className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-primary" /> Update Portal Password
            </h3>
            <span className="text-[11px] text-muted-foreground">
              Last changed: {facultySettings.passwordUpdatedAt}
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Input
              aria-label="New Portal Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 chars)"
            />
            <Input
              aria-label="Confirm New Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
            />
          </div>
          <Button type="submit" size="sm" variant="outline" className="rounded-xl">
            Update Password
          </Button>
        </form>
      </div>
    </div>
  );
}
