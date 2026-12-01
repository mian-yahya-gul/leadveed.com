import { forward } from "../../_proxy";
export async function GET(_req: Request, { params }: { params: Promise<{ batch: string }> }) {
  const { batch } = await params;
  return forward(`/v1/audits/${encodeURIComponent(batch)}`, "GET");
}
