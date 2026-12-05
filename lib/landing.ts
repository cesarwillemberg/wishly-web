/**
 * Landing page (`/` without a session): every text and number it shows. Kept free of React so the
 * unit tests can check it; the components in components/landing/ only lay it out. Prices and plan
 * limits always come from lib/plans.ts, so changing them there changes the landing too.
 */
import { formatMoney } from "./money.ts";
import {
  PASS_PRICES,
  PLAN_FEATURES,
  PLUS_PRICES,
  formatCents,
  yearlySavingsPercent,
} from "./plans.ts";

/** Lucide icon names the landing uses; components/landing/icons.tsx maps them to components. */
export type LandingIcon =
  | "bell"
  | "bookmark"
  | "circle-check"
  | "contrast"
  | "folder-tree"
  | "puzzle"
  | "ruler"
  | "share"
  | "smartphone"
  | "wallet";

export type Feature = {
  id: string;
  title: string;
  text: string;
  icon: LandingIcon;
  /** Not available yet: shown with an "Em breve" badge and no link. */
  soon?: boolean;
};

export type Spotlight = {
  id: "link" | "prices" | "share" | "together";
  eyebrow: string;
  title: string;
  text: string;
  points: string[];
};

export type Step = { title: string; text: string };

export type Faq = { question: string; answer: string };

/** Where each button of the landing goes. Sign-up keeps the destination in `next`. */
export const LANDING_LINKS = {
  signUp: "/cadastro",
  signIn: "/entrar",
  plus: "/cadastro?next=%2Fplano",
  santa: "/cadastro?next=%2Famigo-secreto%2Fnovo",
} as const;

/** The in-page sections the header links to, in page order. */
export const LANDING_NAV = [
  { href: "#funcoes", label: "Funções" },
  { href: "#amigo-secreto", label: "Amigo secreto" },
  { href: "#planos", label: "Planos" },
  { href: "#perguntas", label: "Perguntas" },
] as const;

export const HERO = {
  eyebrow: "Grátis para começar",
  title: "Suas listas de desejos, com foto e preço da loja",
  text: "Cole o link de um produto de qualquer loja e o Wishly guarda o nome, a foto e o preço. Mande a lista pelo WhatsApp: quem recebe reserva o presente sem criar conta, e ninguém compra o mesmo item.",
  note: "Grátis. Quem recebe o link não precisa de conta.",
  highlights: ["Aviso de queda de preço", "Reserva sem repetir presente", "Amigo secreto"],
} as const;

export const HOW_IT_WORKS: Step[] = [
  {
    title: "Crie uma lista",
    text: "Dê um nome, como “Aniversário”, “Casa nova” ou “Natal”. Você pode ter listas para cada ocasião.",
  },
  {
    title: "Cole os links",
    text: "Copie o endereço do produto na loja e cole no Wishly. A foto e o preço chegam sozinhos.",
  },
  {
    title: "Mande o link",
    text: "Quem abre vê a lista e reserva um presente. Os outros já veem que ele foi reservado.",
  },
];

export const SPOTLIGHTS: Spotlight[] = [
  {
    id: "link",
    eyebrow: "De qualquer loja",
    title: "Cole o link, o resto vem sozinho",
    text: "O Wishly lê a página do produto e guarda o nome, a foto e o preço numa lista só, mesmo que cada item seja de uma loja diferente.",
    points: [
      "Se a loja não deixar ler a página, o item é salvo mesmo assim e você completa à mão.",
      "Anote cor, tamanho, voltagem, quantidade e prioridade para ninguém errar o presente.",
      "O nome do item abre a página da loja, pronto para comprar.",
    ],
  },
  {
    id: "prices",
    eyebrow: "Alertas de preço",
    title: "Saiba quando o preço cai",
    text: "O Wishly confere os preços dos seus itens de tempos em tempos. Quando um deles fica mais barato, você recebe um aviso no sino.",
    points: [
      "Um e-mail para as quedas maiores, que você desliga quando quiser.",
      "O histórico mostra como o preço mudou desde que você salvou o item.",
      "“Atualizar preço” confere um item na hora.",
    ],
  },
  {
    id: "share",
    eyebrow: "Sem presente repetido",
    title: "Compartilhe sem estragar a surpresa",
    text: "Mande um link da lista para quem vai presentear. A pessoa vê os itens e reserva um deles sem criar conta, e todo mundo vê que aquele já tem dono.",
    points: [
      "Você escolhe se quer ver o que já foi reservado ou manter a surpresa.",
      "Pode desligar as reservas de uma lista ou trocar o link quando quiser.",
      "O link mostra a foto e o nome da lista quando é colado no WhatsApp.",
    ],
  },
  {
    id: "together",
    eyebrow: "Listas em conjunto",
    title: "Monte a lista junto com outras pessoas",
    text: "Convide alguém por e-mail ou por link e escolha o que cada pessoa pode fazer. Bom para casal, família ou um chá de casa nova.",
    points: [
      "Três papéis: Dono, Pode editar e Só pode ver.",
      "Quem pode editar adiciona itens e organiza as categorias.",
      "Quem foi convidado pode sair da lista quando quiser.",
    ],
  },
];

export const LANDING_FEATURES: Feature[] = [
  {
    id: "categories",
    title: "Categorias e subcategorias",
    text: "Separe por cômodo, pessoa ou ocasião, em até cinco níveis. Filtre, busque e ordene como preferir.",
    icon: "folder-tree",
  },
  {
    id: "budget",
    title: "Orçamento da lista",
    text: "Defina quanto quer gastar e acompanhe quanto já foi comprado.",
    icon: "wallet",
  },
  {
    id: "purchased",
    title: "O que já ganhou sai da frente",
    text: "Marque itens como comprados e esconda todos eles com um toque.",
    icon: "circle-check",
  },
  {
    id: "details",
    title: "Detalhes de cada item",
    text: "Cor, tamanho, voltagem, quantidade, prioridade e uma nota para quem vai comprar.",
    icon: "ruler",
  },
  {
    id: "install",
    title: "Instale no celular",
    text: "Adicione o Wishly à tela inicial e abra como um app, sem loja de aplicativos.",
    icon: "smartphone",
  },
  {
    id: "share-sheet",
    title: "Direto do “Compartilhar”",
    text: "No Android, toque em Compartilhar na página da loja e escolha o Wishly para salvar o produto.",
    icon: "share",
  },
  {
    id: "bookmarklet",
    title: "Atalho no navegador",
    text: "Um favorito que salva a página da loja aberta numa lista, também no iPhone.",
    icon: "bookmark",
  },
  {
    id: "extension",
    title: "Extensão para o navegador",
    text: "Salve a página aberta numa lista sem sair da loja.",
    icon: "puzzle",
    soon: true,
  },
  {
    id: "theme",
    title: "Claro ou escuro",
    text: "Escolha o tema ou deixe o Wishly seguir o do seu aparelho.",
    icon: "contrast",
  },
];

export const SANTA = {
  eyebrow: "Amigo secreto",
  title: "O sorteio do amigo secreto, sem papelzinho",
  text: "Crie o grupo, mande o convite pelo WhatsApp e sorteie. Cada pessoa vê só quem tirou e conta o que quer ganhar.",
  steps: [
    {
      title: "Crie o grupo",
      text: "Nome, data e faixa de valor. Só o nome é obrigatório.",
    },
    {
      title: "Chame a turma",
      text: "Mande o convite pelo WhatsApp. Cada pessoa toca no próprio nome, sem criar conta.",
    },
    {
      title: "Sorteie",
      text: "O sorteio é feito pelo Wishly e cada pessoa vê só o nome que tirou.",
    },
  ] satisfies Step[],
  points: [
    "Cada participante escreve seus desejos ou usa uma lista do Wishly.",
    "Diga quem não pode tirar quem, como casais ou irmãos.",
    "Você organiza e também participa do sorteio.",
    "Um aviso marca os desejos fora do valor combinado.",
    "Os dados do grupo são apagados sozinhos depois do evento.",
  ],
} as const;

export type PlanColumn = {
  id: "free" | "plus";
  title: string;
  price: string;
  period: string;
  note?: string;
  features: string[];
};

/** The free plan and Wishly Plus, with the same lines as the /plano page. */
export function landingPlans(): PlanColumn[] {
  return [
    {
      id: "free",
      title: "Grátis",
      price: "R$ 0",
      period: "para sempre",
      features: PLAN_FEATURES.map((feature) => `${feature.label}: ${feature.free}`),
    },
    {
      id: "plus",
      title: "Wishly Plus",
      price: PLUS_PRICES.monthly.label,
      period: PLUS_PRICES.monthly.period,
      note: `ou ${PLUS_PRICES.yearly.label} ${PLUS_PRICES.yearly.period} (economia de ${yearlySavingsPercent()}%)`,
      features: PLAN_FEATURES.map((feature) => `${feature.label}: ${feature.plus}`),
    },
  ];
}

export type PassOffer = { id: "list" | "santa"; title: string; price: string; text: string };

/** One-off passes: a single list or secret Santa group out of the free limits, without Plus. */
export function landingPasses(): PassOffer[] {
  return [
    {
      id: "list",
      title: "Passe de lista",
      price: formatCents(PASS_PRICES.list.cents),
      text: "Uma lista sem limites por 12 meses: compartilhe com quem quiser, ideal para casamento ou chá de casa nova.",
    },
    {
      id: "santa",
      title: "Passe de amigo secreto",
      price: formatCents(PASS_PRICES.santa.cents),
      text: "Um grupo de amigo secreto com até 100 pessoas, que não ocupa o grupo do plano grátis.",
    },
  ];
}

export const PLANS_COPY = {
  title: "Comece grátis. Passe para o Plus quando precisar.",
  text: "O plano grátis cobre uma lista para você e outra para dividir. O Wishly Plus tira os limites para quem organiza presentes o ano todo.",
  plusPayment:
    "Pagamento por cartão, na página segura da Stripe. Cancele quando quiser; em até 7 dias da compra você recebe o valor de volta.",
  passesTitle: "Só precisa de uma lista ou de um amigo secreto?",
  passesText: "Um passe é um pagamento único, por Pix ou cartão, sem assinatura.",
  guests:
    "Quem só abre o link de uma lista, reserva um presente ou entra num amigo secreto pelo link não precisa de conta nem de plano.",
} as const;

export const FAQS: Faq[] = [
  {
    question: "Quem recebe o link precisa criar conta?",
    answer:
      "Não. Quem abre o link de uma lista vê os itens e reserva um presente sem conta. No amigo secreto, cada participante entra pelo link do grupo e toca no próprio nome.",
  },
  {
    question: "Quem fez a lista fica sabendo o que vai ganhar?",
    answer:
      "Só se quiser. Nos ajustes da lista, o dono escolhe se vê o que já foi reservado. Com a opção desligada, a surpresa fica guardada.",
  },
  {
    question: "O Wishly funciona com qualquer loja?",
    answer:
      "Com a maioria. Algumas lojas não deixam ler a página do produto; nesse caso o item é salvo mesmo assim e você completa a foto e o preço à mão.",
  },
  {
    question: "Preciso instalar um aplicativo?",
    answer:
      "Não. O Wishly funciona no navegador do celular e do computador. Se quiser, adicione o site à tela inicial e ele abre como um app.",
  },
  {
    question: "O plano grátis tem prazo?",
    answer:
      "Não. O plano grátis não expira. Os limites dele estão na comparação de planos acima, e você pode passar para o Plus quando precisar.",
  },
  {
    question: "Como funciona o pagamento do Wishly Plus?",
    answer: `Por cartão, na página segura da Stripe: ${PLUS_PRICES.monthly.label} ${PLUS_PRICES.monthly.period} ou ${PLUS_PRICES.yearly.label} ${PLUS_PRICES.yearly.period}. Você cancela quando quiser, nas Configurações, e em até 7 dias da compra recebe o valor de volta.`,
  },
  {
    question: "O que é um passe?",
    answer: `Um pagamento único, por Pix ou cartão, que tira os limites de uma lista por 12 meses (${formatCents(PASS_PRICES.list.cents)}) ou de um amigo secreto (${formatCents(PASS_PRICES.santa.cents)}), sem assinar o Plus.`,
  },
  {
    question: "E se o Plus acabar?",
    answer:
      "Nada é apagado. As listas além do limite do plano grátis ficam só para leitura, e você escolhe quais continuam editáveis. Excluir, deixar de compartilhar e reservar continuam liberados.",
  },
];

/** schema.org FAQPage for the questions above, as search engines read it. */
export function faqJsonLd(faqs: readonly Faq[] = FAQS) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: "pt-BR",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

/** The bell text for a price drop, in the API's format (`bell_body` in app/price_alerts.py). */
export function priceDropText(name: string, before: number, after: number): string {
  const percent = before > 0 ? Math.max(1, Math.round(((before - after) / before) * 100)) : 1;
  return `${name} baixou de ${formatMoney(before, "BRL")} para ${formatMoney(after, "BRL")} (-${percent}%).`;
}
