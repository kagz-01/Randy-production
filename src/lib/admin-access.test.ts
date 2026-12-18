import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAdminAccess,
  canAssignAdminRole,
  hasAdminPermission,
} from "./admin-access.ts";

describe("built-in admin access", () => {
  it("limits content editors to content and media permissions", () => {
    const access = buildAdminAccess("staff", ["content_editor"]);

    assert.equal(hasAdminPermission(access, "content.publish"), true);
    assert.equal(hasAdminPermission(access, "media.manage"), true);
    assert.equal(hasAdminPermission(access, "finance.manage"), false);
    assert.equal(hasAdminPermission(access, "team.roles.assign"), false);
    assert.equal(canAssignAdminRole(access, "admin"), false);
  });

  it("gives administrators module control but reserves Admin grants for Owners", () => {
    const access = buildAdminAccess("admin", []);

    assert.equal(hasAdminPermission(access, "team.roles.assign"), true);
    assert.equal(hasAdminPermission(access, "team.admin.assign"), false);
    assert.equal(canAssignAdminRole(access, "event_manager"), true);
    assert.equal(canAssignAdminRole(access, "admin"), false);
    assert.equal(canAssignAdminRole(access, "owner"), false);
  });

  it("gives Owners all permissions and protects sensitive grants", () => {
    const access = buildAdminAccess("admin", ["owner"]);

    assert.equal(access.isOwner, true);
    assert.equal(hasAdminPermission(access, "team.admin.assign"), true);
    assert.equal(hasAdminPermission(access, "settings.manage"), true);
    assert.equal(canAssignAdminRole(access, "admin"), true);
    assert.equal(canAssignAdminRole(access, "owner"), true);
  });

  it("combines multiple module roles without widening them to Admin", () => {
    const access = buildAdminAccess("staff", ["event_manager", "finance_manager"]);

    assert.equal(hasAdminPermission(access, "events.publish"), true);
    assert.equal(hasAdminPermission(access, "finance.manage"), true);
    assert.equal(hasAdminPermission(access, "content.publish"), false);
    assert.equal(hasAdminPermission(access, "team.admin.assign"), false);
  });
});
