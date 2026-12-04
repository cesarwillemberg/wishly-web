export function inviteLoginHref(token: string): string {
  return `/entrar?next=${encodeURIComponent(`/c/${token}`)}`;
}

export function inviteErrorMessage(status: number | null): string {
  if (status === 403) {
    return "Este convite foi enviado para outro e-mail. Entre com a conta que recebeu o convite.";
  }
  if (status === 404 || status === 410) {
    return "Este convite é inválido, expirou ou foi cancelado. Peça um novo convite a quem compartilhou.";
  }
  if (status === 401) {
    return "Sua sessão expirou. Entre novamente para aceitar o convite.";
  }
  if (status === 402) {
    return "No plano grátis você pode participar de 1 lista de outra pessoa. Saia da outra ou conheça o Wishly Plus.";
  }
  if (status === 429) {
    return "Muitas tentativas. Aguarde um pouco e tente novamente.";
  }
  return "Não foi possível concluir agora. Tente novamente em instantes.";
}

export async function acceptInviteAndNavigate(
  token: string,
  accept: (token: string) => Promise<{ id: string }>,
  invalidate: (queryKey: readonly unknown[]) => Promise<unknown>,
  navigate: (path: string) => void,
): Promise<void> {
  const list = await accept(token);
  await Promise.all([invalidate(["lists"]), invalidate(["list", list.id])]);
  navigate(`/list/${encodeURIComponent(list.id)}`);
}
