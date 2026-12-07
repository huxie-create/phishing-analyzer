// O parecer descreve a evidência disponível; nunca certifica a segurança de uma mensagem.
export function assess({score,coverage=[],representations=[],sender,auth}) {
  const partial=coverage.length>0;
  const decision=score>=6?'strong_signals':score>=3?'review':partial?'incomplete':'no_signals';
  const labels={strong_signals:'SINAIS FORTES DE RISCO',review:'PRECISA DE REVISÃO',incomplete:'ANÁLISE INCOMPLETA',no_signals:'SEM SINAIS SUFICIENTES'};
  const actions={
    strong_signals:'Não siga as instruções da mensagem. Confira a solicitação por um canal que você já conhece.',
    review:'Confirme remetente, destino e finalidade por um canal conhecido antes de clicar, pagar ou conceder acesso.',
    incomplete:'Parte do conteúdo não pôde ser examinada. Não use esta pontuação para liberar links ou anexos.',
    no_signals:'As regras não encontraram sinais suficientes. Isso não valida o remetente nem torna links e anexos seguros.',
  };
  return {decision,label:labels[decision],action:actions[decision],securityVerified:false,
    coverage:{status:partial?'partial':'text_only',examined:representations,unexamined:coverage},
    identity:{senderPresent:!!sender,authenticationDeclared:Object.values(auth).some(v=>v.length),verified:false},
    limitations:['Identidade e autenticação não verificadas.','Destinos, reputação e conteúdo dos sites não verificados.','Regras de texto podem deixar passar golpes e gerar falsos alarmes.']};
}
