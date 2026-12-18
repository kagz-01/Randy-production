export const ADMIN_PERMISSION_IDS = [
  "content.read",
  "content.write",
  "content.publish",
  "media.manage",
  "events.read",
  "events.write",
  "events.publish",
  "bookings.read",
  "bookings.manage",
  "production.read",
  "production.manage",
  "production.assigned.read",
  "production.assigned.update",
  "finance.read",
  "finance.manage",
  "people.read",
  "people.manage",
  "team.invite",
  "team.roles.assign",
  "team.admin.assign",
  "settings.manage",
  "audit.read",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSION_IDS)[number];

export const MODULE_ADMIN_ROLE_IDS = [
  "content_editor",
  "event_manager",
  "production_manager",
  "finance_manager",
  "crew",
  "auditor",
] as const;

export type ModuleAdminRole = (typeof MODULE_ADMIN_ROLE_IDS)[number];
export type AdminRole = "owner" | "admin" | ModuleAdminRole;

export const ACTIVE_MODULE_ADMIN_ROLE_IDS = [
  "production_manager",
  "content_editor",
] as const satisfies readonly ModuleAdminRole[];
export type ActiveModuleAdminRole = (typeof ACTIVE_MODULE_ADMIN_ROLE_IDS)[number];

export const MODULE_ADMIN_ROLE_DEFINITIONS: Record<
  ModuleAdminRole,
  { label: string; description: string; permissions: readonly AdminPermission[] }
> = {
  content_editor: {
    label: "Content Editor",
    description: "Manage and publish catalog, homepage, and public media content.",
    permissions: ["content.read", "content.write", "content.publish", "media.manage"],
  },
  event_manager: {
    label: "Event Manager",
    description: "Manage Studio Updates events and their public event media.",
    permissions: ["events.read", "events.write", "events.publish", "media.manage"],
  },
  production_manager: {
    label: "Production Manager",
    description: "Manage bookings, production readiness, and team assignments.",
    permissions: [
      "bookings.read",
      "bookings.manage",
      "production.read",
      "production.manage",
      "people.read",
      "people.manage",
    ],
  },
  finance_manager: {
    label: "Finance Manager",
    description: "Review and manage finance records without changing payment configuration.",
    permissions: ["finance.read", "finance.manage", "bookings.read"],
  },
  crew: {
    label: "Crew",
    description: "View and update work assigned to the team member.",
    permissions: ["production.assigned.read", "production.assigned.update"],
  },
  auditor: {
    label: "Read-only Auditor",
    description: "Review published content and operational, finance, and audit records.",
    permissions: [
      "content.read",
      "events.read",
      "bookings.read",
      "production.read",
      "finance.read",
      "people.read",
      "audit.read",
    ],
  },
};

const ADMIN_PERMISSIONS: readonly AdminPermission[] = ADMIN_PERMISSION_IDS.filter(
  (permission) => permission !== "team.admin.assign",
);

export type AdminAccess = {
  roles: AdminRole[];
  permissions: AdminPermission[];
  isOwner: boolean;
};

export function buildAdminAccess(
  profileRole: string,
  assignedRoles: readonly AdminRole[],
): AdminAccess {
  const roles = new Set<AdminRole>(assignedRoles);
  if (profileRole === "admin") roles.add("admin");
  const isOwner = roles.has("owner");
  const granted = new Set<AdminPermission>();

  for (const role of roles) {
    const rolePermissions =
      role === "owner"
        ? ADMIN_PERMISSION_IDS
        : role === "admin"
          ? ADMIN_PERMISSIONS
          : MODULE_ADMIN_ROLE_DEFINITIONS[role].permissions;
    for (const permission of rolePermissions) granted.add(permission);
  }

  return {
    roles: [...roles],
    permissions: ADMIN_PERMISSION_IDS.filter((permission) => granted.has(permission)),
    isOwner,
  };
}

export function hasAdminPermission(access: AdminAccess, permission: AdminPermission): boolean {
  return access.permissions.includes(permission);
}

export function canAssignAdminRole(access: AdminAccess, role: AdminRole): boolean {
  if (role === "owner" || role === "admin") return access.isOwner;
  return access.isOwner || hasAdminPermission(access, "team.roles.assign");
}
