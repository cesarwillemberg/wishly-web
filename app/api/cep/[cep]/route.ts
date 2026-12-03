import { NextResponse } from "next/server";

import { lookupCep } from "@/lib/api/cep";
import { rejectBots } from "@/lib/bot-check";
import { cepDigits } from "@/lib/cep";

type RouteContext = { params: Promise<{ cep: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const refusal = await rejectBots();
  if (refusal) return refusal;
  const cep = cepDigits((await context.params).cep);
  if (cep.length !== 8) {
    return NextResponse.json({ message: "Informe um CEP com 8 números." }, { status: 400 });
  }
  const result = await lookupCep(cep);
  if (result.status === "found") {
    // A CEP rarely changes, so the browser may keep the answer for an hour.
    return NextResponse.json(result.address, {
      headers: { "cache-control": "private, max-age=3600" },
    });
  }
  if (result.status === "not_found") {
    return NextResponse.json(
      { message: "CEP não encontrado. Confira os números ou preencha o endereço." },
      { status: 404, headers: { "cache-control": "no-store" } },
    );
  }
  return NextResponse.json(
    { message: "Não foi possível buscar o CEP agora. Preencha o endereço." },
    { status: 503, headers: { "cache-control": "no-store" } },
  );
}
