import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockNavigate } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
}));

vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual<typeof import("@tanstack/react-router")>(
    "@tanstack/react-router",
  );
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import { ErpProvider } from "@/lib/erp-store";
import {
  ENABLED_PORTAL_ROLES,
  getPortalRouteForRole,
  isPortalRoleEnabled,
  normalizeActivePortalRole,
} from "@/lib/portal-routing";
import { routeTree } from "@/routeTree.gen";
import { Route as AdminRoute } from "@/routes/admin";
import { Route as FacultyRoute } from "@/routes/faculty";
import { Route as IndexRoute } from "@/routes/index";
import { Route as StudentRoute } from "@/routes/student";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LoginPage = (IndexRoute.options as { component: ComponentType }).component;
const AdminPortalGuard = (AdminRoute.options as { component: ComponentType }).component;
const StudentPortal = (StudentRoute.options as { component: ComponentType }).component;
const FacultyPortal = (FacultyRoute.options as { component: ComponentType }).component;

describe("App routing", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    mockNavigate.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it("matches /, /student, and /faculty in routeTree without falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    for (const path of ["/", "/student", "/faculty"]) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("restricts active portal routing helpers strictly to Student and Teacher (Faculty)", () => {
    expect(ENABLED_PORTAL_ROLES).toEqual(["student", "faculty"]);
    expect(isPortalRoleEnabled("student")).toBe(true);
    expect(isPortalRoleEnabled("faculty")).toBe(true);
    expect(isPortalRoleEnabled("admin")).toBe(false);
    expect(normalizeActivePortalRole("admin")).toBe("student");
    expect(getPortalRouteForRole("student")).toBe("/student");
    expect(getPortalRouteForRole("faculty")).toBe("/faculty");
    expect(getPortalRouteForRole("admin")).toBe("/student");
  });

  it("shows only Student and Teacher portals on Login and routes between /student and /faculty", () => {
    vi.useFakeTimers();

    act(() => {
      root.render(
        <ErpProvider>
          <LoginPage />
        </ErpProvider>,
      );
    });

    act(() => {
      vi.advanceTimersByTime(2300);
    });

    expect(container.textContent).toContain("Student");
    expect(container.textContent).toContain("Teacher");
    expect(container.textContent).not.toContain("School Admin");

    const teacherBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Teacher",
    ) as HTMLButtonElement;
    const submitBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Sign In"),
    ) as HTMLButtonElement;

    act(() => {
      teacherBtn.click();
    });
    act(() => {
      submitBtn.click();
    });

    expect(mockNavigate).toHaveBeenCalledWith({ to: "/faculty" });
  });

  it("guards /admin and redirects mismatched roles only between /student and /faculty", () => {
    window.localStorage.setItem(
      "merlinflow_erp_v17",
      JSON.stringify({
        session: {
          schoolCode: "MERLIN01",
          role: "faculty",
          userId: "F1027",
          userName: "Dr. Priya Menon",
          activeChildId: "stu-1",
        },
      }),
    );

    act(() => {
      root.render(
        <ErpProvider>
          <AdminPortalGuard />
        </ErpProvider>,
      );
    });

    expect(container.textContent).toBe("");
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/faculty", replace: true });

    mockNavigate.mockReset();

    act(() => {
      root.render(
        <ErpProvider>
          <StudentPortal />
        </ErpProvider>,
      );
    });
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/faculty", replace: true });

    mockNavigate.mockReset();

    act(() => {
      root.render(
        <ErpProvider>
          <FacultyPortal />
        </ErpProvider>,
      );
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
