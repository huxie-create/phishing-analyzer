// Normaliza a escrita para procurar termos, sem alterar as evidências originais.
export function normalizeText(value) {
  return value
    .normalize("NFKC")
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ");
}
const urgencyRules = [
  /\burgente?\b/,
  /\bbloquead[ao]\b/,
  /\bimediatamente\b/,
  /\b\d{1,3} horas\b/,
  /\bexpir(?:am|a|ando) hoje\b/,
  /\bimmediate(?:ly)?\b/,
  /\baction required\b/,
  /\bwithin \d{1,3} hours?\b/,
  /\b(?:account|wallets?|withdrawals?)\b.{0,60}\b(?:disabled|terminated|blocked)\b/,
  /\b(?:deactivate|block) all\b/,
  /\bavoid termination\b/,
  /\bmandatory security update\b/,
];
const credentialRules = [
  /\bsenha\b/,
  /\bpassword\b/,
  /\bcredenciais\b/,
  /\bconfirme seus dados\b/,
  /\b(?:verify|confirm|update) (?:your )?(?:account|email|wallet|information)s?\b/,
  /\b(?:verification|security|one.time) code\b/,
  /\bcodigo de (?:verificacao|seguranca)\b/,
  /\b(?:recovery|seed) phrase\b/,
  /\bfrase de recuperacao\b/,
];
export function contentSignals(value) {
  const text = normalizeText(value);
  const find = (rules) => [
    ...new Set(rules.map((rule) => text.match(rule)?.[0]).filter(Boolean)),
  ];
  // Pedir o segredo de recuperação da carteira é mais forte que citar uma senha.
  // A expressão não atravessa frases: uma recomendação “never share” não é um pedido.
  const secretRequest =
    /\b(?:enter|provide|submit|send|need|informe|envie|digite)\b[^.!?;]{0,90}\b(?:recovery phrase|seed phrase|frase de recuperacao)\b/.test(
      text,
    );
  return {
    urgency: find(urgencyRules),
    credentials: find(credentialRules),
    secretRequest,
  };
}
