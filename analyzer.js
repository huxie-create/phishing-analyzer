import PostalMime from "postal-mime";
import { prepareMessage, MAX_BYTES } from "./email-input.js";
import { readHtml } from "./html-reader.js";
import { contentSignals } from "./content-signals.js";
import { softwareSignals } from "./software-signals.js";
import { inspectPdf, PDF_LIMITS } from "./pdf-reader.js";

export { MAX_BYTES };
export const RULES_VERSION = "1.3.0";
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
  const signals = contentSignals(`${mail.subject || ""}.\n${body}`);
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
  for (const attachment of mail.attachments || []) {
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
  if (pdfChecks.some((pdf) => pdf.status === "inspecionado"))
    representations.push("PDF (estrutura de links)");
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
  const software = softwareSignals(body, domain(sender), [
    ...html.navigationLinks,
    ...(mail.text?.match(/https?:\/\/[^\s<>"']+/gi) || []),
  ]);
  if (urgency.length && software)
    add(
      "Atualização ou execução sob pressão com destino externo",
      `${software.action}; destinos: ${software.hosts.join(", ")}`,
      "A mensagem pressiona a executar ou atualizar software e inclui links fora do domínio do remetente. Terceiros legítimos também podem ser usados; confirme o pedido no aplicativo ou site oficial.",
    );
  const pdfLinks = pdfChecks.flatMap((pdf) =>
    pdf.largeLinks.map(
      (link) =>
        `${pdf.filename}: página ${link.page}, área clicável de ${link.coverage}% → ${link.url}`,
    ),
  );
  if (pdfLinks.length)
    add(
      "Grande área do PDF abre site externo",
      pdfLinks.join("; "),
      "Um link cobre pelo menos metade da página. Isso pode transformar uma imagem ou documento em isca de navegação. É um sinal para revisão, não uma confirmação de malware; folhetos legítimos também podem usar esse formato.",
      4,
    );
  const credentials = signals.credentials;
  if (signals.secretRequest) credentials.push("pedido de frase de recuperação");
  if (html.passwordFields) credentials.push("campo de senha no HTML do e-mail");
  if (credentials.length)
    add(
      "Termos ligados a credenciais",
      credentials.join(", "),
      "Menções a acesso somam 2; pedido de frase de recuperação ou campo de senha no HTML soma 4. Uma orientação de segurança também pode mencionar estes termos: confira o contexto.",
      signals.secretRequest || html.passwordFields ? 4 : 2,
    );
  if (html.mismatches.length)
    add(
      "URL exibida difere do destino",
      html.mismatches.join("; "),
      "O endereço escrito no link aponta para outro host. Redirecionadores legítimos também podem causar essa diferença; confirme por um canal conhecido.",
    );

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
      .filter((v) => v === "fail" || (key === "dkim" && v === "none"))
      .map((v) => `${key}=${v}`),
  );
  if (authSignals.length)
    add(
      "Autenticação declarada merece atenção",
      authSignals.join(", "),
      "“fail” informa uma falha; “dkim=none” informa ausência de assinatura. O cabeçalho fornecido pode ser forjado e não é validado aqui.",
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
      "A inspeção de PDF se limita a links e áreas clicáveis. Confira o estado de cada arquivo nos dados extraídos. Texto, imagens, QR codes e outras ações não são analisados.",
    );
  if (attachments.length > pdfChecks.length)
    notes.push("O conteúdo de anexos que não são PDF não foi examinado.");
  const missing = [];
  missing.push(
    ...pdfChecks
      .filter((pdf) => pdf.status !== "inspecionado")
      .map((pdf) => `${pdf.filename}: ${pdf.error}`),
  );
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
  return {
    score,
    rawScore,
    classification:
      score < 3 && pdfChecks.some((pdf) => pdf.status !== "inspecionado")
        ? "INCONCLUSIVO"
        : classify(score),
    sender,
    reply,
    subject: mail.subject || "",
    links: unique(links),
    attachments,
    pdfChecks,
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
