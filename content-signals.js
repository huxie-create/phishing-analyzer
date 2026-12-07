import { intentSignals, positiveMatch } from "./intent-signals.js";
import { requestSignals } from "./request-signals.js";
// Normaliza a escrita para procurar termos, sem alterar as evidências originais.
export function normalizeText(value) {
  return value
    .normalize("NFKC")
    .replace(/[\u2010-\u2015]/g, "-")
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
  /\b(?:suspensao|suspension|suspendid[ao]|suspended|terminated|disabled)\b/,
  /\b(?:block|deactivate) (?:all |your )?(?:account|wallet)s?\b/,
  /\b(?:duas|dos|two) horas?\b/,
];
const credentialRules = [
  /\b(?:informe|envie|digite|confirme|introduzca|ingrese|enter|provide|submit|send|confirm)\b[^.!?;]{0,65}\b(?:senha|password|contrasena|credenciais|credentials|dados de acesso)\b/,
  // Um código promocional ou trecho de programação não é um código de acesso.
  /\b(?:informe|envie|digite|confirme|introduzca|ingrese|enter|provide|submit|send|confirm)\s+(?:(?:o|seu|your|the|a|one-time|verification|security|authentication|access|sms|mfa|otp)\s+){0,3}(?:codigo|code)\b(?!\s+(?:promocional|de desconto|fonte)\b)/,
  /\bconfirme seus dados\b/,
  /\b(?:atualize|atualizar)\s+(?:os? |seus? |os? seus? )?(?:dados|cadastro)\b/,
  /\b(?:atualize|confirme|update|confirm)\s+(?:suas? |as |as suas |your )?(?:informacoes de pagamento|dados de pagamento|payment (?:information|details)|billing (?:information|details))\b/,
  /\b(?:necessari[ao]|obrigatori[ao])\s+(?:efetuar |realizar )?(?:a )?atualizacao\s+(?:dos? |de )?(?:seus? )?(?:dados|cadastro)\b/,
  /\b(?:verify|confirm|update) (?:(?:your|their|the) )?(?:account|email|wallet|information)s?\b/,
  /\b(?:confirme|verifique|valide) (?:o |seu |sua )?(?:acesso|conta|identidade|cadastro|dados)\b/,
  /\b(?:re-identify|identify yourself|identification required|verify it.s really you)\b/,
];
// Exclui somente citações curtas identificadas como exemplos e orientações negativas.
// Os pedidos fora da citação e os formulários continuam sendo verificados.
export function actionableText(value) {
  return normalizeText(value)
    .replace(/\b(?:exemplo|example|treinamento|training|analisamos a frase)\b[^"“”]{0,100}["“][^"“”]{1,400}["”]/g, " exemplo educativo ")
    .replace(/\b(?:nunca|nao|never|do not|don't|no)\s+(?:envie|informe|compartilhe|digite|send|share|provide|enter|submit|comparta|introduzca)\s+(?:(?:a |o |sua |seu |your |su |any )?){0,2}(?:senha|password|contrasena|credenciais|credentials|dados de acesso|recovery phrase|seed phrase|frase de recuperacao|private keys?|verification code)\b/g, " orientação preventiva ");
}
export function contentSignals(value) {
  const text = actionableText(value);
  const find = (rules) => [
    ...new Set(rules.map((rule) => positiveMatch(text, rule)).filter(Boolean)),
  ];
  // Pedir o segredo de recuperação da carteira é mais forte que citar uma senha.
  // A expressão não atravessa frases: uma recomendação “never share” não é um pedido.
  const intents = intentSignals(text);
  const requests = requestSignals(text);
  return {
    text,
    urgency: find(urgencyRules),
    credentials: find(credentialRules),
    ...intents,
    ...requests,
    paymentChange: requests.paymentRedirect || /\b(?:nova|novo|new|updated|alterad[ao])\b[^.!?;]{0,45}\b(?:chave pix|conta bancaria|bank account|bank details|routing|iban|dados bancarios)\b/.test(text)
      || /\b(?:substitua|altere|change|replace)\b[^.!?;]{0,60}\b(?:conta|iban|bank|pagamento|payment)\b/.test(text),
    windfall: intents.abandonedFortune || intents.prizeClaim || requests.fortuneTransfer,
    // Um rendimento citado em relatório não é, por si só, uma oferta para agir.
    yieldOffer: requests.solicitedYield,
  };
}
