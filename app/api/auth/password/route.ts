import { handleCredentialChange } from "@/lib/auth/credential-route";

export function POST(request: Request) {
  return handleCredentialChange(request, "password");
}
