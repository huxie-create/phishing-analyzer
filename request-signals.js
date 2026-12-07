import {positiveMatch} from './intent-signals.js';

// Combina ação, objeto e contexto. Não depende do nome da empresa ou de uma URL conhecida.
export function requestSignals(text) {
  const recoveryObject = /\b(?:recovery phrase|secret phrase|seed phrase|frase de recuperacao)\b/.test(text);
  const pendingVerification = /\b(?:not (?:yet )?(?:been )?verified|verification (?:can|must)|verificacao pendente|ainda nao (?:foi )?verificada)\b/.test(text);
  const verificationAction = positiveMatch(text, /\b(?:go to verification|complete (?:the |your )?verification|verify|verifique|conclua a verificacao)\b/);
  // “If you don't verify” é uma condição coercitiva, não uma orientação “never share”.
  const conditionalRecovery = /\bif you (?:do not|don't) verify\b[^.!?]{0,55}\b(?:secret|recovery|seed) phrase\b/.test(text);
  const indirectRecovery = recoveryObject && pendingVerification && (verificationAction || conditionalRecovery);

  // Examina cada pedido separadamente: uma instrução local não esconde outro pedido online.
  const scanPattern = /\b(?:scan|verifique|escaneie|analise)\b[^.!?]{0,35}\b(?:device|computer|dispositivo|computador)\b/g;
  const scanRequest = [...text.matchAll(scanPattern)].find(match => {
    const instruction = text.slice(match.index, match.index + 220).split(/[.!?](?:\s|$)/)[0];
    const before = text.slice(Math.max(0,match.index-45),match.index);
    const isPositive = !!positiveMatch(before + instruction, new RegExp(scanPattern.source));
    const localTool = /\b(?:using|with|usando|com)\b[^.!?]{0,65}\b(?:installed|instalad[ao]|local|ja instalado)\b/.test(instruction);
    // Um link na própria instrução contradiz a orientação de execução somente local.
    return isPositive && (!localTool || /https?:\/\//.test(instruction));
  })?.[0] || '';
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

  const paymentContext = /\b(?:iban|fatura|invoice|pagamento|payment|deposito|deposit|conta bancaria|bank account)\b/.test(text);
  const paymentRedirect = positiveMatch(text, /\b(?:pague|abone|transfiera|use|utilice|envie)\b[^.!?;]{0,90}\b(?:nueva cuenta bancaria|nuevo iban|nuevos datos bancarios)\b/)
    || (paymentContext ? positiveMatch(text, /\b(?:troque|substitua|altere|replace|change)\b[^.!?;]{0,65}\b(?:beneficiario|beneficiary|payee)\b/) : '');
  const investment = /\b(?:staking|investment|investimento|inversion|crypto|cripto)\b/.test(text);
  const percent = /\b\d+(?:[.,]\d+)?\s*%/.test(text);
  const returnClaim = /\b(?:yields?|apy|roi|returns?|rendimentos?|rentabilidad|ganhos|interest|juros)\b/.test(text);
  // A inscrição precisa apontar para investimento/rendimento, não para curso ou webinar.
  const investmentPattern = /\b(?:register|join|migrate|cadastre|registre|migre)\s+(?:now\s+)?(?:(?:for|to|in|our|the|this|em|no|neste|para|se|o|um|program|programa|de)\s+){0,5}(?:staking|investment|investimento|inversion|start earning|comecar a ganhar)\b|\b(?:start earning|earn (?:[a-z]{2,12} )?by staking|ganhe com staking)\b|\b(?:stake|invest|invista)\s+(?:(?:your|the|seus|em|in|now|agora)\s+){0,2}(?:tokens?|funds|fundos|money|dinheiro|crypto|criptomoedas?|staking|our|this|este|\d|[$€£])/;
  // Procura ação e rendimento no mesmo trecho. “Its stake in a company” é um substantivo.
  const solicitedYield = investment && percent && returnClaim ? [...text.matchAll(new RegExp(investmentPattern.source,'g'))].find(m=>{
    const nearby=text.slice(Math.max(0,m.index-600),m.index+m[0].length+600);
    return positiveMatch(text.slice(Math.max(0,m.index-45),m.index+m[0].length),investmentPattern)
      && /\b\d+(?:[.,]\d+)?\s*%/.test(nearby) && /\b(?:yields?|apy|roi|returns?|rendimentos?|rentabilidad|ganhos|interest|juros)\b/.test(nearby);
  })?.[0] || '' : '';

  // Não combina “transferência de arquivos” com “milhão de vagas” em outra seção.
  const fortuneTransfer = [...text.matchAll(/\b(?:inheritance|next of kin|heranca|lottery|loteria|millions?|milhoes)\b/g)].some(m=>{
    const nearby=text.slice(Math.max(0,m.index-220),m.index+300);
    const money=/\b(?:inheritance|next of kin|heranca|lottery|loteria|funds|fundos|dollars?|dolares|usd|euros?|reais|money|dinheiro)\b|[$€£]/.test(nearby);
    return money && !!positiveMatch(nearby,/\b(?:transfer|transferring|transferencia|transferir|transfira|assistance|claim|resgatar|beneficiary|beneficiario)\b/);
  });

  const monetaryTransfer = positiveMatch(text, /\b(?:transfer|send|transfira|envie)\b[^.!?;]{0,60}(?:\b(?:dollars?|reais|euros?|funds|fundos)\b|[$€£]|r\$)/);
  const suppressVerification = /\b(?:do not|don't|nao)\s+(?:call|phone|contact|ligue|telefone|contate)\b/.test(text);
  const secrecy = /\b(?:keep (?:this |it )?(?:confidential|secret)|confidential|sigilo|sigilosa|segredo)\b/.test(text);
  const secretPayment = suppressVerification && secrecy ? monetaryTransfer : '';

  const officeDocument = /\b(?:planilha|spreadsheet|documento|document|excel|word)\b|\.(?:xlsm|docm)\b/.test(text);
  const enableActiveContent = positiveMatch(text, /\b(?:habilite|ative|enable|activate)\s+(?:as |os |o |a |the )?(?:macros?|conteudo ativo|active content)\b/);
  const activeDocument = officeDocument ? enableActiveContent : '';

  // Relaciona encerramento de processo a pagamento direto e resposta com comprovante.
  const conditionalProcess = /\b(?:encerramento|regularizacao|arquivamento)\b[^.!?;]{0,70}\bprocesso\b[^.!?;]{0,55}\b(?:depende|condicionad[ao])\b[^.!?;]{0,40}\bpagamento\b/.test(text);
  const directPix = positiveMatch(text, /\b(?:realize|faca|efetue|envie)\b[^.!?;]{0,30}\bpix\b[^.!?;]{0,35}\bchave\b/);
  const replyReceipt = positiveMatch(text, /\b(?:envie|mande|responda)\b[^.!?;]{0,35}\bcomprovante\b[^.!?;]{0,35}\b(?:resposta|email|e-mail)\b/);
  const processPayment = conditionalProcess && replyReceipt ? directPix : '';

  const cryptoReward = /\b(?:airdrop|giveaway|free (?:tokens?|nfts?|crypto)|distribuicao gratuita|tokens? gratis)\b/.test(text);
  const claimReward = positiveMatch(text, /\b(?:claim|redeem|resgate|resgatar|receba)\b/);
  const connectWallet = positiveMatch(text, /\b(?:connect|link|conecte|vincule)\b[^.!?;]{0,45}\b(?:wallet|carteira)\b/);
  const rewardConnection = cryptoReward && claimReward ? connectWallet : '';

  // Permissão ampla é sensível, mas não prova fraude. Procura finalidade incompatível.
  const limitedPurpose = positiveMatch(text, /\b(?:abrir|liberar|visualizar|ver|open|view|unlock|read)\b[^.!?;]{0,60}\b(?:documento|document|arquivo|file|fatura|invoice|tabela|spreadsheet)\b/);
  return {indirectRecovery,externalScan,unsafeSupport,covertTransfer,foundWallet,recruitmentIdentity,paymentRedirect,solicitedYield,fortuneTransfer,rewardConnection,limitedPurpose,secretPayment,activeDocument,processPayment};
}
