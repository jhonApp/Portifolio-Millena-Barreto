import { handleResultGalleryPhoto } from "./handler";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { token: string; place: string; position: string } },
): Promise<Response> {
  return handleResultGalleryPhoto(params);
}
