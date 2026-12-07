import PostalMime from "postal-mime";
import { prepareMessage, MAX_BYTES } from "./email-input.js";
import { readHtml } from "./html-reader.js";

export { MAX_BYTES };
export const RULES_VERSION = "1.1.0";
const riskyExtension = /\.(zip|rar|exe|js|vbs|docm)$/i;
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
  const text = `${mail.subject || ""}\n${body}`.toLowerCase();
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
  const mentions = unique(
    [...body.matchAll(/^Anexo:[ \t]*([^\n]+)$/gim)].map((m) => m[1].trim()),
  );
  const evidence = [];
  const add = (title, detail, reason) =>
    evidence.push({ title, detail, reason, points: 2 });
  if (domain(sender) && domain(reply) && domain(sender) !== domain(reply)) {
    add(
      "Resposta em outro domínio",
      `${domain(sender)} → ${domain(reply)}`,
      "As respostas podem ir para uma organização diferente. Serviços legítimos também podem usar domínios distintos.",
    );
  }
  const urgency = ["urgente", "bloqueada", "imediatamente", "24 horas"].filter(
    (s) => text.includes(s),
  );
  if (urgency.length)
    add(
      "Pressão para agir rápido",
      urgency.join(", "),
      "A urgência pode reduzir o tempo disponível para conferir uma solicitação.",
    );
  const credentials = [
    "senha",
    "password",
    "credenciais",
    "confirme seus dados",
    "informe sua senha",
  ].filter((s) => text.includes(s));
  if (credentials.length)
    add(
      "Termos ligados a credenciais",
      credentials.join(", "),
      "Menções a dados de acesso merecem contexto: até um aviso “não compartilhe sua senha” pode ativar esta regra simples.",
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
  const score = evidence.reduce((total, item) => total + item.points, 0);
  const missing = [];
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
    classification: classify(score),
    sender,
    reply,
    subject: mail.subject || "",
    links,
    attachments,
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

// Cria um relatório legível, mantendo links como texto não clicável.
const safe = (value) =>
  String(value)
    .replace(/https?:\/\//gi, (scheme) =>
      scheme.toLowerCase().replace("http", "hxxp"),
    )
    .replace(/[\\`*_{}\[\]<>#|]/g, (c) => "\\" + c)
    .replace(/\r?\n/g, " ");
export function report(result) {
  const list = (values) =>
    values.map((value) => "- " + safe(value)).join("\n") || "Nenhum.";
  const auth = Object.entries(result.auth).map(
    ([key, values]) => `${key}=${values.join(", ") || "não disponível"}`,
  );
  return `# Phishing Analyzer

Análise: ${new Date(result.date).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} (São Paulo)
Versão das regras: ${safe(result.rulesVersion)}

Resultado: ${result.classification} — ${result.score}/10 pontos

Assunto: ${safe(result.subject || "não disponível")}
Remetente: ${safe(result.sender || "não disponível")}
Reply-To: ${safe(result.reply || "não disponível")}
Conteúdo examinado: ${safe(result.representations.join(", ") || "corpo ausente")}

## Evidências

${result.evidence.map((e) => `- ${e.title} (+${e.points}): ${safe(e.detail)}. ${e.reason}`).join("\n") || "Nenhum sinal das regras configuradas foi encontrado."}

## Autenticação declarada (não validada)

${list(auth)}

## Links extraídos

${list(result.links)}

## Anexos MIME

${list(result.attachments)}

## Nomes mencionados no texto

${list(result.mentions)}

## Observações e informações ausentes

${list([...result.notes, ...result.missing])}

## Limitações

Triagem educacional por regras; a pontuação não é probabilidade. Baixo risco não garante segurança. SPF, DKIM e DMARC são apenas valores declarados no arquivo, sem validação externa. Anexos não são executados nem inspecionados internamente.
`;
}
