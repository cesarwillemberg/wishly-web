/**
 * First draft of the Terms of Use and the Privacy Policy, in pt-BR. It describes what the code does
 * today (what is collected, who receives it, how it is protected) and nothing more, but it is a draft:
 * a lawyer must review it before real sign-ups, and `lib/legal.ts` keeps the production build from
 * shipping while a `[PREENCHER]` is left. Change the versions in `lib/legal.ts` and in the API when
 * a text changes, so everyone accepts the new one.
 */
import { LEGAL_DETAILS } from "./legal.ts";
import { PASS_PRICES, PLUS_PRICES } from "./plans.ts";

export type LegalSection = { title: string; paragraphs?: string[]; items?: string[] };

type Details = typeof LEGAL_DETAILS;

export function termsSections(details: Details = LEGAL_DETAILS): LegalSection[] {
  return [
    {
      title: "1. Aceitação",
      paragraphs: [
        "Estes Termos de Uso valem para o site e para os aplicativos do Wishly. Ao criar uma conta, você declara que leu e aceita estes Termos e a Política de Privacidade. Se não concordar, não use o Wishly.",
      ],
    },
    {
      title: "2. O que é o Wishly",
      paragraphs: [
        "O Wishly é um serviço para montar listas de desejos com links de lojas, compartilhá-las com outras pessoas e combinar quem dará cada presente. O Wishly não vende produtos e não participa de nenhuma compra.",
      ],
    },
    {
      title: "3. Sua conta",
      items: [
        "É preciso ter pelo menos 13 anos. Quem tem menos de 18 anos deve usar o Wishly com o conhecimento e a autorização de um responsável.",
        "Você informa dados verdadeiros e os mantém atualizados. O e-mail precisa ser confirmado com um código antes do primeiro acesso.",
        "Você guarda a sua senha em segredo e responde pelo que acontece na sua conta. Se suspeitar de uso indevido, troque a senha e avise o Wishly.",
        "Um e-mail e um CPF só podem estar em uma conta.",
      ],
    },
    {
      title: "4. Listas, compartilhamento e reservas",
      paragraphs: [
        "Quem recebe o link público de uma lista vê o nome da lista, os itens, as fotos, os preços e as reservas, sem precisar de conta. Quem recebe um link de convite pode entrar na lista como pessoa que edita ou que só vê, conforme o convite. Você decide com quem compartilha e pode desligar ou trocar o link a qualquer momento.",
        "Quem reserva um presente numa lista pública pode fazê-lo sem conta. O dono da lista só vê quem reservou se ativar essa opção nas configurações da lista.",
      ],
    },
    {
      title: "5. Lojas, preços e fotos",
      paragraphs: [
        "O Wishly lê as páginas de produto das lojas para mostrar foto e preço. Essas informações pertencem às lojas, podem estar desatualizadas ou incorretas e servem só de referência. Confira sempre o preço e a disponibilidade na loja. O Wishly não se responsabiliza por compras, entregas, trocas ou pagamentos feitos em lojas.",
        "Alguns links para lojas levam um código de parceria (afiliado): se alguém comprar por eles, a loja pode pagar uma comissão ao Wishly. O preço para quem compra é o mesmo, e o link que você salvou não muda. Contamos quantas vezes cada loja é aberta pelos links, sem guardar quem clicou nem qual item.",
      ],
    },
    {
      title: "6. Planos, assinatura e pagamentos",
      paragraphs: [
        "O Wishly tem um plano grátis e uma assinatura, o Wishly Plus. No plano grátis você pode ter 2 listas suas (contando a “Minha lista”), compartilhar 1 delas, participar de 1 lista de outra pessoa e organizar 1 amigo secreto por vez, com até 8 pessoas. O Wishly Plus tira esses limites, e o amigo secreto pode ter até 100 pessoas. Quem só abre o link de uma lista, reserva um presente ou entra num amigo secreto pelo link não precisa de conta nem de plano.",
        `O Wishly Plus custa ${PLUS_PRICES.monthly.label} por mês ou ${PLUS_PRICES.yearly.label} por ano. No cartão, o valor é cobrado no início de cada período e a assinatura renova sozinha até você cancelar; o cancelamento é feito em Configurações, em “Gerenciar assinatura”, vale no fim do período já pago e não tem multa. O plano anual também pode ser pago por Pix, num pagamento único que libera o Wishly Plus por 12 meses, sem renovação automática: perto do fim avisamos no site e por e-mail, e você decide se paga mais um ano. Pagar outro ano por Pix antes do fim soma 12 meses ao que já estava pago. Se você assinar no cartão enquanto um ano pago por Pix ainda vale, a primeira cobrança no cartão só acontece quando esse ano terminar. O pagamento é feito na página da Stripe, que processa a cobrança; o Wishly não vê nem guarda os dados do seu cartão nem da sua conta bancária.`,
        `Você pode desistir da compra em até 7 dias depois do pagamento e receber o valor de volta, como prevê o Código de Defesa do Consumidor (art. 49). Para isso, escreva para ${details.contactEmail}. Se o preço mudar, avisaremos com pelo menos 30 dias de antecedência, e o novo valor só vale a partir da renovação seguinte ou do próximo pagamento por Pix.`,
        `Quem não quer assinar pode liberar um evento com um pagamento único, por cartão ou Pix: ${PASS_PRICES.list.label} tiram uma lista dos limites por 12 meses, e ${PASS_PRICES.santa.label} tiram um amigo secreto dos limites até ele ser apagado (até 100 pessoas). O passe vale só para aquela lista ou aquele grupo, não é renovado e segue o mesmo direito de desistência de 7 dias.`,
        `Os eventos personalizados (chá de bebê, aniversário, vaquinha, ajuda, doação e outros) são publicados com o Wishly Plus ou com o passe de evento, de ${PASS_PRICES.event.label} por evento, para qualquer conta, inclusive as criadas antes do início dos planos. Sem um dos dois, o evento fica como rascunho, visível só para quem o criou. O passe vale até o evento ser apagado. Quando o Wishly Plus termina, os eventos publicados com ele ficam só para leitura: a página continua no ar e os convidados continuam respondendo, e um passe libera a edição de novo. Na vaquinha, na ajuda e na doação, o dinheiro vai direto para a chave Pix informada por quem organiza; o Wishly não recebe, não guarda e não repassa nenhum valor, e não responde pelo uso do dinheiro arrecadado.`,
        "Quando o Wishly Plus termina, nada é apagado: as listas que passam dos limites do plano grátis ficam só para leitura. Você continua vendo, compartilhando, esvaziando e excluindo essas listas, e escolhe em Configurações quais continuam editáveis. Contas criadas antes do início dos planos mantêm o que já tinham, mas não criam nada além dos limites.",
      ],
    },
    {
      title: "7. Uso permitido",
      paragraphs: ["Você concorda em não:"],
      items: [
        "usar o Wishly para fins ilegais, para enganar ou assediar outras pessoas;",
        "tentar acessar contas, dados ou sistemas que não são seus, nem testar a segurança do serviço sem autorização por escrito;",
        "enviar conteúdo que viole direitos de terceiros ou a lei;",
        "usar programas automáticos para criar contas, enviar pedidos em massa ou copiar o serviço.",
      ],
    },
    {
      title: "8. Conteúdo e propriedade intelectual",
      paragraphs: [
        "O que você cadastra (nomes de listas, itens, notas, foto de perfil) continua sendo seu. Você nos autoriza a guardar e exibir esse conteúdo para prestar o serviço, inclusive para as pessoas com quem você compartilhar. A marca, o visual e o código do Wishly pertencem aos seus titulares e não podem ser copiados sem autorização.",
      ],
    },
    {
      title: "9. Disponibilidade e mudanças no serviço",
      paragraphs: [
        "Trabalhamos para manter o Wishly no ar, mas ele pode ficar indisponível por manutenção, falhas de terceiros ou por motivos fora do nosso controle. Podemos mudar ou encerrar funcionalidades, avisando com antecedência razoável quando a mudança afetar o uso de forma relevante.",
      ],
    },
    {
      title: "10. Encerramento",
      paragraphs: [
        `Você pode parar de usar o Wishly quando quiser. Para excluir a conta e os dados ligados a ela, escreva para ${details.contactEmail}. Podemos suspender ou encerrar contas que violem estes Termos, com aviso quando possível.`,
      ],
    },
    {
      title: "11. Responsabilidade",
      paragraphs: [
        "O Wishly é oferecido como está. Na medida permitida pela lei, não respondemos por danos indiretos, perda de oportunidades, ou por atos de lojas e de outras pessoas que usem o serviço. Nada nestes Termos limita direitos que a lei garante a você como consumidor.",
      ],
    },
    {
      title: "12. Mudanças nestes Termos",
      paragraphs: [
        "Podemos atualizar estes Termos. Cada versão tem uma data e um número. Quando houver mudança relevante, pediremos que você aceite a nova versão para continuar.",
      ],
    },
    {
      title: "13. Lei aplicável e foro",
      paragraphs: [
        `Estes Termos seguem as leis do Brasil. Fica eleito o foro de ${details.forum} para resolver conflitos, ressalvado o direito do consumidor de acionar o foro do seu domicílio.`,
      ],
    },
    {
      title: "14. Contato",
      paragraphs: [`Dúvidas sobre estes Termos: ${details.contactEmail}.`],
    },
  ];
}

export function privacySections(details: Details = LEGAL_DETAILS): LegalSection[] {
  return [
    {
      title: "1. Quem somos",
      paragraphs: [
        `O controlador dos seus dados pessoais é ${details.controller}. Para falar sobre privacidade, inclusive para exercer os seus direitos, escreva para ${details.contactEmail}.`,
        "Esta política segue a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, a LGPD).",
      ],
    },
    {
      title: "2. Quais dados coletamos",
      items: [
        "Cadastro: nome completo, e-mail, data de nascimento, gênero, endereço e, para quem mora no Brasil, o CPF.",
        "Conta e segurança: a senha (guardada só como um código irreversível, nunca em texto), a data de confirmação do e-mail, as versões dos Termos e da Política que você aceitou e quando, e o número IP usado para limitar tentativas abusivas.",
        "Uso: listas, itens, categorias, notas, reservas, avisos de preço, foto de perfil e as suas preferências (por exemplo, receber e-mails de queda de preço).",
        "Assinatura: se você assinar o Wishly Plus, os identificadores de cliente e de assinatura na Stripe, a situação da assinatura, até quando ela vale e quais listas você escolheu manter editáveis. Se você pagar um ano por Pix, guardamos o identificador desse pagamento na Stripe, quando ele começou, até quando vale e se o aviso de fim já foi enviado. Os dados do cartão e do Pix ficam só com a Stripe.",
        "Dados técnicos: um cookie de sessão que mantém você conectado e preferências guardadas no navegador, como o tema e o andamento do tour de boas-vindas.",
        "Amigo secreto: o organizador informa o nome do grupo, a data, o valor do presente, os nomes das pessoas e as restrições do sorteio. Quem participa não precisa de conta: usa o nome que está no grupo (ou o digita ao entrar); o organizador que também participa fica ligado à própria conta e entra por ela, sem link pessoal. Cada participante pode montar uma lista de desejos (o que quer, um link e um preço aproximado) e, se quiser, informa um e-mail para receber o link pessoal e o aviso do sorteio.",
      ],
    },
    {
      title: "3. Para que usamos e em que base legal",
      items: [
        "Criar e manter a sua conta, confirmar o e-mail e permitir o acesso: execução do contrato (art. 7º, V).",
        "Mostrar as suas listas, calcular totais, ler preços e fotos das lojas e enviar avisos de preço que você ativou: execução do contrato.",
        "Enviar os e-mails necessários à conta (código de confirmação, recuperação e troca de senha, aviso de troca de e-mail, aviso de fim do Wishly Plus pago por Pix): execução do contrato e segurança.",
        "Cobrar a assinatura do Wishly Plus e aplicar os limites de cada plano: execução do contrato. Guardar os registros de pagamento: cumprimento de obrigação legal.",
        "Evitar fraudes, contas duplicadas e abuso (o CPF, por exemplo, impede mais de uma conta pela mesma pessoa; o IP limita tentativas): legítimo interesse (art. 7º, IX).",
        "Guardar o aceite dos Termos e da Política e cumprir obrigações legais: cumprimento de obrigação legal e exercício regular de direitos.",
        "Medir o uso do site e a eficácia de anúncios com ferramentas de terceiros (estatísticas e marketing): consentimento (art. 7º, I), que você dá ou recusa no aviso de cookies e pode retirar quando quiser.",
        "Fazer o sorteio do amigo secreto e mostrar a cada pessoa quem ela tirou e a lista de desejos de quem foi tirado: legítimo interesse (art. 7º, IX), para prestar o serviço que o organizador e o grupo pediram.",
        "Enviar por e-mail o link pessoal e o aviso do sorteio do amigo secreto: consentimento (art. 7º, I), dado ao marcar a opção e retirado a qualquer momento em “Parar de receber”.",
      ],
      paragraphs: [
        "Não usamos a sua data de nascimento nem o seu gênero para outra finalidade além de confirmar a idade mínima e conhecer o perfil geral de quem usa o Wishly. Não vendemos dados pessoais.",
      ],
    },
    {
      title: "4. Com quem compartilhamos",
      paragraphs: [
        "Usamos empresas que tratam dados em nosso nome, só para o que for necessário ao serviço:",
      ],
      items: [
        "Vercel: hospedagem do site e medição de desempenho.",
        "Render: hospedagem da API do Wishly.",
        "Neon: banco de dados onde as informações ficam guardadas.",
        "Resend: envio dos e-mails da conta, dos avisos de preço e do amigo secreto (recebe o e-mail do destinatário e o conteúdo da mensagem).",
        "Stripe: processa os pagamentos do Wishly Plus e dos passes de evento, por cartão ou Pix (recebe o seu e-mail e os dados de pagamento que você digitar na página dela).",
        "ViaCEP e BrasilAPI: consulta de endereço pelo CEP digitado (recebem só o CEP).",
        "ScraperAPI: leitura de páginas de lojas que bloqueiam a leitura direta (recebe só o endereço do produto, sem dados da sua conta).",
      ],
    },
    {
      title: "5. O que outras pessoas veem",
      paragraphs: [
        "Quem participa de uma lista com você vê o seu nome de exibição, a sua foto e o seu e-mail. Quem abre o link público de uma lista vê a lista e os itens, mas não os seus dados de cadastro. O CPF, a data de nascimento, o gênero e o endereço nunca aparecem para outras pessoas. O CPF aparece para você sempre mascarado (por exemplo, ***.456.789-**).",
        "No amigo secreto, o organizador vê os nomes e se cada pessoa já entrou, já viu o resultado e tem lista, mas nunca vê quem tirou quem, os links pessoais nem os e-mails. Cada participante vê só quem tirou e a lista de desejos dessa pessoa. Quem usa uma lista do Wishly no amigo secreto deixa os itens ainda não comprados dessa lista visíveis para quem a tirou, sem dados de reservas.",
        "Num evento personalizado, quem tem o link vê o que o organizador publicou, inclusive a chave Pix e o nome e a cidade de quem recebe, e os itens ainda não comprados da lista ligada. Quem responde informa um nome, a resposta (vou, talvez ou não vou) e, se quiser, um recado. O organizador vê todas as respostas e recados; os outros convidados só veem os nomes de quem vai e os recados se o organizador ligar essas opções. Quem responde sem conta é reconhecido por um código guardado só no próprio navegador. O organizador recebe avisos no sino e, se quiser, um resumo diário por e-mail com os nomes e os recados.",
      ],
    },
    {
      title: "6. Onde os dados ficam",
      paragraphs: [
        "Os serviços acima podem manter servidores fora do Brasil. Nesses casos, a transferência acontece com as garantias previstas na LGPD (art. 33), e escolhemos fornecedores que adotam medidas de segurança compatíveis.",
      ],
    },
    {
      title: "7. Por quanto tempo guardamos",
      paragraphs: [
        "Guardamos os dados enquanto a sua conta existir. Ao excluir a conta, apagamos ou anonimizamos os dados, salvo os que precisarmos manter para cumprir obrigação legal ou para nos defender em processos. Cadastros cujo e-mail nunca foi confirmado podem ser removidos. Os códigos de confirmação e os links de recuperação valem por pouco tempo e depois deixam de funcionar.",
        "Os grupos de amigo secreto, com os nomes, as listas de desejos, os e-mails e o sorteio de todos os participantes, são apagados 60 dias depois da data do evento, ou 120 dias depois da criação quando o grupo não tem data. A data exata aparece no próprio grupo e nos e-mails dele. O organizador pode excluir o grupo antes disso.",
        "Os eventos personalizados, com as respostas e os recados, são apagados 180 dias depois da data do evento, ou um ano depois de publicados quando não têm data. Um rascunho que nunca foi publicado é apagado 30 dias depois da criação. O organizador pode excluir o evento antes disso, e cada convidado pode apagar a própria resposta.",
      ],
    },
    {
      title: "8. Como protegemos",
      items: [
        "A senha é guardada com Argon2, um método de proteção que não permite recuperar o texto original.",
        "O CPF é guardado criptografado, e a chave fica separada do banco de dados.",
        "Códigos de confirmação e links de recuperação têm prazo curto, valem uma única vez e têm limite de tentativas.",
        "A conexão com o site e com a API é protegida por HTTPS, e há limites contra tentativas em excesso de entrar e de pedir e-mails.",
        "A sessão fica num cookie que o navegador não deixa os scripts da página lerem.",
      ],
      paragraphs: [
        "Nenhum sistema é totalmente imune a falhas. Se houver um incidente de segurança que possa trazer risco relevante a você, avisaremos você e a Autoridade Nacional de Proteção de Dados, como a lei determina.",
      ],
    },
    {
      title: "9. Seus direitos",
      paragraphs: [
        `Pela LGPD (art. 18), você pode pedir, a qualquer momento: confirmar que tratamos seus dados; acessá-los; corrigi-los; anonimizar, bloquear ou eliminar dados desnecessários; levar os dados a outro serviço; saber com quem os compartilhamos; e revogar um consentimento. Você corrige a maior parte dos dados em Configurações. Para os demais pedidos, escreva para ${details.contactEmail}. Respondemos no prazo da lei. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).`,
      ],
    },
    {
      title: "10. Cookies e armazenamento no navegador",
      paragraphs: [
        "Cookies necessários não dependem de consentimento e ficam sempre ativos. Cookies de estatísticas e de marketing só são usados se você permitir no aviso que aparece na primeira visita. Recusar não impede o uso do Wishly.",
        "Você pode mudar a escolha a qualquer momento em Configurações ou no link “Preferências de cookies” no fim desta página. Ao retirar uma permissão, apagamos os cookies dessas ferramentas e recarregamos a página. Pedimos a sua escolha de novo a cada 12 meses ou quando mudarmos as ferramentas.",
        "Também guardamos no navegador, sem enviar a ninguém, o tema escolhido, o andamento do tour de boas-vindas, os dados de reservas anônimas de presentes e o link pessoal de cada amigo secreto em que você entrou.",
        "A medição de acessos e de desempenho do site feita pela Vercel (Vercel Web Analytics e Speed Insights) não usa cookies. Antes do envio, removemos dos endereços das páginas os códigos de convite, de listas compartilhadas e de grupos de amigo secreto.",
      ],
      items: [
        "Necessários, wishly_session: mantém você conectado. Dura 30 dias com “Manter conectado”, ou até fechar o navegador sem ele.",
        "Necessários, wishly_pending: guarda o cadastro enquanto você confirma o e-mail. Dura 1 hora.",
        "Necessários, wishly_consent: lembra a sua escolha sobre cookies. Dura 12 meses.",
        "Estatísticas, Google Analytics 4 (_ga e _ga_*) e Microsoft Clarity (_clck e _clsk): mostram como o site é usado. Duram até 13 meses, conforme a ferramenta.",
        "Marketing, Google Ads (_gcl_*) e Meta Pixel (_fbp): medem anúncios e a chegada de visitantes por eles. Duram até 3 meses, conforme a ferramenta.",
      ],
    },
    {
      title: "11. Crianças e adolescentes",
      paragraphs: [
        "O Wishly é para pessoas com 13 anos ou mais. Adolescentes devem usar o serviço com o conhecimento de um responsável, e tratamos os seus dados sempre no seu melhor interesse. Se perceber que uma criança menor de 13 anos criou uma conta, avise-nos para que a removamos.",
      ],
    },
    {
      title: "12. Mudanças nesta política",
      paragraphs: [
        "Podemos atualizar esta política. Cada versão tem número e data. Quando a mudança for relevante, avisaremos e pediremos o seu aceite da nova versão.",
      ],
    },
  ];
}
