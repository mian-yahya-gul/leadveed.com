import { forward } from "../../_proxy";
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return forward(`/v1/me/keys/${encodeURIComponent(id)}`, "DELETE");
}
