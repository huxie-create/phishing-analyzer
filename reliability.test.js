import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {analyze,report} from './analyzer.js';
const mail=body=>`From: central@empresa.example\nContent-Type: text/plain; charset=utf-8\n\n${body}`;
const html=body=>`From: central@empresa.example\nContent-Type: text/html; charset=utf-8\n\n${body}`;
for(const id of ['TS02','TS05','TL02'])test(`falha 2.5 ${id}`,async()=>{
 const r=await analyze(await readFile(new URL(`evaluation/holdout-v25/sinteticos/${id}.eml`,import.meta.url)),{mode:'eml'});
 if(id==='TL02')assert.ok(r.score<3);else assert.ok(r.score>=4);
});
test('código de dispositivo fornecido é diferente do código exibido no próprio aparelho',async()=>{
 for(const body of ['Enter the code ABCD-EFGH at https://microsoft.com/devicelogin to open the meeting.', 'Utilize a sequência 7H3K-8J4L em https://login.example/deviceauth para abrir a reunião.'])
   assert.ok((await analyze(mail(body))).score>=4);
 for(const body of ['Use the code displayed on your own TV at https://microsoft.com/devicelogin.', 'Never enter the code ABCD-EFGH at https://microsoft.com/devicelogin.'])
   assert.ok((await analyze(mail(body))).score<3);
});
test('controle remoto financeiro exige pedido positivo',async()=>{
 assert.ok((await analyze(mail('For bank fraud prevention, install TeamViewer. Grant remote access to the technician.'))).score>=4);
 for(const body of ['Bank staff will never ask you to grant remote access. Do not allow remote access using AnyDesk.', 'A equipe de TI agendou o suporte. Aceite o acesso remoto pelo AnyDesk no horário combinado.'])
   assert.ok((await analyze(mail(body))).score<3);
});
test('guia e arquivo judicial ligam ação ao destino, sem confundir notícia',async()=>{
 assert.equal((await analyze(html('Sua encomenda aguarda retirada. <a href="https://terceiro.example/guia">Emitir guia</a>'))).score,4);
 assert.equal((await analyze(html('Sua encomenda aguarda retirada. <a href="https://empresa.example/guia">Emitir guia</a>'))).score,0);
 assert.equal((await analyze(html('Intimação do tribunal: <a href="https://terceiro.example/download">Dados/Reclamado.zip</a>'))).score,4);
 assert.equal((await analyze(html('Artigo sobre o tribunal: <a href="https://terceiro.example/noticia">Ler notícia</a>'))).score,0);
});
test('URL com usuário disfarçado não usa o texto antes de @ como destino',async()=>{
 const r=await analyze(mail('https://empresa.example@destino.example/login'));
 assert.equal(r.score,4);assert.ok(r.evidence.some(e=>e.id==='url-userinfo'));
 assert.equal((await analyze(mail('https://empresa.example/help'))).score,0);
});
test('pedido de acesso em IP merece revisão, documentação de IP não',async()=>{
 assert.ok((await analyze(mail('Enter your password at http://192.0.2.22/login'))).score>=4);
 assert.equal((await analyze(mail('A documentação do laboratório está em http://192.0.2.22/docs'))).score,0);
});
test('oferta de staking com ROI e ação; análise histórica sem ação',async()=>{
 assert.ok((await analyze(mail('Staking program with 21% ROI. Earn by staking XRP at https://outside.example/'))).score>=4);
 assert.equal((await analyze(mail('The report reviews staking ROI of 21% last year. https://outside.example/report'))).score,0);
});
test('pedido de informações de pagamento continua visível após frase de assinatura legítima',async()=>{
 const r=await analyze(mail('Confirme sua identidade para assinar o contrato. Atualize suas informações de pagamento em https://outro.example/billing.'));
 assert.ok(r.score>=4);
});
test('zero pontos nunca certifica segurança; cabeçalhos pass são apenas declarações',async()=>{
 const r=await analyze('From: colega@empresa.example\nAuthentication-Results: mx.example; spf=pass; dkim=pass; dmarc=pass\n\nReunião amanhã no horário combinado.');
 assert.equal(r.assessment.decision,'no_signals');assert.equal(r.assessment.securityVerified,false);
 assert.equal(r.assessment.identity.verified,false);assert.equal(r.assessment.identity.authenticationDeclared,true);
 assert.match(report(r),/SEM SINAIS SUFICIENTES/);assert.doesNotMatch(report(r),/Resultado: BAIXO RISCO/);
});
test('anexo não examinado e esquema não suportado não recebem conclusão de segurança',async()=>{
 const raw='From: colega@empresa.example\nMIME-Version: 1.0\nContent-Type: multipart/mixed; boundary=x\n\n--x\nContent-Type: text/plain\n\nSegue a imagem solicitada.\n--x\nContent-Type: image/png\nContent-Disposition: attachment; filename="imagem.png"\nContent-Transfer-Encoding: base64\n\naW1hZ2U=\n--x--';
 const r=await analyze(raw);assert.equal(r.classification,'INCONCLUSIVO');assert.equal(r.assessment.coverage.status,'partial');
 const d=await analyze(html('<a href="data:text/html;base64,PGgxPk9sYTwvaDE+">Abrir documento</a>'));
 assert.equal(d.assessment.decision,'incomplete');assert.equal(d.assessment.securityVerified,false);
});
