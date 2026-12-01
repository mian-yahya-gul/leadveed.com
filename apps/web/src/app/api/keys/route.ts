import { forward } from "../_proxy";
export async function GET() { return forward("/v1/me/keys", "GET"); }
export async function POST(req: Request) { return forward("/v1/me/keys", "POST", await req.json()); }
