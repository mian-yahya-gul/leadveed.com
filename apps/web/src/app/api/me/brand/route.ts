import { forward } from "../../_proxy";
export async function PUT(req: Request) { return forward("/v1/me/brand", "PUT", await req.json()); }
