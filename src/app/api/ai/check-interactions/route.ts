import { model } from "@/lib/ai/model";
import { checkInteractions } from "@/lib/ai/check-interactions";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Whether the owner of the site has switched this on. */
export const GET = () => Response.json({ ready: model() !== null }, { headers: { "cache-control": "no-store" } });
export const POST = (request: Request) => checkInteractions(request, model());
