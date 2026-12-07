// Procura pedidos e combinações de contexto. O texto já chega normalizado.
// Uma orientação como “não envie” não é tratada como uma solicitação.
export function positiveMatch(text, expression) {
  for (const match of text.matchAll(new RegExp(expression.source, "g"))) {
    const before = text.slice(Math.max(0, match.index - 45), match.index);
    if (!/\b(?:nao|nunca|never|do not|don't|evite|avoid|no)\s+(?:please\s+|ask you to\s+|lhe pedira para\s+|pedira para\s+)?$/.test(before))
      return match[0];
  }
  return "";
}

export function intentSignals(text) {
  const secretRequest = positiveMatch(text,
    /\b(?:enter|provide|submit|send|need|update|verify|confirm|restore|accept|informe|envie|digite|atualize|confirme|valide|introduzca)\b[^.!?;]{0,90}\b(?:recovery (?:phrase|words)|seed phrase|keystore phrase|mnemonic(?: phrase)?|(?:12|24|twelve|twenty-four)[ -]word(?:s)? (?:phrase|seed)|frase de (?:recuperacao|(?:12|24|doze|vinte e quatro) palavras)|chave privada|private key)\b/);

  // Enviar um segredo a alguém é diferente de confirmar a conta no próprio serviço.
  const credentialTransfer = positiveMatch(text,
    /\b(?:send|share|forward|reply with|envie|mande|compartilhe|encaminhe|responda com)\b[^.!?;]{0,75}\b(?:senha|password|contrasena|(?:verification|security|one-time|otp) code|codigo (?:de (?:verificacao|seguranca|acesso|seis digitos)|sms))\b/)
    || (/\b(?:sms|autenticador|authenticator|one.time|uso unico)\b/.test(text)
      ? positiveMatch(text, /\b(?:send|share|forward|envie|mande|compartilhe|encaminhe)\b[^.!?;]{0,65}\b(?:codigo|code|otp)\b/) : "");
  const unsolicitedMfa = /\b(?:autenticador|authenticator|mfa|segundo fator|two.factor)\b/.test(text)
    && /\b(?:sem (?:voce )?(?:ter )?(?:iniciado|solicitado)|nao (?:iniciou|solicitou)|did not (?:start|request)|didn't (?:start|request)|not initiated|without (?:you )?(?:starting|requesting))\b/.test(text)
    ? positiveMatch(text, /\b(?:aprove|aprov[ae]r|aceite|approve|accept|tap approve)\b[^.!?;]{0,80}\b(?:solicitacao|notificacao|acesso|request|notification|prompt|sign.in)\b/) : "";

  // Recibo e rastreamento não equivalem a pedir uma taxa. Uma nova cobrança continua sendo examinada.
  const paymentDemand = positiveMatch(text,
    /\b(?:pague|pagar|efetue|realize|conclua|complete|pay|settle|abone)\b[^.!?;]{0,85}\b(?:taxa|fee|pagamento|payment|tarifa|pago|customs|duties)\b/)
    || positiveMatch(text, /\b(?:pay|pague|abone)\s+(?:only\s+|apenas\s+)?(?:r\$|\$|€|£)\s*\d/)
    || positiveMatch(text, /\b(?:taxa|fee|tarifa)\b[^.!?;]{0,60}\b(?:pendente|pending|devida|due|em atraso)\b/);
  const deliveryPayment = /\b(?:entrega|encomenda|delivery|parcel|package|envio|paquete|aduana)\b/.test(text) && paymentDemand;

  const giftPurchase = positiveMatch(text,
    /\b(?:compre|comprar|adquira|buy|purchase|get)\b[^.!?;]{0,80}\b(?:cartoes?[ -]presente|cartao[ -]presente|gift[ -]?cards?|vouchers?)\b/);
  const giftCodes = positiveMatch(text,
    /\b(?:envie|mande|encaminhe|compartilhe|send|email|forward|share)\b[^.!?;]{0,90}\b(?:codigos?|codes?|pins?|numeros? de resgate|redemption numbers?)\b/);
  const giftCardRequest = giftPurchase && giftCodes;

  const consent = positiveMatch(text,
    /\b(?:aceite|aceitar|autorize|authorize|authorise|allow|grant|approve|conceda|permita|accept)\b[^.!?;]{0,90}\b(?:permissoes|permissions?|acesso|access|aplicativo|application|app)\b/);
  const mailboxScope = /\b(?:ler|read|acessar|access)\b[^.!?;]{0,60}\b(?:todas? (?:as |suas? |as suas? )*(?:mensagens|emails|e-mails)|all (?:your )?(?:mail|messages|emails)|caixa postal|mailbox)\b/.test(text);
  const persistentAccess = /\b(?:manter|mantenha|maintain|retain|keep|permanente|permanent|offline)\b[^.!?;]{0,50}\b(?:acesso|access)\b/.test(text)
    || /\b(?:acesso|access)\b[^.!?;]{0,35}\b(?:permanente|permanent|offline)\b/.test(text);
  const mailboxConsent = mailboxScope && persistentAccess ? consent : "";

  // A evidência é a ameaça junto da cobrança; não comprova que houve invasão.
  const threatPatterns = [
    /\b(?:i|we)\s+(?:will|can|shall)\b[^.!?;]{0,150}\b(?:share[ds]?|leak(?:ed)?|publish|expose|distribute)\b/,
    /\b(?:vou|vamos|irei|iremos|posso|podemos|poderei)\b[^.!?;]{0,80}\b(?:divulgar|vazar|publicar|enviar|transmitir|partilhar|compartilhar)\b/,
  ];
  const threats = threatPatterns.flatMap(pattern => [...text.matchAll(new RegExp(pattern.source, 'g'))])
    .filter(match => positiveMatch(text.slice(Math.max(0, match.index - 45), match.index + match[0].length), /\b(?:i|we|vou|vamos|irei|iremos|posso|podemos|poderei)\b/));
  // Publicar a gravação de uma aula não é ameaça. Procura conteúdo do destinatário
  // ou pagamento explicitamente ligado a impedir a divulgação.
  const privateThreat = threats.find(match => {
    const context = text.slice(match.index, match.index + match[0].length + 180).split(/[.!?](?:\s|$)/)[0];
    return /\b(?:your|suas?|seus?|private|privad[ao]s?|intim[ao]s?)\s+(?:private |personal |intimas? |privad[ao]s? )?(?:videos?|fotos?|photos?|recordings?|gravacoes|dados|data|correspondencia|correspondence|emails?|mensagens|messages)\b/.test(context);
  })?.[0] || '';
  const preventDisclosure = /\b(?:prevent|stop|impedir|evitar)\b[^.!?;]{0,50}\b(?:release|exposure|disclosure|divulgacao|publicacao)\b|\b(?:pagar|pagamento|pay|payment)\b[^.!?;]{0,50}\b(?:evita|impede)\b[^.!?;]{0,30}\bdivulgacao\b/.test(text);
  const extortionPayment = positiveMatch(text,
    /\b(?:transfer|send|pay|pague|pagar|transfira|transferir|envie|enviar|make the payment)\b[^.!?;]{0,90}\b(?:bitcoins?|btc|crypto|criptomoedas?|wallet|carteira|payment|pagamento|pix|dollars?|dolares|reais)\b/)
    || positiveMatch(text, /\b(?:pay|pague|transfira|transfer|send)\s+(?:me\s+)?(?:r\$|\$|€|£)\s*\d/);
  const extortion = extortionPayment && (privateThreat || (preventDisclosure ? threats[0]?.[0] : ''));

  const windfallContext = /\b(?:abandoned|unclaimed|heranca|inheritance|next of kin|prize|premio|winner|trunk boxes)\b/.test(text);
  const hasLargeAmount = value => [...value.matchAll(/(?:r\$|[$£€]|\busd)\s*([\d][\d.,]*)/g)].some(m => {
    const units = m[1].replace(/[.,]+$/, "").replace(/[.,]\d{2}$/, "").replace(/[.,]/g, "");
    return Number(units) >= 1_000_000;
  }) || /(?:\d[\d.,]*\s*(?:millions?|milhoes|milhao)\b|[$£€]\s*\d+(?:[.,]\d+)?\s*m\b)/.test(value);
  const largeAmount = hasLargeAmount(text);
  const windfallRequest = positiveMatch(text,
    /\b(?:reconfirm|confirm|send|provide|informe|envie|confirme)\b[^.!?;]{0,100}\b(?:full name|full address|phone number|nome completo|endereco|telefone|bank details)\b/);
  const abandonedFortune = windfallContext && largeAmount && windfallRequest;
  // “You won't” não é “you won”. Prêmio, valor e resgate precisam estar próximos.
  const prizeClaim = [...text.matchAll(/\b(?:won you|you (?:have )?won(?!['’]t)|selected (?:you|as)|ganhou|foi selecionad[ao]|premiad[ao])\b/g)].some(m=>{
    const nearby=text.slice(Math.max(0,m.index-600),m.index+600);
    const amount=hasLargeAmount(nearby);
    return amount && !!positiveMatch(nearby,/\b(?:get back to me|reply|respond|contact me|claim|responda|entre em contato|resgate)\b/);
  });

  const accountIncident = /\b(?:novo acesso|new sign.in|unusual sign.in|acesso (?:suspeito|desconhecido)|nao reconheco este acesso|report the user|report (?:this |the )?activity|removeu (?:seu |o )?metodo de duas etapas|(?:two.factor|second factor) (?:was )?(?:removed|disabled)|nao fui eu|nao reconheco (?:esta |essa |a )?(?:transferencia|transacao|compra)|cancele (?:sua |a )?transferencia)\b/.test(text);
  const tokenSync = /\b(?:itoken|token|bancari[ao]|caixas eletronicos)\b/.test(text)
    && /\b(?:bloqueio|bloquead[ao]|block|blocked)\b/.test(text)
    && positiveMatch(text, /\b(?:sincronizacao|sincronia|synchronize|sincronize|atualizacao (?:dos? |de )?(?:seus? )?dados)\b/);

  // Sinal de ofuscação, não uma tradução: palavras inteiras em outro idioma não contam.
  const mixedWords = [...new Set((text.replace(/https?:\/\/\S+/g," ").match(/[\p{L}]{4,}/gu) || [])
    .filter(word => /[a-z]/.test(word) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(word)))];
  return { secretRequest, credentialTransfer, unsolicitedMfa, deliveryPayment, giftCardRequest, mailboxConsent, extortion, abandonedFortune, prizeClaim, accountIncident, tokenSync, mixedWords };
}
