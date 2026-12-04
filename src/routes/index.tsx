import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, GraduationCap, Lock, Users } from "lucide-react";
import { toast } from "sonner";
import { SCHOOL_TENANTS } from "@/lib/erp-seed";
import { findSchoolByCode, useErp } from "@/lib/erp-store";
import {
  getPortalRouteForRole,
  isPortalRoleEnabled,
  normalizeActivePortalRole,
  type ActivePortalRole,
} from "@/lib/portal-routing";
import { SchoolCrest } from "@/components/SchoolCrest";
import { SplashScreen } from "@/components/SplashScreen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MERLINFLOW – White-Label School ERP Login" },
      { name: "description", content: "Sign in with your School Code to access Student or Teacher portals." },
      { property: "og:title", content: "MERLINFLOW – White-Label School ERP Login" },
      { property: "og:description", content: "One multi-tenant School ERP for K-10 schools with dynamic school branding." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

const ROLES: { id: ActivePortalRole; label: string; desc: string; icon: typeof GraduationCap }[] = [
  { id: "student", label: "Student", desc: "Attendance, Results & Diary", icon: GraduationCap },
  { id: "faculty", label: "Teacher", desc: "AM/PM Attendance & Marks", icon: Users },
];

function LoginPage() {
  const { login, session, hydrated } = useErp();
  const navigate = useNavigate();
  const [showSplash, setShowSplash] = useState(true);
  const [schoolCode, setSchoolCode] = useState("MERLIN01");
  const [role, setRole] = useState<ActivePortalRole>("student");
  const [password, setPassword] = useState("merlin123");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const matchedSchool = findSchoolByCode(schoolCode);

  useEffect(() => {
    if (!showSplash) return;
    const timer = window.setTimeout(() => setShowSplash(false), 2200);
    return () => window.clearTimeout(timer);
  }, [showSplash]);

  useEffect(() => {
    if (matchedSchool) {
      document.documentElement.setAttribute("data-school-theme", matchedSchool.theme);
    }
  }, [matchedSchool]);

  useEffect(() => {
    if (!hydrated || !session || !isPortalRoleEnabled(session.role)) return;
    navigate({ to: getPortalRouteForRole(session.role) });
  }, [hydrated, session, navigate]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const found = findSchoolByCode(schoolCode);
    if (!found) {
      setError("Invalid School Code. Try MERLIN01, OAK02, or SUN03.");
      return;
    }
    if (password.trim().length < 4) {
      setError("Please enter a valid password (at least 4 characters).");
      return;
    }
    const targetRole = normalizeActivePortalRole(role);
    login(found.code, targetRole);
    toast.success(`Signed in to ${found.name}`);
    navigate({ to: getPortalRouteForRole(targetRole) });
  };

  if (showSplash && !session) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-between bg-background px-4 py-8">
      <div />
      <div className="animate-fade-up w-full max-w-md space-y-6 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <SchoolCrest initials={matchedSchool?.shortName ?? "MF"} size="lg" />
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              {matchedSchool ? matchedSchool.name : "MERLINFLOW School IMS"}
            </h1>
            <p className="text-xs text-muted-foreground">Enter your School Code and password to sign in</p>
          </div>
        </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="school-code">School Code</Label>
              <Input
                id="school-code"
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                placeholder="e.g. MERLIN01"
                className="h-11 font-semibold uppercase tracking-wider"
                autoComplete="organization"
              />
              <p aria-live="polite" className={cn("text-xs font-medium", matchedSchool ? "text-status-present" : "text-muted-foreground")}>
                {matchedSchool
                  ? `Loaded: ${matchedSchool.name} (${matchedSchool.accentLabel})`
                  : "Try MERLIN01, OAK02, or SUN03"}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Select Portal</Label>
              <div className="grid grid-cols-2 gap-2">
                {ROLES.map((r) => {
                  const Icon = r.icon;
                  const active = role === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRole(r.id)}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-xl border p-2.5 text-center transition-all",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-sm"
                          : "border-border bg-background text-foreground hover:bg-accent",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="text-xs font-semibold">{r.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 pl-9 pr-10"
                  placeholder="Enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" className="h-11 w-full rounded-xl text-sm font-semibold">
              Sign In to {matchedSchool?.shortName ?? "Portal"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </form>

          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-center text-xs font-medium text-muted-foreground">
              Demo White-Label Schools (tap to preview live branding)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {SCHOOL_TENANTS.map((t) => (
                <button
                  key={t.code}
                  type="button"
                  onClick={() => setSchoolCode(t.code)}
                  className={cn(
                    "rounded-lg border px-2 py-1.5 text-center text-xs font-semibold transition-colors",
                    schoolCode === t.code
                      ? "border-primary bg-secondary text-primary"
                      : "border-border bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.code}
                </button>
              ))}
            </div>
          </div>
      </div>

      <p className="pt-6 text-center text-xs font-medium text-muted-foreground">
        Powered by <span className="font-display font-bold text-primary">Merlinflow Technologies Pvt Ltd</span>
      </p>
    </main>
  );
}
