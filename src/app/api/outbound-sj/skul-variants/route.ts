import { jsonError, requireApiSession } from "@/lib/api/auth-context";
import { canAccessOutboundUtama } from "@/lib/outbound-sj/access";
import { listOutboundSkulVariants } from "@/lib/outbound-sj/skul-names";

export async function GET(request: Request) {
  try {
    const session = await requireApiSession();
    if (!canAccessOutboundUtama(session.roles, session.allowedModules)) {
      return jsonError(new Error("FORBIDDEN"), 403);
    }
    const skus = new URL(request.url).searchParams.get("skus") ?? "";
    const codes = skus
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const variants = await listOutboundSkulVariants(codes);
    return Response.json({ variants });
  } catch (e) {
    return jsonError(e);
  }
}
