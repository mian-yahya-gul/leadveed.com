import { forward } from "../_proxy";
export async function POST(req: Request) { return forward("/v1/audits", "POST", await req.json()); }
