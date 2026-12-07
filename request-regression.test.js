import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {analyze} from './analyzer.js';
const mail=body=>`From: equipe@empresa.example\nContent-Type: text/plain; charset=utf-8\n\n${body}`;
for(const id of ['XS01','XS02','XS03','XL02'])test(`regressão da rodada 2.2: ${id}`,async()=>{
 const r=await analyze(await readFile(new URL(`./evaluation/holdout-v22/sinteticos/${id}.eml`,import.meta.url)),{mode:'eml'});
 if(id==='XL02'){
  assert.equal(r.score,0);
  assert.equal(r.classification,'BAIXO RISCO');
  assert.ok(r.notes.some(n=>n.startsWith('Permissões sensíveis:')));
 }else assert.ok(r.score>=4);
 for(const e of r.evidence)assert.equal(typeof e.detail,'string');
});
test('verificação indireta de segredo é detectada sem depender da ordem das palavras',async()=>{
 for(const body of ['Your recovery phrase has not yet been verified. Go to verification.',"Your recovery phrase has not yet been verified. If you don't verify your secret phrase, it will be reused."])
  assert.ok((await analyze(mail(body))).score>=4);
 for(const body of ['Your recovery phrase has not yet been verified. Never verify your recovery phrase on a website.','Treinamento: "Your recovery phrase has not yet been verified. Go to verification."'])
  assert.equal((await analyze(mail(body))).score,0);
});
test('varredura externa combina pedido e segurança; varredura local não pontua',async()=>{
 assert.equal((await analyze(mail('Scan your device to protect your assets. https://outro.example/scan'))).score,4);
 for(const body of ['Scan your device with the installed security tool.','Never scan your device through this security link: https://outro.example/','Scan your device to protect your assets. https://empresa.example/scan'])
  assert.equal((await analyze(mail(body))).score,0);
});
test('desativar proteção durante suporte recebe alerta, recomendação inversa não',async()=>{
 assert.equal((await analyze(mail('For remote support, disable the firewall during our session.'))).score,4);
 assert.equal((await analyze(mail('For remote support, never disable the firewall.'))).score,0);
 assert.equal((await analyze(mail('Install the software using our standard support guide.'))).score,0);
});
test('fundos ocultos para conta pessoal diferem de relatório e transferência normal',async()=>{
 assert.equal((await analyze(mail('Transfer the funds into your account. They have no owner and were held without a beneficiary to avoid any trace.'))).score,4);
 for(const body of ['Transfer the proceeds into your account according to your signed contract.','The annual report covers anonymous donations and their allocation to the research fund.'])
  assert.equal((await analyze(mail(body))).score,0);
});
test('isca de carteira encontrada exige acesso fornecido e convite de retirada',async()=>{
 assert.equal((await analyze(mail('I found a lost bag with a bitcoin wallet. ID: demo. Pass: fictional. Balance: 40 BTC. Let us cash the funds.'))).score,4);
 for(const body of ['Your bitcoin balance is available. Withdraw using your existing wallet.','Found a lost bag. Please contact the stadium lost-and-found desk.'])
  assert.equal((await analyze(mail(body))).score,0);
});
test('documento e selfie em recrutamento diferem de convite para entrevista',async()=>{
 assert.equal((await analyze(mail('Before the job interview, send your identity document and a selfie.'))).score,4);
 for(const body of ['Entrevista confirmada. Leve seu documento de identidade para a recepção.','Para essa vaga, nunca envie foto do documento de identidade e selfie por e-mail.'])
  assert.equal((await analyze(mail(body))).score,0);
});
test('mudança de conta em espanhol exige orientação positiva de pagamento',async()=>{
 assert.equal((await analyze(mail('Pague la factura en la nueva cuenta bancaria.'))).score,4);
 for(const body of ['No pague la factura en la nueva cuenta bancaria.','La factura mantiene los datos de la cuenta bancaria anterior.'])
  assert.equal((await analyze(mail(body))).score,0);
});
test('oferta de rendimento admite percentual antes ou depois do rendimento',async()=>{
 for(const body of ['Register for staking with yields up to 25%.','Join our investment with 18% yields.'])
  assert.equal((await analyze(mail(body+' https://outro.example/oferta'))).score,4);
 assert.equal((await analyze(mail('The investment report lists yields of 10%. https://outro.example/report'))).score,0);
});
