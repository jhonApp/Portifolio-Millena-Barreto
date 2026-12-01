import { handleTestCheckout } from "./handler";

export const dynamic = "force-dynamic";

// Approves the order of a test attempt without a payment. Anything else is refused.
export async function POST(request: Request): Promise<Response> {
  return handleTestCheckout(request);
}
