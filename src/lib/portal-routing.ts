import type { UserRole } from "./erp-types";

export type ActivePortalRole = "student" | "faculty";

/**
 * Active portal roles enabled in navigation & login.
 * Add "admin" back here once the Admin module is reviewed.
 */
export const ENABLED_PORTAL_ROLES: readonly ActivePortalRole[] = ["student", "faculty"];

/** Returns whether a role currently has an enabled portal route. */
export function isPortalRoleEnabled(role?: UserRole | null): role is ActivePortalRole {
  return role === "student" || role === "faculty";
}

/** Normalizes any requested role to an active portal role ("student" or "faculty"). */
export function normalizeActivePortalRole(role?: UserRole | null): ActivePortalRole {
  return role === "faculty" ? "faculty" : "student";
}

/** Resolves the route path for the given role within active portals. */
export function getPortalRouteForRole(role?: UserRole | null): "/student" | "/faculty" {
  return normalizeActivePortalRole(role) === "faculty" ? "/faculty" : "/student";
}
