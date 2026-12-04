import type { ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Bell, LogOut, type LucideIcon } from "lucide-react";
import { useErp } from "@/lib/erp-store";
import { SchoolCrest } from "./SchoolCrest";
import { cn } from "@/lib/utils";

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface AppShellProps {
  portalLabel: string;
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  onOpenNotifications?: () => void;
  notificationBadgeCount?: number;
  headerRight?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  portalLabel,
  navItems,
  activeTab,
  onTabChange,
  onOpenNotifications,
  notificationBadgeCount,
  headerRight,
  children,
}: AppShellProps) {
  const { school, logout, notices } = useErp();
  const navigate = useNavigate();
  const badgeCount = notificationBadgeCount ?? notices.length;

  const handleLogout = () => {
    logout();
    navigate({ to: "/" });
  };

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between bg-sidebar text-sidebar-foreground border-r border-sidebar-border p-4 sticky top-0 h-dvh">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <SchoolCrest initials={school.shortName} size="md" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold tracking-wide">
                {school.shortName}
              </p>
              <p className="truncate text-xs text-sidebar-foreground/75">{portalLabel}</p>
            </div>
          </div>
          <nav className="max-h-[calc(100dvh-13rem)] space-y-1 overflow-y-auto pr-1" aria-label="Portal navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => onTabChange(item.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                    active
                      ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                      : "text-sidebar-foreground/85 hover:bg-sidebar-accent",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.badge ? (
                    <span className="rounded-full bg-destructive px-2 py-0.5 text-[11px] font-semibold text-destructive-foreground">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-sidebar-border pt-4">
          <div className="px-2">
            <p className="truncate text-xs font-semibold text-sidebar-foreground">{school.name}</p>
            <p className="text-[11px] text-sidebar-foreground/70">
              Code: {school.code} • AY {school.academicYear}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-sidebar-foreground/85 hover:bg-sidebar-accent"
          >
            <LogOut className="h-4 w-4" />
            Switch School / Logout
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-col pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] lg:pb-8">
        <header className="sticky top-0 z-30 bg-primary pt-[env(safe-area-inset-top,0px)] text-primary-foreground shadow-sm lg:border-b lg:border-border lg:bg-surface lg:text-foreground">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 lg:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <SchoolCrest initials={school.shortName} size="sm" className="lg:hidden" />
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-[15px] font-bold leading-tight sm:text-base lg:text-lg">
                  {school.name}
                </h1>
                <p className="truncate text-xs leading-snug text-primary-foreground/85 lg:text-muted-foreground">
                  {portalLabel}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {headerRight && <div className="hidden lg:flex lg:items-center">{headerRight}</div>}
              <button
                type="button"
                onClick={() =>
                  onOpenNotifications ? onOpenNotifications() : onTabChange("alerts")
                }
                aria-label="Notifications"
                className="relative grid min-h-11 min-w-11 place-items-center rounded-full bg-primary-foreground/12 text-primary-foreground hover:bg-primary-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold lg:bg-secondary lg:text-foreground lg:hover:bg-accent"
              >
                <Bell className="h-4 w-4" />
                {badgeCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                    {badgeCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                title="Logout / Switch School"
                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-destructive/90 px-3 text-xs font-semibold text-destructive-foreground shadow-sm transition-transform hover:scale-[1.03] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
          {headerRight && (
            <div className="border-t border-primary-foreground/12 px-4 py-2 lg:hidden">
              {headerRight}
            </div>
          )}
        </header>

        <main key={activeTab} className="mx-auto w-full min-w-0 max-w-6xl flex-1 overflow-x-hidden px-3.5 py-4 sm:px-4 lg:px-6 lg:py-6 animate-fade-up">
          {activeTab !== "home" && !navItems.slice(0, 5).some((n) => n.id === activeTab) && (
            <div className="mb-3 flex items-center justify-between lg:hidden">
              <button
                type="button"
                onClick={() => onTabChange("home")}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Home
              </button>
              <span className="text-xs font-semibold text-muted-foreground">
                {navItems.find((n) => n.id === activeTab)?.label ?? ""}
              </span>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom,0px))] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onTabChange(item.id)}
                className={cn(
                  "relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[10px] font-medium tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="w-full truncate text-center">{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute right-2 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
