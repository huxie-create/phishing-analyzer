import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {analyze} from './analyzer.js';
const mail=(text,headers='')=>`From: suporte@empresa.example\n${headers}Content-Type: text/plain; charset=utf-8\n\n${text}`;

for(const id of ['WS02','WS05','WL04'])test(`regressão da rodada 2.1: ${id}`,async()=>{
 const r=await analyze(await readFile(new URL(`./evaluation/holdout-v21/sinteticos/${id}.eml`,import.meta.url)),{mode:'eml'});
 if(id==='WL04'){
  assert.equal(r.score,0);
  assert.equal(r.classification,'BAIXO RISCO');
  assert.ok(r.notes.some(n=>n.startsWith('Permissões sensíveis:')));
 }else assert.ok(r.score>=4);
});
test('frase keystore também é segredo, inclusive com pedido indireto',async()=>{
 assert.ok((await analyze(mail('You need to accept the changes with your keystore phrase.'))).score>=4);
 assert.equal((await analyze(mail('Never provide your keystore phrase.'))).score,0);
});
test('SMS por resposta ou senha por e-mail é sinal forte sem link',async()=>{
 for(const text of ['Envie o código recebido por SMS respondendo a esta mensagem.','Please send your password to our support team.','Share the verification code with our agent.'])
  assert.equal((await analyze(mail(text))).score,4);
 for(const text of ['Nunca envie o código recebido por SMS.','Your SMS code is 123456. Never share the verification code.','Envie o código do produto para o orçamento.'])
  assert.ok((await analyze(mail(text))).score<3);
});
test('aprovação de MFA exige contexto não iniciado e respeita negação',async()=>{
 assert.equal((await analyze(mail('Approve the request in the authenticator even if you did not start a session.'))).score,4);
 for(const text of ['Never approve the request in the authenticator if you did not start a session.','Aprove a solicitação no autenticador após iniciar sua própria sessão.'])
  assert.equal((await analyze(mail(text))).score,0);
});
test('permissões e destino externo não bastam; finalidade incompatível continua alertando',async()=>{
 const request='Aceite as permissões do aplicativo para ler todas as suas mensagens e manter acesso à caixa postal.';
 assert.equal((await analyze(mail(request))).score,0);
 assert.equal((await analyze(mail(request+' https://terceiro.example/consent'))).score,0);
 for(const prefix of ['Para abrir o documento, ', 'Aprovado pelo setor de TI. Migração autorizada por você. Para abrir o documento, '])
  assert.equal((await analyze(mail(prefix+request+' https://terceiro.example/consent'))).score,4);
});
test('remoção de MFA e cancelamento de transação exigem destino externo',async()=>{
 for(const text of ['Você removeu seu método de duas etapas. Não fui eu','Não reconheço esta transferência. Cancele sua transferência.']){
  assert.equal((await analyze(mail(text+' https://externo.example/', 'Authentication-Results: mx.example; dmarc=fail\n'))).score,4);
  assert.equal((await analyze(mail(text+' https://conta.empresa.example/'))).score,0);
 }
});
test('verificação exigida de terceiros não desaparece diante de negação posterior',async()=>{
 const r=await analyze(mail("We require all customers to verify their wallets at https://externo.example. If you don't update your wallet, you will lose access."));
 assert.ok(r.score>=4);
});
test('sincronização de token combina bloqueio e destino externo',async()=>{
 const body='Evite o bloqueio nos caixas eletrônicos. Faça a sincronização do token.';
 assert.ok((await analyze(mail(body+' https://outro.example/'))).score>=4);
 assert.equal((await analyze(mail(body+' https://empresa.example/'))).score,0);
 assert.equal((await analyze(mail('Documentação de sincronização do token: https://outro.example/'))).score,0);
});
test('prêmio de grande valor pede resposta; números financeiros comuns não bastam',async()=>{
 for(const amount of ['$2.500,000.00','$3,000,000.00','USD 4.000.000,00'])
  assert.equal((await analyze(mail(`Your email has won you ${amount}. Kindly get back to me.`))).score,4);
 for(const text of ['Your email has won you $10,000.00. Kindly get back to me.','Revenue was $3,000,000.00 in the quarterly report.','Treinamento: "Your email has won you $3,000,000.00. Kindly get back to me."'])
  assert.equal((await analyze(mail(text))).score,0);
});
test('ofuscação mistura alfabetos nas palavras, não sinaliza idiomas inteiros',async()=>{
 const r=await analyze(mail('Соngrаtulаtіоns yоur іtеm sоld. https://externo.example', 'Authentication-Results: mx.example; dmarc=fail\n'));
 assert.equal(r.score,4);
 for(const text of ['Добрый день. Meeting confirmado. https://externo.example','Καλημέρα. Reunião confirmada. https://externo.example'])
  assert.equal((await analyze(mail(text))).score,0);
});
