// Procura pedidos e combinações de contexto. O texto já chega normalizado.
// Uma orientação como “não envie” não é tratada como uma solicitação.
function positiveMatch(text, expression) {
  for (const match of text.matchAll(new RegExp(expression.source, "g"))) {
    const before = text.slice(Math.max(0, match.index - 45), match.index);
    if (!/\b(?:nao|nunca|never|do not|don't|evite|avoid|no)\s+(?:please\s+)?$/.test(before))
      return match[0];
  }
  return "";
}

export function intentSignals(text) {
  const secretRequest = positiveMatch(text,
    /\b(?:enter|provide|submit|send|need|update|verify|confirm|restore|informe|envie|digite|atualize|confirme|valide|introduzca)\b[^.!?;]{0,90}\b(?:recovery (?:phrase|words)|seed phrase|mnemonic(?: phrase)?|(?:12|24|twelve|twenty-four)[ -]word(?:s)? (?:phrase|seed)|frase de (?:recuperacao|(?:12|24|doze|vinte e quatro) palavras)|chave privada|private key)\b/);

  // Recibo e rastreamento não equivalem a pedir uma taxa. Uma nova cobrança continua sendo examinada.
  const paymentDemand = positiveMatch(text,
    /\b(?:pague|pagar|efetue|realize|conclua|complete|pay|settle|abone)\b[^.!?;]{0,85}\b(?:taxa|fee|pagamento|payment|tarifa|pago|customs|duties)\b/)
    || positiveMatch(text, /\b(?:pay|pague|abone)\s+(?:only\s+|apenas\s+)?(?:r\$|\$|€|£)\s*\d/)
    || positiveMatch(text, /\b(?:taxa|fee|tarifa)\b[^.!?;]{0,60}\b(?:pendente|pending|devida|due|em atraso)\b/);
  const deliveryPayment = /\b(?:entrega|encomenda|delivery|parcel|package|envio|paquete|aduana)\b/.test(text) && paymentDemand;

  const giftPurchase = positiveMatch(text,
    /\b(?:compre|comprar|adquira|buy|purchase|get)\b[^.!?;]{0,80}\b(?:cartoes?[ -]presente|cartao[ -]presente|gift[ -]?cards?|vouchers?)\b/);
  const giftCodes = positiveMatch(text,
    /\b(?:envie|mande|send|email|forward|share)\b[^.!?;]{0,90}\b(?:codigos?|codes?|pins?)\b/);
  const giftCardRequest = giftPurchase && giftCodes;

  const consent = positiveMatch(text,
    /\b(?:aceite|aceitar|autorize|authorize|authorise|allow|grant|approve|conceda|permita|accept)\b[^.!?;]{0,90}\b(?:permissoes|permissions?|acesso|access|aplicativo|application|app)\b/);
  const mailboxScope = /\b(?:ler|read|acessar|access)\b[^.!?;]{0,60}\b(?:todas? (?:as |suas? |as suas? )*(?:mensagens|emails|e-mails)|all (?:your )?(?:mail|messages|emails)|caixa postal|mailbox)\b/.test(text);
  const persistentAccess = /\b(?:manter|mantenha|maintain|retain|keep|permanente|permanent|offline)\b[^.!?;]{0,50}\b(?:acesso|access)\b/.test(text)
    || /\b(?:acesso|access)\b[^.!?;]{0,35}\b(?:permanente|permanent|offline)\b/.test(text);
  const mailboxConsent = mailboxScope && persistentAccess ? consent : "";

  // A evidência é a ameaça junto da cobrança; não comprova que houve invasão.
  const threat = positiveMatch(text,
    /\b(?:i|we)\s+(?:will|can|shall)\b[^.!?;]{0,150}\b(?:share[ds]?|leak(?:ed)?|publish|expose)\b/)
    || positiveMatch(text, /\b(?:vou|vamos|irei|iremos)\b[^.!?;]{0,80}\b(?:divulgar|vazar|publicar|enviar)\b/);
  const privateMaterial = /\b(?:videos?|fotos?|photos?|recordings?|gravacoes|dados|data|contacts?|contatos)\b/.test(text);
  const extortionPayment = positiveMatch(text,
    /\b(?:transfer|send|pay|pague|transfira|envie|make the payment)\b[^.!?;]{0,90}\b(?:bitcoin|btc|crypto|criptomoeda|wallet|carteira|payment|pagamento|pix|dollars?|dolares|reais)\b/)
    || positiveMatch(text, /\b(?:pay|pague|transfira|transfer|send)\s+(?:me\s+)?(?:r\$|\$|€|£)\s*\d/);
  const extortion = threat && privateMaterial && extortionPayment;

  const windfallContext = /\b(?:abandoned|unclaimed|heranca|inheritance|next of kin|prize|premio|winner|trunk boxes)\b/.test(text);
  const largeAmount = /(?:\d[\d.,]*\s*(?:millions?|milhoes|milhao)\b|\bmillions?\b|[$£€]\s*\d+(?:[.,]\d+)?\s*m\b)/.test(text);
  const windfallRequest = positiveMatch(text,
    /\b(?:reconfirm|confirm|send|provide|informe|envie|confirme)\b[^.!?;]{0,100}\b(?:full name|full address|phone number|nome completo|endereco|telefone|bank details)\b/);
  const abandonedFortune = windfallContext && largeAmount && windfallRequest;

  const accountIncident = /\b(?:novo acesso|new sign.in|unusual sign.in|acesso (?:suspeito|desconhecido)|nao reconheco este acesso|report the user|report (?:this |the )?activity)\b/.test(text);
  return { secretRequest, deliveryPayment, giftCardRequest, mailboxConsent, extortion, abandonedFortune, accountIncident };
}
