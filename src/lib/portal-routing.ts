import type { UserRole } from "./erp-types";

export type ActivePortalRole = "student" | "faculty" | "admin";

/**
 * Active portal roles enabled in navigation & login.
 * Strict policy: School Admin ("admin") is the sole role authorized to provision Students and Faculty.
 */
export const ENABLED_PORTAL_ROLES: readonly ActivePortalRole[] = ["student", "faculty", "admin"];

/** Returns whether a role currently has an enabled portal route. */
export function isPortalRoleEnabled(role?: UserRole | null): role is ActivePortalRole {
  return role === "student" || role === "faculty" || role === "admin";
}

/** Normalizes any requested role to an active portal role. */
export function normalizeActivePortalRole(role?: UserRole | null): ActivePortalRole {
  if (role === "faculty" || role === "admin" || role === "student") return role;
  return "student";
}

/** Resolves the route path for the given role within active portals. */
export function getPortalRouteForRole(role?: UserRole | null): "/student" | "/faculty" | "/admin" {
  const normalized = normalizeActivePortalRole(role);
  if (normalized === "faculty") return "/faculty";
  if (normalized === "admin") return "/admin";
  return "/student";
}
