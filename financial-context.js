import {positiveMatch} from './intent-signals.js';

// Combina pedidos financeiros com a finalidade declarada, sem listas de remetentes.
export function financialContext(text,{external=false,mixedWords=[],notes=[]}={}) {
  const evidence=[];
  const add=(id,title,detail,reason)=>evidence.push({id,title,detail,reason,points:4});
  const reply=positiveMatch(text,/\b(?:reply|respond|response|contact me|get back to me|responda|retorne|volte a nos|entre em contato)\b/);
  const abandoned=/\b(?:fundos?|fund)\b[^.!?;]{0,100}\b(?:abandonad[oa]|abandonou|abandoned|unclaimed)\b|\b(?:abandoned|unclaimed)\b[^.!?;]{0,60}\b(?:funds?|money)\b/.test(text);
  if(abandoned&&reply&&/\b(?:transferencia bancaria|bank transfer|wire transfer|liberad[oa]|release)\b/.test(text))
    add('abandoned-release','Liberação de fundos abandonados pede resposta',reply,'A promessa de liberar fundos abandonados por resposta combina elementos de fraude financeira. Confirme a existência do valor por um canal conhecido.');

  const randomRecipient=/\b(?:random (?:emails?|recipients?)|email (?:was |has been )?selected|aleatori[oa]s?|email (?:foi )?selecionad[oa])\b/.test(text);
  const donation=/\b(?:donat(?:ion|ed)|doacao|doei)\b/.test(text);
  const lottery=/\b(?:lottery|loteria|jackpot|winners?|ganhador[ae]s?)\b/.test(text);
  if(reply&&randomRecipient&&donation&&lottery)
    add('random-donation','Doação de ganhador de loteria a destinatário aleatório',reply,'A mensagem promete dinheiro a um e-mail escolhido ao acaso e pede resposta para prosseguir. Uma notícia sobre doação, sem esse pedido, não aciona a regra.');

  const custody=positiveMatch(text,/\b(?:help me|assist me|ajude-me|me ajude)\b[^.!?;]{0,80}\b(?:safeguard|move|transfer|guardar|movimentar|transferir)\b[^.!?;]{0,60}\b(?:money|cash|funds|dinheiro|fundos)\b/);
  const rewardShare=/\b(?:offer you|pay you|ofereco|pagarei)\b[^.!?;]{0,65}\d+(?:[.,]\d+)?\s*%/.test(text);
  if(custody&&rewardShare&&reply)
    add('cash-custody','Pedido de guardar dinheiro em troca de uma porcentagem',custody,'O remetente pede ajuda para guardar ou mover valores e oferece participação para obter uma resposta. Esse arranjo merece investigação independente.');

  const impersonation=positiveMatch(text,/\b(?:you to|voce para)\s+(?:stand in as|pose as|act as|se passar por)\s+(?:(?:the|o|a|um|uma)\s+)?(?:next of kin|heir|herdeiro|herdeira)\b/);
  if(impersonation&&/\b(?:deceased|falecid[oa]|deposit|deposito|bank|banco)\b/.test(text))
    add('false-heir','Pedido para assumir o papel de herdeiro de um depositante',impersonation,'A mensagem solicita que o destinatário se apresente como parente ou herdeiro para participar de valores bancários. A alegação de legitimidade no texto não comprova vínculo.');

  const compensation=/\b(?:compensat(?:ion|ing|e)|indenizacao|ressarcimento)\b/.test(text);
  const victims=/\b(?:scam victims?|victims? of (?:fraud|scam)|vitimas? de (?:golpe|fraude))\b/.test(text);
  const personalData=positiveMatch(text,/\b(?:forward|provide|send|envie|informe|encaminhe)\b[^.!?;]{0,90}\b(?:home address|phone number|endereco|telefone)\b/);
  if(compensation&&victims&&personalData&&/(?:[$€£]|\busd\b|\bdolares\b)/.test(text))
    add('victim-compensation','Compensação por golpe solicita dados pessoais por mensagem',personalData,'Uma promessa monetária para vítimas acompanhada de coleta de contato pode ser uma nova tentativa de fraude. Confira diretamente com a instituição responsável.');

  const crypto=/\b(?:bitcoin|btc|crypto|criptomoedas?)\b/.test(text);
  const credited=/\b(?:deposited|credited|depositad[oa]s?|creditad[oa]s?)\b/.test(text);
  const suppliedCredentials=/\b(?:password|senha|contrasena)\s*:/.test(text)&&/\b(?:customer id|user(?:name)?|login|usuario|id)\s*:/.test(text);
  if(crypto&&credited&&suppliedCredentials&&external)
    add('crypto-credit-login','Crédito de cripto acompanhado de senha e acesso externo','A mensagem afirma depósito e fornece identificador e senha para outra organização.','Um saldo anunciado e credenciais fornecidas não demonstram que existam fundos disponíveis. Não use esse acesso para testar o suposto saldo.');

  // O sinal é a combinação coercitiva, não a sigla KYC isolada ou o domínio externo sozinho.
  const verify=positiveMatch(text,/\b(?:verify|verification|verifique|verificacao|update|atualizacao)\b/);
  const kyc=/\b(?:kyc|know your (?:client|customer)|financial regulations|regulacoes financeiras)\b/.test(text);
  const restriction=/\b(?:locked(?: out)?|restricted|bloquead[oa]|restrit[oa])\b/.test(text);
  const conditional=/\b(?:in order to|to unlock|if you don.t|not up to date|required to continue|para desbloquear|se nao|para continuar)\b/.test(text);
  if(verify&&kyc&&restriction&&conditional&&external) {
    notes.push('Verificação financeira com restrição e destino externo: confirme a instituição e o canal no aplicativo conhecido. Essa combinação isolada não pontua; o vínculo com o parceiro não foi verificado.');
    const collectId=positiveMatch(text,/\b(?:provide|providing|submit|send|envie|forneca|apresente)\b[^.!?;]{0,65}\b(?:id document|photo id|identity document|documento de identidade)\b/);
    if((collectId&&/\bselfie\b/.test(text))||mixedWords.length>=3)
      add('coercive-kyc','Verificação financeira coercitiva com sinais adicionais',collectId||'Texto com mistura de alfabetos em várias palavras.','A restrição e o destino externo acompanham coleta de documento e selfie ou ofuscação do texto. A combinação merece revisão, sem comprovar fraude.');
  }

  // Atualizar uma carteira sozinho não basta: exige ameaça condicionada à atualização.
  const walletUpdate=positiveMatch(text,/\b(?:upgrade|update|atualize|atualizar|atualizacao)\b/);
  const walletContext=/\b(?:wallets?|carteira|crypto(?:currency)?|cripto(?:moedas?)?)\b/.test(text);
  const conditionalLoss=/\b(?:failure to|fail to|neglect to)\s+(?:upgrade|update)\b[^.!?;]{0,150}\b(?:loss|lost|lose)\b|\b(?:if|se)\b[^.!?;]{0,65}\b(?:upgrade|update|atualiz\w*)\b[^.!?;]{0,100}\b(?:lose|lost|loss|perder|perda)\b/.test(text);
  const softwareLock=/\b(?:wallets?|carteiras?)\b[^.!?;]{0,70}\b(?:not up to date|desatualizad[ao]s?)\b[^.!?;]{0,120}\b(?:locked|blocked|bloquead[ao]s?)\b/.test(text);
  if(walletUpdate&&walletContext&&(conditionalLoss||softwareLock))
    add('wallet-update-threat','Atualização de carteira condicionada a perda ou bloqueio',walletUpdate,'A mensagem associa a atualização da carteira à perda de ativos ou bloqueio por software desatualizado. Confira pelo aplicativo conhecido; domínios coincidentes não validam a solicitação.');

  // Detecta o convite de participação, não uma notícia ou auditoria sobre superfaturamento.
  const overbilling=/\b(?:over[ -]?invoic(?:ed|ing)|inflated invoices?|superfaturad[oa]s?|superfaturamento)\b/.test(text);
  const collaboration=positiveMatch(text,/\b(?:solicit|request)\b[^.!?;]{0,100}\b(?:collaborat\w* with (?:me|us)|your (?:assistance|participation))\b|\b(?:participe|colabore)\s+(?:conosco|comigo)\b/);
  const release=/\b(?:payment release|release (?:the )?payment|facilitat\w* (?:the )?payment|liberar (?:o )?pagamento|liberacao (?:do |de )?pagamento)\b/.test(text);
  if(overbilling&&collaboration&&release)
    add('overbilled-partnership','Colaboração para liberar contratos superfaturados',collaboration,'O remetente solicita participação na liberação de valores descritos como superfaturados. Alegações de ausência de risco não comprovam a legitimidade da proposta.');

  const cancelPurchase=/\b(?:did not make this purchase|didn.t (?:make|authorize) (?:this |the )?purchase|nao (?:fez|reconhece|autorizou) (?:esta |essa |a )?compra|cancel (?:the |your )?subscription|cancelar (?:a )?assinatura)\b/.test(text);
  const refund=/\b(?:refund|reembolso|estorno)\b/.test(text);
  const phone=/(?:\+?\d[\d ()-]{7,}\d)/.test(text);
  const callback=positiveMatch(text,/\b(?:please )?(?:call|contact|ligue|contate)\b[^.!?;]{0,100}\b(?:within \d{1,3} hours?|em (?:ate )?\d{1,3} horas?)\b/);
  const charge=/(?:[$€£]|r\$|\busd\s*)\s*\d/.test(text)&&/\b(?:invoice|purchase|subscription|fatura|compra|assinatura)\b/.test(text);
  if(charge&&cancelPurchase&&refund&&phone&&callback)
    add('refund-callback','Cobrança com prazo para contato e reembolso',callback,'Uma cobrança acompanhada de cancelamento, reembolso e prazo para telefonar pode induzir contato com falso suporte. Confira a transação e o telefone pelo serviço que você já utiliza. O número não foi investigado.');
  return evidence;
}
