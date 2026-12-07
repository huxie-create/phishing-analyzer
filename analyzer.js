import PostalMime from 'postal-mime';

export const MAX_BYTES = 2 * 1024 * 1024;
const riskyExtension = /\.(zip|rar|exe|js|vbs|docm)$/i;
const unique = values => [...new Set(values)];
const domain = email => email?.includes('@') ? email.split('@').pop().trim().toLowerCase() : '';
export const classify = score => score >= 6 ? 'ALTO RISCO' : score >= 3 ? 'MÉDIO RISCO' : 'BAIXO RISCO';

// Lê a mensagem em memória. Nenhum link ou anexo é executado.
export async function analyze(input) {
  if (!input.trim()) throw new Error('Cole um e-mail ou escolha um arquivo para começar.');
  if (new TextEncoder().encode(input).length > MAX_BYTES) throw new Error('Use um e-mail de até 2 MB.');
  let raw = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const hasHeaders = /^(?:From|De|To|Cc|Bcc|Sender|Date|Message-ID|Subject|Assunto|Reply-To|Return-Path|Received|Delivered-To|MIME-Version|Content-Type|Content-Transfer-Encoding|Authentication-Results|X-[\w-]+):/i.test(raw);
  // Aceita os rótulos em português usados no primeiro projeto Python.
  if (hasHeaders) {
    const split = raw.indexOf('\n\n');
    const head = (split < 0 ? raw : raw.slice(0, split)).replace(/^De:/gim, 'From:').replace(/^Assunto:/gim, 'Subject:');
    raw = head + (split < 0 ? '\n\n' : raw.slice(split));
  } else {
    raw = 'Content-Type: text/plain; charset=utf-8\n\n' + raw;
  }
  const mail = await PostalMime.parse(raw, { maxNestingDepth: 12, maxPartCount: 100, maxHeadersSize: 262144, maxRfc822NestingDepth: 0 });
  // O HTML vira texto; nunca é inserido na página como HTML.
  const htmlText = (mail.html || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]*>/g, ' ');
  const body = mail.text || htmlText;
  const text = `${mail.subject || ''}\n${body}`.toLowerCase();
  const sender = mail.from?.address || '';
  const reply = mail.replyTo?.[0]?.address || '';
  const links = unique((`${body}\n${mail.html || ''}`.match(/https?:\/\/[^\s<>"']+/gi) || []).map(s => s.replace(/[.,;)]+$/, '')));
  const attachments = (mail.attachments || []).map(a => a.filename || 'sem nome');
  const mentions = unique([...body.matchAll(/^Anexo:[ \t]*([^\n]+)$/gim)].map(m => m[1].trim()));
  const evidence = [];
  const add = (title, detail, reason) => evidence.push({ title, detail, reason, points: 2 });
  if (domain(sender) && domain(reply) && domain(sender) !== domain(reply)) {
    add('Resposta em outro domínio', `${domain(sender)} → ${domain(reply)}`, 'As respostas podem ir para uma organização diferente. Serviços legítimos também podem usar domínios distintos.');
  }
  const urgency = ['urgente', 'bloqueada', 'imediatamente', '24 horas'].filter(s => text.includes(s));
  if (urgency.length) add('Pressão para agir rápido', urgency.join(', '), 'A urgência pode reduzir o tempo disponível para conferir uma solicitação.');
  const credentials = ['senha', 'password', 'credenciais', 'confirme seus dados', 'informe sua senha'].filter(s => text.includes(s));
  if (credentials.length) add('Termos ligados a credenciais', credentials.join(', '), 'Menções a dados de acesso merecem contexto: até um aviso “não compartilhe sua senha” pode ativar esta regra simples.');

  // Apenas interpreta resultados declarados. Não verifica DNS nem assinaturas.
  const authHeaders = (mail.headers || []).filter(h => h.key.toLowerCase() === 'authentication-results');
  const auth = { spf: [], dkim: [], dmarc: [] };
  for (const header of authHeaders) {
    for (const m of header.value.matchAll(/(?:^|[;\s])(spf|dkim|dmarc)\s*=\s*([a-z]+)/gi)) auth[m[1].toLowerCase()].push(m[2].toLowerCase());
  }
  for (const key of Object.keys(auth)) auth[key] = unique(auth[key]);
  const authSignals = Object.entries(auth).flatMap(([key, values]) => values.filter(v => v === 'fail' || (key === 'dkim' && v === 'none')).map(v => `${key}=${v}`));
  if (authSignals.length) add('Autenticação declarada merece atenção', authSignals.join(', '), '“fail” informa uma falha; “dkim=none” informa ausência de assinatura. O cabeçalho fornecido pode ser forjado e não é validado aqui.');
  const suspicious = unique([...attachments, ...mentions].filter(a => riskyExtension.test(a)));
  if (suspicious.length) add('Extensão de arquivo que merece revisão', suspicious.join(', '), 'A extensão pode indicar arquivo executável ou compactado. O nome sozinho não comprova malware; menções no texto não confirmam anexos reais.');
  const score = evidence.reduce((total, item) => total + item.points, 0);
  const missing = [];
  if (!sender) missing.push('Remetente ausente ou inválido');
  if (!authHeaders.length) missing.push('Sem Authentication-Results');
  if (!body.trim()) missing.push('Corpo da mensagem ausente');
  return { score, classification: classify(score), sender, reply, subject: mail.subject || '', links, attachments, mentions, evidence, auth, missing, date: new Date().toISOString() };
}

// Cria um relatório legível, mantendo links como texto não clicável.
const safe = value => String(value).replace(/https?:\/\//gi, 'hxxps://').replace(/[\\`*_{}\[\]<>#|]/g, c => '\\' + c).replace(/\r?\n/g, ' ');
export function report(result) {
  return `# Phishing Analyzer\n\nAnálise: ${new Date(result.date).toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo'})} (São Paulo)\n\nResultado: ${result.classification} — ${result.score}/10 pontos\n\nRemetente: ${safe(result.sender || 'não disponível')}\nReply-To: ${safe(result.reply || 'não disponível')}\n\n## Evidências\n\n${result.evidence.map(e => `- ${e.title} (+${e.points}): ${safe(e.detail)}. ${e.reason}`).join('\n') || 'Nenhum sinal das regras configuradas foi encontrado.'}\n\n## Links extraídos\n\n${result.links.map(l => '- ' + safe(l)).join('\n') || 'Nenhum.'}\n\n## Limitações\n\nTriagem educacional por regras; a pontuação não é probabilidade. Baixo risco não garante segurança. SPF, DKIM e DMARC são apenas valores declarados no arquivo, sem validação externa.\n${result.missing.map(m => '- ' + m).join('\n')}\n`;
}
