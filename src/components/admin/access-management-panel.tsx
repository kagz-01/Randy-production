import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, UserCog, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ACTIVE_MODULE_ADMIN_ROLE_IDS,
  MODULE_ADMIN_ROLE_DEFINITIONS,
  hasAdminPermission,
  type AdminAccess,
  type ModuleAdminRole,
} from "@/lib/admin-access";
import {
  assignAdminModuleRole,
  getMyAdminAccess,
  grantAdminAccess,
  listAdminRoleAssignments,
  revokeAdminAccess,
  revokeAdminModuleRole,
  type AdminAccessAssignmentRow,
} from "@/lib/server/studio";

export function AccessManagementPanel() {
  const [access, setAccess] = useState<AdminAccess | null>(null);
  const [people, setPeople] = useState<AdminAccessAssignmentRow[]>([]);
  const [roleToAssign, setRoleToAssign] = useState<ModuleAdminRole>(
    ACTIVE_MODULE_ADMIN_ROLE_IDS[0],
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [currentAccess, assignments] = await Promise.all([
        getMyAdminAccess(),
        listAdminRoleAssignments(),
      ]);
      setAccess(currentAccess);
      setPeople(assignments);
    } catch (error) {
      console.error("[admin-access] Could not load role assignments", error);
      setLoadError("Role assignments could not be loaded. Try again.");
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh().catch(() => undefined);
  }, [refresh]);

  async function runAction(key: string, action: () => Promise<unknown>, success: string) {
    setBusyKey(key);
    try {
      await action();
      await refresh();
      toast.success(success);
    } catch (error) {
      console.error("[admin-access] Could not update role assignments", error);
      toast.error("The access change could not be confirmed. Refresh the list before retrying.");
    } finally {
      setBusyKey(null);
    }
  }

  const canAssignModuleRoles =
    access !== null && hasAdminPermission(access, "team.roles.assign");
  const canGrantAdmin = access !== null && hasAdminPermission(access, "team.admin.assign");

  return (
    <section className="rounded-xl border border-paper/10 bg-ink/75 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow text-blue-2">Least-privilege access</p>
          <h2 className="mt-2 font-serif text-2xl text-paper">Team permissions</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist">
            Job titles do not grant access. Assign a built-in module role to control what a verified
            team account can do. Every change is recorded.
          </p>
        </div>
        <Button
          type="button"
          variant="line"
          className="min-h-11"
          disabled={loading}
          onClick={() => void refresh().catch(() => undefined)}
        >
          <ShieldCheck className="size-4" aria-hidden="true" />
          Refresh access
        </Button>
      </div>

      <p className="mt-4 rounded-lg border border-paper/10 bg-void/35 p-3 text-xs leading-relaxed text-mist">
        Owners are bootstrapped from verified emails in <code>STUDIO_ADMIN_EMAILS</code> (or the
        legacy <code>STUDIO_ADMIN_EMAIL</code> setting) and cannot be removed here. Only an Owner
        can grant or revoke Admin access; Admins can assign module roles.
      </p>

      {loadError ? (
        <p role="alert" className="mt-4 text-sm text-red-300">
          {loadError}
        </p>
      ) : null}

      {loading ? (
        <p className="mt-5 text-sm text-mist" role="status">
          Loading team permissions…
        </p>
      ) : people.length === 0 ? (
        <p className="mt-5 text-sm text-mist">No accepted team accounts are available yet.</p>
      ) : (
        <ul className="mt-5 divide-y divide-paper/10">
          {people.map((person) => (
            <li
              key={person.user_id}
              className="flex flex-col gap-4 py-4 first:pt-0 md:flex-row md:items-start md:justify-between"
            >
              <div className="min-w-0">
                <p className="break-words font-medium text-paper">
                  {person.display_name || person.email}
                </p>
                <p className="mt-1 break-all text-xs text-mist">{person.email}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {person.profile_role === "admin" ? (
                    <span className="rounded-full border border-blue/25 bg-blue/10 px-2.5 py-1 text-[10px] text-blue-1">
                      Admin
                    </span>
                  ) : null}
                  {person.is_owner ? (
                    <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2.5 py-1 text-[10px] text-amber-100">
                      Owner · protected
                    </span>
                  ) : null}
                  {person.roles.map((role) => (
                    <span
                      key={role}
                      className="inline-flex items-center gap-1 rounded-full border border-paper/10 bg-paper/5 py-1 pl-2.5 pr-1 text-[10px] text-mist"
                    >
                      {MODULE_ADMIN_ROLE_DEFINITIONS[role].label}
                      <button
                        type="button"
                        aria-label={`Remove ${MODULE_ADMIN_ROLE_DEFINITIONS[role].label} from ${person.display_name || person.email}`}
                        className="flex size-6 items-center justify-center rounded-full text-mist hover:bg-paper/10 hover:text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
                        disabled={!canAssignModuleRoles || busyKey === `${person.user_id}:${role}`}
                        onClick={() =>
                          void runAction(
                            `${person.user_id}:${role}`,
                            () =>
                              revokeAdminModuleRole({
                                data: { userId: person.user_id, role },
                              }),
                            `${MODULE_ADMIN_ROLE_DEFINITIONS[role].label} access removed.`,
                          )
                        }
                      >
                        <X className="size-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 md:justify-end">
                {canAssignModuleRoles ? (
                  <>
                    <label className="sr-only" htmlFor={`access-role-${person.user_id}`}>
                      Module role for {person.display_name || person.email}
                    </label>
                    <select
                      id={`access-role-${person.user_id}`}
                      className="min-h-11 min-w-48 rounded-lg border border-paper/15 bg-void px-3 text-sm text-paper focus-visible:outline-2 focus-visible:outline-blue-2"
                      value={roleToAssign}
                      onChange={(event) => setRoleToAssign(event.target.value as ModuleAdminRole)}
                    >
                      {ACTIVE_MODULE_ADMIN_ROLE_IDS.map((role) => (
                        <option key={role} value={role}>
                          {MODULE_ADMIN_ROLE_DEFINITIONS[role].label}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="line"
                      className="min-h-11"
                      disabled={busyKey === `${person.user_id}:assign`}
                      onClick={() =>
                        void runAction(
                          `${person.user_id}:assign`,
                          () =>
                            assignAdminModuleRole({
                              data: { userId: person.user_id, role: roleToAssign },
                            }),
                          `${MODULE_ADMIN_ROLE_DEFINITIONS[roleToAssign].label} access assigned.`,
                        )
                      }
                    >
                      <UserCog className="size-4" aria-hidden="true" />
                      Assign role
                    </Button>
                  </>
                ) : null}

                {canGrantAdmin && !person.is_owner ? (
                  <Button
                    type="button"
                    variant={person.profile_role === "admin" ? "line" : "primary"}
                    className="min-h-11"
                    disabled={busyKey === `${person.user_id}:admin`}
                    onClick={() =>
                      void runAction(
                        `${person.user_id}:admin`,
                        () =>
                          person.profile_role === "admin"
                            ? revokeAdminAccess({ data: { userId: person.user_id } })
                            : grantAdminAccess({ data: { userId: person.user_id } }),
                        person.profile_role === "admin"
                          ? "Admin access revoked."
                          : "Admin access granted.",
                      )
                    }
                  >
                    {person.profile_role === "admin" ? "Revoke Admin" : "Grant Admin"}
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
