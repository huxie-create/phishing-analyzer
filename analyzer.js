import PostalMime from "postal-mime";
import { prepareMessage, MAX_BYTES } from "./email-input.js";
import { readHtml } from "./html-reader.js";
import { contentSignals } from "./content-signals.js";
import { softwareSignals } from "./software-signals.js";
import { inspectPdf, PDF_LIMITS } from "./pdf-reader.js";
import { inspectCalendar } from "./calendar-reader.js";
import { domainKey } from "./software-signals.js";
import { linkedActions } from "./linked-actions.js";
import { assess } from "./assessment.js";
import { financialContext } from "./financial-context.js";

export { MAX_BYTES };
export const RULES_VERSION = "3.3.0";
const riskyExtension =
  /\.(zip|rar|exe|js|vbs|docm|html?|svg|iso|img|lnk|scr|bat|cmd|ps1|msi)$/i;
const unique = (values) => [...new Set(values)];
const domain = (email) =>
  email?.includes("@") ? email.split("@").pop().trim().toLowerCase() : "";
export const classify = (score) =>
  score >= 6 ? "ALTO RISCO" : score >= 3 ? "MÉDIO RISCO" : "BAIXO RISCO";

// Lê a mensagem em memória. Nenhum link ou anexo é executado.
export async function analyze(input, options = {}) {
  const raw = prepareMessage(input, options);
  const mail = await PostalMime.parse(raw, {
    maxNestingDepth: 12,
    maxPartCount: 100,
    maxHeadersSize: 262144,
    maxRfc822NestingDepth: 0,
  });
  const html = readHtml(mail.html);
  // Examina as duas representações. Cada regra continua somando só uma vez.
  const body = [mail.text, html.text].filter(Boolean).join("\n");
  const representations = [];
  if (mail.text?.trim()) representations.push("texto simples");
  if (mail.html?.trim()) representations.push("HTML");
  const notes = [];
  const compact = (value) => value.replace(/\s+/g, " ").trim();
  if (
    mail.text?.trim() &&
    mail.html?.trim() &&
    compact(mail.text) !== compact(html.text)
  ) {
    notes.push(
      "As versões de texto simples e HTML diferem; ambas foram examinadas. A diferença sozinha não soma pontos.",
    );
  }
  const sender = mail.from?.address || "";
  const reply = mail.replyTo?.[0]?.address || "";
  const links = unique([
    ...html.links,
    ...(body.match(/https?:\/\/[^\s<>"']+/gi) || []).map((s) =>
      s.replace(/[.,;)]+$/, ""),
    ),
  ]);
  const attachments = (mail.attachments || []).map(
    (a) => a.filename || "sem nome",
  );
  const pdfChecks = [];
  const calendarChecks = [];
  for (const attachment of mail.attachments || []) {
    if (attachment.mimeType?.toLowerCase() === "text/calendar" || /\.ics$/i.test(attachment.filename || "")) {
      calendarChecks.push(inspectCalendar(attachment.content, attachment.filename || "convite.ics"));
      continue;
    }
    if (
      attachment.mimeType?.toLowerCase() !== "application/pdf" &&
      !/\.pdf$/i.test(attachment.filename || "")
    )
      continue;
    const filename = attachment.filename || "PDF sem nome";
    pdfChecks.push(
      pdfChecks.length < PDF_LIMITS.files
        ? await inspectPdf(attachment.content, filename)
        : {
            filename,
            status: "não analisado",
            error: "limite de 3 PDFs por mensagem",
            links: [],
            largeLinks: [],
          },
    );
  }
  links.push(...pdfChecks.flatMap((pdf) => pdf.links));
  links.push(...calendarChecks.flatMap(item => item.links));
  if (pdfChecks.some((pdf) => pdf.status === "inspecionado"))
    representations.push("PDF (texto e links)");
  if (calendarChecks.some(item => item.status === "inspecionado")) representations.push("calendário ICS");
  const signals = contentSignals([mail.subject || "", body, ...pdfChecks.map(p => p.text || ""), ...calendarChecks.map(c => c.text)].join(".\n"));
  if (signals.indirectRecovery) signals.secretRequest ||= "verificação pendente da frase de recuperação com pedido de ação";
  const navigation = [...html.navigationLinks, ...(body.match(/https?:\/\/[^\s<>"']+/gi) || []), ...pdfChecks.flatMap(p => p.links), ...calendarChecks.flatMap(c => c.links)];
  const external = navigation.filter(value => {
    try { return !domain(sender) || domainKey(new URL(value).hostname) !== domainKey(domain(sender)); } catch { return false; }
  });
  const mentions = unique(
    [...body.matchAll(/^Anexo:[ \t]*([^\n]+)$/gim)].map((m) => m[1].trim()),
  );
  const evidence = [];
  const add = (title, detail, reason, points = 2) =>
    evidence.push({ title, detail, reason, points });
  if (domain(sender) && domain(reply) && domain(sender) !== domain(reply)) {
    add(
      "Resposta em outro domínio",
      `${domain(sender)} → ${domain(reply)}`,
      "As respostas podem ir para uma organização diferente. Serviços legítimos também podem usar domínios distintos.",
    );
  }
  const urgency = signals.urgency;
  if (urgency.length)
    add(
      "Pressão para agir rápido",
      urgency.join(", "),
      "A urgência pode reduzir o tempo disponível para conferir uma solicitação.",
    );
  const claimedDomains = [...`${mail.from?.name || ""} ${mail.subject || ""}`.matchAll(/\b[\w.+-]+@([a-z0-9.-]+\.[a-z]{2,})\b/gi)].map(m => m[1]);
  const identityMismatch = claimedDomains.some(host => domain(sender) && domainKey(host) !== domainKey(domain(sender)));
  const software = softwareSignals(signals.text, domain(sender), navigation);
  if (software && (identityMismatch || html.mismatches.length || software.deceptiveHost || software.securityScan))
    add(
      "Atualização ou execução com destino externo suspeito",
      `${software.action}; destinos: ${software.hosts.join(", ")}`,
      "O pedido de software combina destino externo com identidade divergente, endereço disfarçado ou convite para varredura de segurança. Uma CDN externa sozinha não confirma fraude.",
    );
  const pdfLinks = pdfChecks.flatMap((pdf) =>
    pdf.largeLinks.filter(link => {
      try { return (pdf.text || "").trim().length < 60 && domainKey(new URL(link.url).hostname) !== domainKey(domain(sender)); } catch { return false; }
    }).map(
      (link) =>
        `${pdf.filename}: página ${link.page}, área clicável de ${link.coverage}% → ${link.url}`,
    ),
  );
  if (pdfLinks.length)
    add(
      "PDF com pouco texto e grande área para outro domínio",
      pdfLinks.join("; "),
      "A página tem pouco texto extraível e uma grande área que leva para outra organização. A combinação pede revisão; tamanho do link sozinho não soma pontos.",
      4,
    );
  const credentials = signals.credentials;
  if (signals.secretRequest) credentials.push("pedido de frase de recuperação");
  if (signals.credentialTransfer) credentials.push(signals.credentialTransfer);
  if (html.passwordFields) credentials.push("campo de senha no HTML do e-mail");
  if (credentials.length)
    add(
      "Pedido de credenciais ou confirmação de acesso",
      credentials.join(", "),
      "Um pedido de acesso merece conferência. Solicitar envio de senha/código, frase de recuperação ou usar formulário de senha dentro do e-mail soma 4. Menções isoladas e orientações negativas não pontuam.",
      signals.secretRequest || signals.credentialTransfer || html.passwordFields ? 4 : 2,
    );
  if (html.mismatches.length)
    add(
      "URL exibida difere do destino",
      html.mismatches.join("; "),
      "O endereço escrito no link aponta para outro host. Redirecionadores legítimos também podem causar essa diferença; confirme por um canal conhecido.",
    );
  // Confirmar identidade (assinatura, consulta etc.) sozinho não equivale a entregar acesso.
  const accessCredentials = credentials.some(item => !/\b(?:identidade|identify yourself|identification|required|really you)\b/i.test(item));
  if (accessCredentials && external.length && !urgency.length && !html.passwordFields && !signals.secretRequest && !signals.credentialTransfer)
    add("Confirmação de acesso com destino externo", "O pedido acompanha link fora da organização do remetente.", "Pedidos de acesso em serviços terceiros precisam ser confirmados por outro canal.");
  if (!sender && reply && credentials.length)
    add("Pedido de acesso sem remetente válido", `Resposta indicada: ${reply}`, "A mensagem pede confirmação de identidade, mas não fornece um endereço de origem válido.");
  if (signals.paymentChange)
    add("Mudança de destino de pagamento", "Solicitação de nova conta bancária, chave PIX ou dados para transferência.", "Até uma conta de fornecedor autenticada pode estar comprometida. Confirme a alteração por telefone conhecido.", 4);
  if (signals.giftCardRequest)
    add("Compra de cartões-presente com envio dos códigos", signals.giftCardRequest, "O código permite resgatar o saldo. Pedidos por e-mail em nome de uma chefia devem ser confirmados por um canal conhecido.", 4);
  if (signals.mailboxConsent) {
    notes.push("Permissões sensíveis: o aplicativo pede leitura ampla e acesso persistente aos e-mails. Confirme fornecedor e escopo por um canal conhecido. O texto não comprova autorização; essa permissão isolada não soma pontos de phishing.");
    if (signals.limitedPurpose)
      add("Permissões de e-mail incompatíveis com a finalidade", `${signals.limitedPurpose}; ${signals.mailboxConsent}`, "Abrir um documento ou fatura não justifica ler toda a caixa postal e manter acesso a ela. A incompatibilidade exige revisão. Alegações de aprovação não anulam esse sinal.", 4);
  }
  if (signals.externalScan && external.length)
    add("Varredura de dispositivo solicitada com link externo", signals.externalScan, "A mensagem orienta uma varredura de segurança e inclui navegação para outra organização. Confirme usando a ferramenta de segurança instalada; a combinação não comprova malware.", 4);
  if (signals.unsafeSupport)
    add("Suporte solicita desativação de proteção", signals.unsafeSupport, "Desativar antivírus ou firewall durante instalação ou controle remoto pode facilitar comprometimento. Confirme a necessidade por um canal conhecido.", 4);
  if (signals.covertTransfer)
    add("Transferência de fundos ocultos para conta pessoal", signals.covertTransfer, "A mensagem combina envio de fundos para a conta do destinatário com ocultação de rastros ou falta de beneficiário. Esse arranjo é compatível com fraude financeira.", 4);
  if (signals.secretPayment)
    add("Transferência sigilosa com bloqueio de confirmação", signals.secretPayment, "O pedido de dinheiro combina segredo e orientação para não telefonar ou contatar alguém. Confirme por um canal conhecido antes de transferir.", 4);
  if (signals.activeDocument)
    add("Documento solicita habilitação de macros", signals.activeDocument, "Habilitar macros ou conteúdo ativo pode executar código. O pedido exige revisão; a ferramenta não executa nem verifica o arquivo Office.", 4);
  if (signals.processPayment)
    add("Encerramento de processo condicionado a PIX por mensagem", signals.processPayment, "A mensagem condiciona o encerramento de processo a PIX e pede comprovante em resposta. Confira órgão, processo e cobrança por um canal conhecido; isso não comprova fraude.", 4);
  evidence.push(...linkedActions({text:signals.text,senderDomain:domain(sender),links:navigation,anchors:html.anchors}));
  evidence.push(...financialContext(signals.text,{external:external.length>0,replyMismatch:!!domain(sender)&&!!domain(reply)&&domainKey(domain(sender))!==domainKey(domain(reply)),mixedWords:signals.mixedWords,notes}));
  if (signals.foundWallet)
    add("Carteira encontrada com credenciais e promessa de retirada", "Saldo em criptomoeda, acesso fornecido e convite para sacar dinheiro supostamente encontrado.", "Essa combinação é uma isca de acesso a saldo. Não demonstra que o dinheiro exista ou que possa ser retirado.", 4);
  if (signals.rewardConnection && external.length)
    add("Recompensa exige conexão de carteira", signals.rewardConnection, "A promessa de distribuição gratuita combina resgate, conexão da carteira e navegação externa. Confira a campanha e as permissões por um canal conhecido; esse conjunto também pode ocorrer em campanhas legítimas.", 4);
  if (signals.recruitmentIdentity)
    add("Recrutamento solicita documento e selfie por mensagem", signals.recruitmentIdentity, "Fotos do documento e do rosto podem permitir uso indevido da identidade. Confirme a vaga e o canal de coleta antes de compartilhar.", 4);
  if (signals.unsolicitedMfa)
    add("Pedido para aprovar autenticação não iniciada", signals.unsolicitedMfa, "Aprovar uma solicitação não iniciada por você pode autorizar a sessão de outra pessoa. Confira diretamente no aplicativo conhecido.", 4);
  if (signals.tokenSync && external.length)
    add("Sincronização bancária sob ameaça de bloqueio", signals.tokenSync, "A mensagem associa token ou banco, bloqueio da conta e atualização em outra organização. Confira pelo aplicativo bancário conhecido.", 4);
  if (signals.mixedWords.length >= 3 && external.length)
    add("Mistura de alfabetos dentro das palavras", signals.mixedWords.slice(0,8).join(", "), "Várias palavras misturam letras latinas com gregas ou cirílicas e acompanham navegação externa. Isso pode ocultar texto de filtros; palavras inteiras em outro idioma não ativam esta regra.");
  if (signals.extortion)
    add("Ameaça de exposição acompanhada de cobrança", signals.extortion, "A mensagem combina ameaça de divulgação de conteúdo privado com exigência de pagamento. Isso não comprova que o remetente tenha invadido o dispositivo.", 4);
  if (signals.deliveryPayment && external.length)
    add("Cobrança de entrega com destino externo", "Taxa ou pagamento para entrega acompanha um link de outra organização.", "Pode ser uma cobrança falsa. Consulte o pedido pelo aplicativo ou site que você já utiliza.", 4);
  if (signals.windfall)
    add("Proposta de transferência de fortuna ou prêmio", "Herança, prêmio ou valor milionário associado a resgate ou transferência.", "Esse contexto aparece em fraudes de adiantamento. A regra indica revisão, não comprova a origem do dinheiro.", 4);
  if (signals.yieldOffer && external.length)
    add("Oferta de rendimento com destino externo", "Oferta de investimento com retorno percentual e navegação externa.", "Confirme a oferta com a instituição. Publicidade legítima também pode apresentar esse padrão.", 4);
  if (signals.accountIncident && external.length)
    add("Alerta de acesso com destino externo", "O relato de acesso à conta acompanha navegação para outra organização.", "Abra o aplicativo da conta por um caminho conhecido para conferir. Serviços legítimos podem usar intermediários; o sinal isolado soma apenas 2 pontos.");
  if (/\b(?:resgat(?:e|ar)|redeem)\b/.test(signals.text) && /\b(?:pontos|points|milhas|miles)\b/.test(signals.text) && external.length)
    add("Resgate de pontos com destino externo", "Solicitação de resgate acompanha link fora da organização do remetente.", "Confira os benefícios no aplicativo conhecido. Com urgência, essa combinação merece revisão.");
  if (/\b(?:unusual sign.in|new device|report the user|acesso desconhecido)\b/.test(signals.text) && domain(reply) && domain(sender) && domainKey(domain(reply)) !== domainKey(domain(sender)))
    add("Alerta de acesso encaminha resposta a outra organização", "A mensagem relata acesso suspeito e direciona a resposta a um domínio diferente.", "Confirme o alerta no aplicativo da conta; respostas por e-mail podem levar a um atendimento falso.");

  // Apenas interpreta resultados declarados. Não verifica DNS nem assinaturas.
  const authHeaders = (mail.headers || []).filter(
    (h) => h.key.toLowerCase() === "authentication-results",
  );
  const auth = { spf: [], dkim: [], dmarc: [] };
  for (const header of authHeaders) {
    for (const m of header.value.matchAll(
      /(?:^|[;\s])(spf|dkim|dmarc)\s*=\s*([a-z]+)/gi,
    ))
      auth[m[1].toLowerCase()].push(m[2].toLowerCase());
  }
  for (const key of Object.keys(auth)) auth[key] = unique(auth[key]);
  const authSignals = Object.entries(auth).flatMap(([key, values]) =>
    values
      .filter((v) => v === "fail")
      .map((v) => `${key}=${v}`),
  );
  if (authSignals.length)
    add(
      "Autenticação declarada merece atenção",
      authSignals.join(", "),
      "“fail” declara uma falha. Ausência de assinatura não é falha. O cabeçalho fornecido pode ser forjado e não é validado aqui.",
    );
  const suspicious = unique(
    [...attachments, ...mentions].filter((a) => riskyExtension.test(a)),
  );
  if (suspicious.length)
    add(
      "Extensão de arquivo que merece revisão",
      suspicious.join(", "),
      "A extensão pode indicar arquivo executável ou compactado. O nome sozinho não comprova malware; menções no texto não confirmam anexos reais.",
    );
  const rawScore = evidence.reduce((total, item) => total + item.points, 0);
  const score = Math.min(10, rawScore);
  if (rawScore > 10)
    notes.push(
      `Os sinais somam ${rawScore} pontos; a escala exibida é limitada a 10.`,
    );
  if (pdfChecks.length)
    notes.push(
      "PDFs: texto extraível, links e áreas clicáveis são examinados. Imagens, QR codes e ações não são interpretados ou executados. Veja as limitações de cada arquivo.",
    );
  if (attachments.length > pdfChecks.length + calendarChecks.length)
    notes.push("O conteúdo de anexos que não são PDF ou ICS não foi examinado.");
  const missing = [];
  // Não soma duas vezes o mesmo texto nas alternativas MIME para medir cobertura.
  const readableLength = Math.max(...[mail.text || "", html.text].map(text => text.replace(/https?:\/\/[^\s<>]+/gi, "").replace(/\s/g, "").length));
  const sparseImage = html.images > 0 && readableLength < 140;
  const coverage = [
    ...pdfChecks.filter(p => p.status !== "inspecionado" || p.textError).map(p => `${p.filename}: ${p.error || p.textError}`),
    ...calendarChecks.filter(c => c.status !== "inspecionado").map(c => `${c.filename}: ${c.error}`),
    ...(sparseImage ? ["Mensagem com imagens e pouco texto: o conteúdo visual não foi lido"] : []),
    ...(mail.attachments || []).filter(a=>!(/\.pdf$/i.test(a.filename||'')||a.mimeType?.toLowerCase()==='application/pdf'||/\.ics$/i.test(a.filename||'')||a.mimeType?.toLowerCase()==='text/calendar')).map(a=>`${a.filename||'Anexo sem nome'}: conteúdo não examinado`),
    ...(html.unsupportedLinks.length ? ['Links com esquema não suportado: '+html.unsupportedLinks.join(', ')] : []),
    ...((body.match(/\uFFFD/g)||[]).length>=5 ? ['Há caracteres ilegíveis; o charset declarado pode estar incorreto'] : []),
  ];
  missing.push(...coverage);
  if (!sender) missing.push("Remetente ausente ou inválido");
  if (!authHeaders.length) missing.push("Sem Authentication-Results");
  else {
    const absent = Object.keys(auth).filter((key) => !auth[key].length);
    if (absent.length)
      missing.push(
        `Autenticação declarada incompleta: ${absent.map((key) => key.toUpperCase()).join(", ")} sem resultado`,
      );
  }
  if (!body.trim()) missing.push("Corpo da mensagem ausente");
  const assessment=assess({score,coverage,representations,sender,auth});
  return {
    score,
    rawScore,
    classification:
      score < 3 && coverage.length > 0
        ? "INCONCLUSIVO"
        : classify(score),
    assessment,
    sender,
    reply,
    subject: mail.subject || "",
    links: unique(links),
    attachments,
    pdfChecks,
    calendarChecks,
    mentions,
    evidence,
    auth,
    missing,
    notes,
    representations,
    rulesVersion: RULES_VERSION,
    date: new Date().toISOString(),
  };
}

export { report } from "./report.js";
