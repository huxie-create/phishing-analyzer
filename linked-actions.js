import {domainKey} from './software-signals.js';
import {normalizeText} from './content-signals.js';
import {positiveMatch} from './intent-signals.js';

// Relaciona o texto do botão ao destino, sem visitar o site ou resolver redirecionamentos.
export function linkedActions({text, senderDomain, links, anchors=[]}) {
  const evidence=[], add=(id,title,detail,reason,points=4)=>evidence.push({id,title,detail,reason,points});
  const urls=[...new Set(links)].flatMap(value=>{try{const u=new URL(value);return /^https?:$/.test(u.protocol)?[u]:[];}catch{return[];}});
  const outside=u=>!!senderDomain&&domainKey(u.hostname)!==domainKey(senderDomain);
  const external=urls.filter(outside);
  // Um botão de imagem também pode abrir uma resposta por e-mail, sem URL web.
  const incident=/\b(?:someone tried to [li]og in|unusual sign.in|new sign.in|acesso (?:suspeito|desconhecido)|tentativa de acesso)\b/.test(text);
  const mailAction=anchors.find(a=>{
    try {
      const u=new URL(a.href);
      if(u.protocol!=='mailto:')return false;
      const recipients=[decodeURIComponent(u.pathname),u.searchParams.get('cc')||'',u.searchParams.get('bcc')||''].join(',');
      const different=recipients.split(/[,;]/).some(address=>{
        const host=address.trim().split('@')[1];
        return host&&senderDomain&&domainKey(host)!==domainKey(senderDomain);
      });
      return different&&(a.images>0||/\b(?:report|denunciar|relatar)\b/.test(normalizeText(a.text+' '+(u.searchParams.get('subject')||''))));
    } catch {return false;}
  });
  if(incident&&mailAction)add('security-mailto','Alerta de acesso direciona contato para outra organização','Botão de resposta por e-mail com destinatário externo ao remetente.','O aviso de acesso usa um botão ou imagem para iniciar contato fora da organização do remetente. Confira no aplicativo conhecido. A imagem e a identidade do destinatário não foram verificadas.');

  // Promoção isolada não prova fraude: este conjunto vale apenas dois pontos.
  const survey=/\b(?:sondage|survey|pesquisa)\b/.test(text);
  const promisedPrize=/\b(?:vous recevrez un prix|votre recompense|receive (?:a |your )?prize|receba (?:seu |um )?premio)\b/.test(text);
  const scarcity=/\b(?:depechez-vous|nombre de lots[^.!?;]{0,40}limite|limited prizes|premios limitados)\b/.test(text);
  const surveyLink=anchors.find(a=>{
    try {return /^https?:$/.test(new URL(a.href).protocol)&&(!senderDomain||outside(new URL(a.href)))&&positiveMatch(normalizeText(a.text),/\b(?:repondez|reponds|responda|answer|take the survey)\b/);}catch{return false;}
  });
  if(survey&&promisedPrize&&scarcity&&surveyLink)add('survey-prize','Pesquisa com promessa de prêmio e pressão para responder',surveyLink.text,'A promessa de prêmio limitado acompanha um botão para responder fora da organização indicada. Promoções legítimas também podem apresentar esse padrão; ele soma apenas 2 pontos.',2);
  const userInfo=urls.filter(u=>u.username||u.password);
  if(userInfo.length)add('url-userinfo','Endereço com identidade antes do host',userInfo.map(u=>`${u.protocol}//[identidade omitida]@${u.host}`).join('; '),'O texto antes de @ não é o site de destino. Essa construção pode disfarçar para onde o link leva.');
  const ipDest=external.filter(u=>/^\[.*\]$|^(?:\d{1,3}\.){3}\d{1,3}$/.test(u.hostname));
  const accountAction=positiveMatch(text,/\b(?:enter|submit|verify|update|digite|informe|atualize|confirme)\b[^.!?;]{0,60}\b(?:password|account|senha|conta|credenciais|dados)\b/);
  if(ipDest.length&&accountAction)add('access-ip','Pedido de acesso aponta para endereço IP',ipDest.map(u=>u.hostname).join(', '),'O pedido de acesso leva a um IP fora do domínio do remetente. Confira a origem por um canal conhecido.');

  const delivery=/\b(?:correios|postagem|encomenda|retirada|parcel|delivery|shipment)\b/.test(text);
  const judicial=/\b(?:intimacao|tribunal|processo trabalhista|acao trabalhista|court|subpoena)\b/.test(text);
  const linkedGuide=anchors.find(a=>{
    try{return outside(new URL(a.href))&&/\b(?:emitir|emita|baixar|baixe|obter|download|issue)\b[^.!?;]{0,35}\b(?:guia|autorizacao|guide|label)\b/.test(normalizeText(a.text));}catch{return false;}
  });
  if(delivery&&linkedGuide)add('external-delivery-guide','Guia de retirada em outra organização',linkedGuide.text,'A mensagem direciona a emissão da guia para fora da organização indicada no remetente. Verifique no portal de entrega conhecido; um intermediário legítimo também pode produzir esse sinal.');
  const linkedArchive=anchors.find(a=>{
    try{return outside(new URL(a.href))&&/\.(?:zip|rar|7z|exe|js|vbs|lnk|iso|img)(?:$|[?#\s])/i.test(a.text+' '+new URL(a.href).pathname);}catch{return false;}
  });
  if(judicial&&linkedArchive)add('judicial-download','Intimação direciona para arquivo de risco externo',linkedArchive.text||'Arquivo indicado no caminho do link','A combinação de intimação e arquivo compactado/executável em outra organização merece revisão. O destino e o arquivo não foram abertos.');

  const deviceDestination=urls.some(u=>/\/(?:device(?:login|auth)|device)(?:\/|$)/i.test(u.pathname));
  const suppliedCode=/\b(?:codigo|sequencia|code|sequence)\s*(?:de (?:acesso|autorizacao)\s*)?(?:[:=]|is|e)?\s*[a-z0-9]{4}(?:-[a-z0-9]{4}|[a-z0-9]{2,6})\b/.test(text);
  const codeAction=positiveMatch(text,/\b(?:use|enter|type|utilize|digite|insira|informe)\b[^.!?;]{0,45}\b(?:code|sequence|codigo|sequencia)\b/);
  if(deviceDestination&&suppliedCode&&codeAction)add('device-code','Autorização com código fornecido por mensagem',codeAction,'Um código de dispositivo recebido por e-mail pode autorizar a sessão de outra pessoa, mesmo em uma página oficial. Use somente o código gerado no dispositivo e no fluxo que você iniciou.');

  const financial=/\b(?:banco|bancari[ao]|internet banking|bank|banking|cartao|card|fraud|fraude|compra|purchase)\b/.test(text);
  const remoteTool=/\b(?:anydesk|teamviewer|rustdesk|supremo|remote desktop|acesso remoto|controle remoto|remote (?:access|control))\b/.test(text);
  const grantRemote=positiveMatch(text,/\b(?:aceite|permita|autorize|allow|accept|grant)\b[^.!?;]{0,40}\b(?:acesso remoto|controle remoto|remote (?:access|control))\b/)
    || positiveMatch(text,/\b(?:envie|mande|send|share)\b[^.!?;]{0,40}\b(?:identificador de conexao|remote access (?:id|code)|connection id)\b/);
  if(financial&&remoteTool&&grantRemote)add('financial-remote','Atendimento financeiro solicita controle remoto',grantRemote,'O acesso remoto pode permitir controle do aparelho durante uma operação bancária. Interrompa o fluxo e confira diretamente com a instituição.');

  const allocation=/\b(?:token allocation|airdrop|distribuicao de tokens|alocacao de tokens)\b/.test(text);
  const expiry=/\b(?:before (?:the )?(?:deadline|final time)|antes do prazo|prazo de resgate|requests made after|unclaimed tokens)\b/.test(text);
  const claimLink=anchors.find(a=>{
    try{return outside(new URL(a.href))&&positiveMatch(normalizeText(a.text),/\b(?:claim|redeem|resgate|resgatar)\b/);}catch{return false;}
  });
  if(allocation&&expiry&&claimLink)add('token-allocation-deadline','Distribuição de tokens com prazo leva a resgate externo',claimLink.text,'A promessa de tokens e o prazo acompanham um botão de resgate em outra organização. Confira a campanha e as permissões por um canal conhecido. Campanhas legítimas também podem apresentar essa combinação.');
  return evidence;
}
