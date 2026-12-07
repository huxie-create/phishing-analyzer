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

Resultado: ${result.assessment?.label || result.classification} — ${result.score}/10 pontos

${result.assessment ? safe(result.assessment.action) : 'A pontuação não verifica a segurança da mensagem.'}

Identidade e segurança dos links: não verificadas.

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

## Inspeção estrutural de PDF

${list((result.pdfChecks || []).map((pdf) => `${pdf.filename}: ${pdf.status}${pdf.error ? " — " + pdf.error : "; " + pdf.pages + " página(s), " + pdf.links.length + " link(s); texto: " + (pdf.textError || "extraído")}`))}

## Convites de calendário

${list((result.calendarChecks || []).map(c => `${c.filename}: ${c.status}${c.error ? " — " + c.error : "; " + c.links.length + " link(s)"}`))}

## Nomes mencionados no texto

${list(result.mentions)}

## Observações e informações ausentes

${list([...result.notes, ...result.missing])}

## Limitações

Triagem educacional por regras; a pontuação não é probabilidade. Baixo risco não garante segurança. SPF, DKIM e DMARC são apenas valores declarados no arquivo, sem validação externa. PDFs recebem leitura de texto extraível e links, sem OCR ou leitura de imagens. Convites ICS têm seus campos textuais examinados. Outros anexos não são examinados. Nada é executado ou aberto em serviços externos.
`;
}
