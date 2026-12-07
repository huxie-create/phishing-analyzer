import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {analyze} from './analyzer.js';
const mail=body=>`From: equipe@empresa.example\nContent-Type: text/plain; charset=utf-8\n\n${body}`;
for(const id of ['YS01','YS04','YL02','YL05'])test(`regressão da rodada 2.3: ${id}`,async()=>{
 const r=await analyze(await readFile(new URL(`./evaluation/holdout-v23/sinteticos/${id}.eml`,import.meta.url)),{mode:'eml'});
 if(id.startsWith('YL')){assert.equal(r.score,0);assert.equal(r.classification,'BAIXO RISCO');}
 else assert.ok(r.score>=4);
});
test('airdrop combina resgate e conexão de carteira, sem alertar conexão comum',async()=>{
 const r=await analyze(mail('Airdrop available. Claim your free NFT. Connect your wallet at https://reward.example.'));
 assert.equal(r.score,4);
 for(const body of ['Connect your wallet to the application you already use: https://app.example.', 'Our report explains airdrop campaigns. https://news.example.', 'Airdrop alert: never claim the reward or connect your wallet. https://news.example.'])
  assert.equal((await analyze(mail(body))).score,0);
});
test('extorsão inclui partilha e transmissão sem afirmar que houve invasão',async()=>{
 for(const body of ['Posso partilhar as suas fotos. Para impedir, terá de transferir bitcoins para a carteira.', 'Irei transmitir o vídeo aos seus contactos. Pagar 500 reais evita a divulgação.']){
  const r=await analyze(mail(body));assert.ok(r.score>=4);
  assert.ok(r.evidence.some(e=>e.reason.includes('não comprova')));
 }
 for(const body of ['Posso partilhar as fotos da viagem com seus contactos.','Para concluir a compra combinada, transferir bitcoins para a carteira é uma opção.'])
  assert.equal((await analyze(mail(body))).score,0);
});
test('troca de beneficiário depende do contexto de pagamento',async()=>{
 assert.equal((await analyze(mail('O IBAN mudou. Troque o beneficiário da fatura pelo indicado.'))).score,4);
 for(const body of ['O IBAN permanece igual. Não troque o beneficiário da fatura.','Troque o beneficiário do seguro conforme sua solicitação.'])
  assert.equal((await analyze(mail(body))).score,0);
});
test('envio de fotos dos números de resgate equivale ao envio dos códigos',async()=>{
 assert.equal((await analyze(mail('Adquira vouchers e encaminhe fotos dos números de resgate.'))).score,4);
 assert.equal((await analyze(mail('Buy gift cards and forward pictures of the redemption numbers.'))).score,4);
 assert.equal((await analyze(mail('Adquira vouchers para a equipe, mas nunca encaminhe fotos dos números de resgate.'))).score,0);
});
test('relatórios com APY não pontuam, mas um convite fora do relatório continua sendo visto',async()=>{
 const report='The investment report lists 12% APY from staking last quarter. https://research.example/report.';
 assert.equal((await analyze(mail(report))).score,0);
 assert.equal((await analyze(mail(report+' Register now to start earning with this program.'))).score,4);
});
test('instrução local não confunde documentação externa com o destino da varredura',async()=>{
 const local='Scan your computer using the antivirus already installed. Do not download other software. Documentation: https://manual.example.';
 assert.equal((await analyze(mail(local))).score,0);
 assert.equal((await analyze(mail(local+' Scan your device to protect your assets at https://scan.example.'))).score,4);
});
test('alegar execução local não neutraliza link na própria instrução',async()=>{
 const r=await analyze(mail('Scan your device using the installed antivirus at https://scan.example to protect your assets.'));
 assert.ok(r.score>=4);
});
test('negação de download não esconde uma segunda ordem positiva',async()=>{
 const r=await analyze(mail('Do not download other software. Download the webscan application at https://scan.example and scan your device for security.'));
 assert.ok(r.score>=4);
});
