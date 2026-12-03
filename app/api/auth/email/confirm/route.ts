import { handleCredentialChange } from "@/lib/auth/credential-route";

export async function POST(request: Request) {
  return handleCredentialChange(request, "email-confirm");
}
