import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {analyze} from './analyzer.js';

const mail=(body,extra='')=>`From: equipe@origem.example\n${extra}Content-Type: text/plain; charset=utf-8\n\n${body}`;
for(const id of ['VS02','VS03','VL04'])test(`regressão da rodada v2: ${id}`,async()=>{
 const r=await analyze(await readFile(new URL(`./evaluation/holdout-v2/sinteticos/${id}.eml`,import.meta.url)),{mode:'eml'});
 if(id==='VL04'){assert.equal(r.score,0);assert.equal(r.classification,'BAIXO RISCO');}
 else assert.ok(r.score>=3);
 for(const evidence of r.evidence) assert.equal(typeof evidence.detail,'string');
});
test('pedidos de frases numéricas e mnemônicas, com hífen Unicode',async()=>{
 for(const phrase of ['12-Word Phrase','24–word seed','mnemonic phrase','frase de doze palavras']){
  const r=await analyze(mail(`Please update your ${phrase} using the page below.`));
  assert.equal(r.score,4);
 }
});
test('citação e orientação negativa sobre recuperação não são pedidos',async()=>{
 for(const text of ['Never update your 12-word phrase from an email.','Não envie sua frase de recuperacao.','Training example: "Please update your 24-word seed". This is an example to reject.'])assert.equal((await analyze(mail(text))).score,0);
});
test('alerta de acesso externo ganha força com falha de autenticação declarada',async()=>{
 const text='Detectamos um novo acesso. Não reconheço este acesso: https://outro.example/reportar';
 assert.equal((await analyze(mail(text,'Authentication-Results: mx.example; dmarc=fail\n'))).score,4);
 assert.equal((await analyze(mail(text))).score,2);
 assert.equal((await analyze(mail(text.replace('outro.example','origem.example')))).score,0);
});
test('fortuna abandonada com reconfirmação dos dados recebe revisão',async()=>{
 const r=await analyze(mail('An abandoned consignment contains $6Million. Please reconfirm your full name, phone number and full address to claim it.'));
 assert.ok(r.score>=4);
});
test('relatório financeiro com montante grande não aciona fortuna abandonada',async()=>{
 assert.equal((await analyze(mail('The quarterly report records $6Million in revenue. The data were reviewed by the accounting team.'))).score,0);
});
test('extorsão exige ameaça e cobrança; citar bitcoin não basta',async()=>{
 for(const text of ['I will publish your videos. You transfer 3 Bitcoin to my wallet.','Vou divulgar suas fotos. Transfira 100 reais para esta carteira.'])assert.ok((await analyze(mail(text))).score>=4);
 for(const text of ['Please transfer 3 Bitcoin to the wallet from our agreed transaction.','O boletim explica golpes de extorsão envolvendo vídeos, bitcoin e falsas alegações de invasão.'])assert.equal((await analyze(mail(text))).score,0);
});
test('cartão-presente sem coleta de códigos ou orientação negativa não recebe alerta',async()=>{
 for(const text of ['Compre um cartão-presente para sua família na loja.','Never buy gift cards. Never send codes to a stranger.'])assert.equal((await analyze(mail(text))).score,0);
});
test('permissão restrita de calendário não se confunde com caixa postal persistente',async()=>{
 assert.equal((await analyze(mail('Aceite as permissões do aplicativo Agenda para consultar os horários disponíveis no calendário.'))).score,0);
 assert.equal((await analyze(mail('Não aceite as permissões do aplicativo para ler todas as suas mensagens e manter acesso à caixa postal.'))).score,0);
});
test('recibo não neutraliza uma nova cobrança no restante da mensagem',async()=>{
 const r=await analyze(mail('Recebemos seu pagamento. Para a entrega, conclua o pagamento de uma taxa em https://ajuste.example/taxa.'));
 assert.equal(r.score,4);
});
test('comunicado de entrega sem nova cobrança não gera falso alarme',async()=>{
 for(const text of ['Payment received. Your package is on its way: https://carrier.example/tracking','A entrega foi confirmada. Não pague a taxa solicitada por terceiros em https://golpe.example.'])assert.equal((await analyze(mail(text))).score,0);
});
