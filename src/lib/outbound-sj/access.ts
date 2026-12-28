import type { AppModule } from "@/lib/rbac/modules";
import { hasPermission } from "@/lib/rbac/permissions";

export function canAccessOutboundCabang(
  roles: string[],
  allowedModules?: AppModule[] | null
): boolean {
  return hasPermission(roles, "outbound_sj", "VIEW", allowedModules);
}

export function canAccessOutboundUtama(
  roles: string[],
  allowedModules?: AppModule[] | null
): boolean {
  return hasPermission(roles, "outbound_sj_verify", "VIEW", allowedModules);
}

export function canAccessOutboundDocument(
  roles: string[],
  allowedModules?: AppModule[] | null
): boolean {
  return canAccessOutboundCabang(roles, allowedModules) || canAccessOutboundUtama(roles, allowedModules);
}
