import type { WorkspaceRole } from "@smms/shared";

const ROLE_RANK: Record<WorkspaceRole, number> = {
  viewer: 1,
  editor: 2,
  admin: 3,
  owner: 4,
};

export interface WorkspaceMembership {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
}

export class TenantAccessError extends Error {
  readonly statusCode: 401 | 403;

  constructor(message: string, statusCode: 401 | 403 = 403) {
    super(message);
    this.name = "TenantAccessError";
    this.statusCode = statusCode;
  }
}

export function hasRequiredRole(role: WorkspaceRole, requiredRole: WorkspaceRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[requiredRole];
}

export function assertTenantAccess(
  membership: WorkspaceMembership | null | undefined,
  requestedWorkspaceId: string,
  requiredRole: WorkspaceRole = "viewer",
): WorkspaceMembership {
  if (!membership) {
    throw new TenantAccessError("Workspace membership required", 401);
  }
  if (!requestedWorkspaceId || membership.workspaceId !== requestedWorkspaceId) {
    throw new TenantAccessError("Cross-tenant access denied", 403);
  }
  if (!hasRequiredRole(membership.role, requiredRole)) {
    throw new TenantAccessError(`Requires workspace role '${requiredRole}' or higher`, 403);
  }
  return membership;
}

export function assertResourceBelongsToWorkspace<T extends { workspaceId: string }>(
  resource: T | null | undefined,
  workspaceId: string,
): T {
  if (!resource) {
    throw new TenantAccessError("Resource not found in workspace", 403);
  }
  if (resource.workspaceId !== workspaceId) {
    throw new TenantAccessError("Cross-tenant resource access denied", 403);
  }
  return resource;
}
