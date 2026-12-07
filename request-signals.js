import {positiveMatch} from './intent-signals.js';

// Combina ação, objeto e contexto. Não depende do nome da empresa ou de uma URL conhecida.
export function requestSignals(text) {
  const recoveryObject = /\b(?:recovery phrase|secret phrase|seed phrase|frase de recuperacao)\b/.test(text);
  const pendingVerification = /\b(?:not (?:yet )?(?:been )?verified|verification (?:can|must)|verificacao pendente|ainda nao (?:foi )?verificada)\b/.test(text);
  const verificationAction = positiveMatch(text, /\b(?:go to verification|complete (?:the |your )?verification|verify|verifique|conclua a verificacao)\b/);
  // “If you don't verify” é uma condição coercitiva, não uma orientação “never share”.
  const conditionalRecovery = /\bif you (?:do not|don't) verify\b[^.!?]{0,55}\b(?:secret|recovery|seed) phrase\b/.test(text);
  const indirectRecovery = recoveryObject && pendingVerification && (verificationAction || conditionalRecovery);

  const scanRequest = positiveMatch(text, /\b(?:scan|verifique|escaneie|analise)\b[^.!?]{0,35}\b(?:device|computer|dispositivo|computador)\b/);
  const securityContext = /\b(?:secure|security|protect|assets|seguranca|proteger|ativos|virus|malware)\b/.test(text);
  const externalScan = securityContext ? scanRequest : '';
  const disableProtection = positiveMatch(text, /\b(?:desative|desabilite|disable|turn off|desactive)\b[^.!?]{0,45}\b(?:antivirus|anti-virus|firewall|protecao|protection|defender)\b/);
  const remoteOrInstall = /\b(?:controle (?:do computador|remoto)|remote (?:access|control)|suporte|support|baixe|execute|instale|download|install|run)\b/.test(text);
  const unsafeSupport = remoteOrInstall ? disableProtection : '';

  const personalAccount = /\b(?:into your (?:bank )?account|para sua conta|a su cuenta)\b/.test(text);
  const concealedFunds = /\b(?:avoid any trace|without a beneficiary|anonymous|sem beneficiario|sem deixar rastros|excess profits)\b/.test(text);
  const transferRequest = positiveMatch(text, /\b(?:transfer|transferring|transfira|transferir|transfiera)\b/);
  const covertTransfer = personalAccount && concealedFunds ? transferRequest : '';

  const foundFunds = /\b(?:found|encontrei|encontrad[ao]|lost bag|perdid[ao])\b/.test(text);
  const cryptoBalance = /\b(?:bitcoin|btc|crypto|criptomoeda)\b/.test(text) && /\b(?:balance|saldo|funds|fundos)\b/.test(text);
  const suppliedLogin = /\b(?:pass(?:word)?|senha|contrasena)\s*:/.test(text) && /\b(?:id|login|usuario|user)\s*:/.test(text);
  const cashRequest = positiveMatch(text, /\b(?:cash|withdraw|cash out|sacar|retirar|retire)\b/);
  const foundWallet = foundFunds && cryptoBalance && suppliedLogin ? cashRequest : '';

  const hiring = /\b(?:vaga|emprego|curriculo|contratacao|job|recruitment|resume|interview|entrevista)\b/.test(text);
  const identityDocument = /\b(?:documento de identidade|identity (?:document|card)|passport|passaporte|dni|rg)\b/.test(text);
  const selfie = /\b(?:selfie|foto segurando|photo holding)\b/.test(text);
  const sendDocuments = positiveMatch(text, /\b(?:encaminhe|envie|mande|responda|send|forward|reply)\b[^.!?]{0,100}\b(?:foto|photo|documento|document|imagens|images|selfie)\b/);
  const recruitmentIdentity = hiring && identityDocument && selfie ? sendDocuments : '';

  const paymentRedirect = positiveMatch(text, /\b(?:pague|abone|transfiera|use|utilice|envie)\b[^.!?;]{0,90}\b(?:nueva cuenta bancaria|nuevo iban|nuevos datos bancarios)\b/);
  const investment = /\b(?:staking|investment|investimento|inversion|crypto|cripto)\b/.test(text);
  const percent = /\b\d+(?:[.,]\d+)?\s*%/.test(text);
  const returnClaim = /\b(?:yields?|apy|returns?|rendimentos?|rentabilidad|ganhos|interest|juros)\b/.test(text);
  const investmentAction = positiveMatch(text, /\b(?:register|join|migrate|start earning|stake|invest|cadastre|invista|registre|migre|ganhe)\b/);
  const solicitedYield = investment && percent && returnClaim ? investmentAction : '';

  // Permissão ampla é sensível, mas não prova fraude. Procura finalidade incompatível.
  const limitedPurpose = positiveMatch(text, /\b(?:abrir|liberar|visualizar|ver|open|view|unlock|read)\b[^.!?;]{0,60}\b(?:documento|document|arquivo|file|fatura|invoice|tabela|spreadsheet)\b/);
  return {indirectRecovery,externalScan,unsafeSupport,covertTransfer,foundWallet,recruitmentIdentity,paymentRedirect,solicitedYield,limitedPurpose};
}
