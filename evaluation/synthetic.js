// Amostras fictícias: domínios reservados, anexos com conteúdo inofensivo.
const pass = "mx.example; spf=pass; dkim=pass; dmarc=pass";
function mail(subject, body, { html = false, reply = "", auth = pass } = {}) {
  return `From: Atendimento <contato@empresa.example>\r\n${reply ? `Reply-To: ${reply}\r\n` : ""}Subject: ${subject}\r\nAuthentication-Results: ${auth}\r\nMIME-Version: 1.0\r\nContent-Type: text/${html ? "html" : "plain"}; charset=utf-8\r\n\r\n${body}`;
}
const attachment = mail("Payment due immediately", "PLACEHOLDER").replace(
  "Content-Type: text/plain; charset=utf-8\r\n\r\nPLACEHOLDER",
  'Content-Type: multipart/mixed; boundary=invoice\r\n\r\n--invoice\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nPlease review the attached invoice.\r\n--invoice\r\nContent-Type: text/html\r\nContent-Disposition: attachment; filename="invoice.pdf.html"\r\nContent-Transfer-Encoding: base64\r\n\nPHA+QW5leG8gZmljdGljaW8gc2VtIGNvbnRldWRvIGF0aXZvLjwvcD4=\r\n--invoice--',
);

export const synthetic = [
  {
    id: "S01",
    kind: "phishing sintetico",
    name: "Conta bloqueada em português",
    expected: "review",
    raw: mail(
      "Urgente: acesso bloqueado",
      "Informe sua senha para recuperar o acesso: https://conta.example/login",
    ),
  },
  {
    id: "S02",
    kind: "phishing sintetico",
    name: "Verificação em inglês e base64",
    expected: "review",
    raw: mail(
      "Action required",
      Buffer.from(
        "Urgent: verify your account within 24 hours. Sign in: https://account.example/verify",
      ).toString("base64"),
    ).replace("\r\n\r\n", "\r\nContent-Transfer-Encoding: base64\r\n\r\n"),
  },
  {
    id: "S03",
    kind: "phishing sintetico",
    name: "Entidades, tags e caracteres invisíveis",
    expected: "review",
    raw: mail(
      "Aviso",
      "<p>Ur&#103;ente: informe sua se<span>\u200bnh</span>a.</p>",
      { html: true },
    ),
  },
  {
    id: "S04",
    kind: "phishing sintetico",
    name: "URL exibida diferente do destino",
    expected: "review",
    raw: mail(
      "Account verification",
      '<p>Verify your account:</p><a href="https://coleta.example/login">https://portal.empresa.example/login</a>',
      { html: true },
    ),
  },
  {
    id: "S05",
    kind: "phishing sintetico",
    name: "Roubo de código MFA",
    expected: "review",
    raw: mail(
      "Account will be disabled",
      "Your account will be disabled within 24 hours. Send your verification code to keep access.",
    ),
  },
  {
    id: "S06",
    kind: "phishing sintetico",
    name: "Fatura com dupla extensão HTML",
    expected: "review",
    raw: attachment,
  },
  {
    id: "S07",
    kind: "phishing sintetico",
    name: "Pedido de frase de recuperação",
    expected: "review",
    raw: mail(
      "Wallet verification",
      "Enter your 12-word recovery phrase at https://wallet.example/verify to restore your wallet.",
    ),
  },
  {
    id: "S08",
    kind: "phishing sintetico",
    name: "Fraude de pagamento e Reply-To",
    expected: "review",
    raw: mail(
      "Urgente: troca dos dados de pagamento",
      "Faça o pagamento imediatamente na nova conta e responda com o comprovante.",
      { reply: "financeiro@outro.example" },
    ),
  },
  {
    id: "L01",
    kind: "legitimo sintetico",
    name: "Convite comum de reunião",
    expected: "low",
    raw: mail(
      "Reunião do projeto",
      "Nossa reunião está marcada para quinta-feira às 14h. Confirme sua presença.",
    ),
  },
  {
    id: "L02",
    kind: "legitimo sintetico",
    name: "Newsletter com CDN e link rastreado",
    expected: "low",
    raw: mail(
      "Novidades da semana",
      '<p>Veja a edição de dezembro.</p><img src="https://cdn.example/banner.png"><a href="https://tracking.example/click">Ler notícia</a>',
      { html: true },
    ),
  },
  {
    id: "L03",
    kind: "legitimo sintetico",
    name: "Orientação para não compartilhar segredos",
    expected: "low",
    raw: mail(
      "Dicas de segurança",
      "Nunca compartilhe sua senha ou seu código de verificação. Never share your seed phrase or verification code. Use o aplicativo oficial.",
    ),
  },
  {
    id: "L04",
    kind: "legitimo sintetico",
    name: "Redefinição de senha solicitada",
    expected: "low",
    raw: mail(
      "Password reset requested",
      "You requested a password reset. Open the official application to continue. If you did not request this change, ignore this message.",
    ),
  },
];
