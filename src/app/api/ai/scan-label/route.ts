import { model } from "@/lib/ai/model";
import { scanLabel } from "@/lib/ai/scan-label";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Whether the owner of the site has switched this on. */
export const GET = () => Response.json({ ready: model() !== null }, { headers: { "cache-control": "no-store" } });
export const POST = (request: Request) => scanLabel(request, model());
