import assert from "node:assert/strict";
import test from "node:test";
import {
  TenantAccessError,
  assertResourceBelongsToWorkspace,
  assertTenantAccess,
  hasRequiredRole,
} from "../src/tenant.js";

test("role hierarchy orders viewer < editor < admin < owner", () => {
  assert.equal(hasRequiredRole("owner", "admin"), true);
  assert.equal(hasRequiredRole("admin", "editor"), true);
  assert.equal(hasRequiredRole("editor", "viewer"), true);
  assert.equal(hasRequiredRole("viewer", "editor"), false);
  assert.equal(hasRequiredRole("editor", "admin"), false);
  assert.equal(hasRequiredRole("admin", "owner"), false);
});

test("assertTenantAccess enforces membership, workspace isolation, and role", () => {
  const member = { workspaceId: "ws-a", userId: "u-1", role: "editor" as const };
  assert.equal(assertTenantAccess(member, "ws-a", "viewer"), member);
  assert.equal(assertTenantAccess(member, "ws-a", "editor"), member);

  assert.throws(
    () => assertTenantAccess(null, "ws-a", "viewer"),
    (err: unknown) => err instanceof TenantAccessError && err.statusCode === 401,
  );
  assert.throws(
    () => assertTenantAccess(member, "ws-b", "viewer"),
    (err: unknown) => err instanceof TenantAccessError && err.statusCode === 403,
  );
  assert.throws(
    () => assertTenantAccess(member, "ws-a", "admin"),
    (err: unknown) => err instanceof TenantAccessError && err.statusCode === 403,
  );
});

test("assertResourceBelongsToWorkspace blocks cross-tenant reads", () => {
  const post = { id: "p-1", workspaceId: "ws-a" };
  assert.equal(assertResourceBelongsToWorkspace(post, "ws-a"), post);
  assert.throws(
    () => assertResourceBelongsToWorkspace(post, "ws-b"),
    (err: unknown) => err instanceof TenantAccessError && err.statusCode === 403,
  );
  assert.throws(
    () => assertResourceBelongsToWorkspace(null, "ws-a"),
    (err: unknown) => err instanceof TenantAccessError && err.statusCode === 403,
  );
});
