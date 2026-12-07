import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {analyze} from './analyzer.js';
const mail=(body,html=false)=>`From: equipe@empresa.example\nContent-Type: text/${html?'html':'plain'}; charset=utf-8\n\n${body}`;
const result=async(body,html=false)=>analyze(mail(body,html));

test('KYC com parceiro externo gera nota, sem aprovar identidade nem pontuar sozinho',async()=>{
  const r=await analyze(await readFile(new URL('evaluation/holdout-v31/sinteticos/UC02.eml',import.meta.url)),{mode:'eml'});
  assert.equal(r.score,0);assert.equal(r.assessment.identity.verified,false);
  assert.ok(r.notes.some(n=>n.includes('vínculo com o parceiro não foi verificado')));
});
test('alegação de parceria aprovada não remove outros sinais de coleta sensível',async()=>{
  const r=await result('KYC verification is required to continue. The account will be restricted. Our approved partner asks you to provide a photo ID and selfie at https://partner.example/');
  assert.ok(r.score>=4);
});
test('atualização com ameaça de perda independe de reputação presumida do domínio',async()=>{
  for(const url of ['https://empresa.example/update','https://other.example/update']){
    const r=await result('Please upgrade your wallet. Failure to upgrade could result in loss of your assets. '+url);
    assert.ok(r.evidence.some(e=>e.id==='wallet-update-threat'));
  }
  assert.ok((await result('Update your wallet app to use the new layout. Read the release notes at https://empresa.example/')).score<3);
});
test('bloqueio de carteira por atualização distingue aviso de manutenção comum',async()=>{
  assert.ok((await result('This software update can be done via the link. Wallets not up to date will be locked out. https://external.example/')).score>=4);
  assert.equal((await result('Wallet software maintenance will finish tonight. Your funds remain available.')).score,0);
});
test('cancelamento por telefone combina cobrança, reembolso e prazo',async()=>{
  const r=await result('Invoice: $480 subscription. If you did not make this purchase, please call customer support within 48 hours for a refund. Phone: +1 (202) 555-0194.');
  assert.ok(r.evidence.some(e=>e.id==='refund-callback'));
  assert.equal((await result('Invoice: $480 subscription. If you did not make this purchase, contact support at +1 (202) 555-0194 for a refund.')).score,0);
  assert.equal((await result('Invoice: $480 subscription. The refund has been processed. Contact support with questions at +1 (202) 555-0194.')).score,0);
});
test('orientação negativa sobre telefonar não vira convite de reembolso',async()=>{
  const r=await result('Invoice $480. If you did not make this purchase, do not call the number within 48 hours for a refund. Phone in the suspicious message: +1 (202) 555-0194.');
  assert.ok(!r.evidence.some(e=>e.id==='refund-callback'));
});
test('superfaturamento exige colaboração solicitada e liberação de pagamento',async()=>{
  assert.ok((await result('Participe conosco para liberar o pagamento dos contratos superfaturados.')).score>=4);
  assert.equal((await result('The audit found over invoiced contracts. Payment release was halted while the investigation continues.')).score,0);
  assert.equal((await result('Não participe conosco para liberar o pagamento dos contratos superfaturados.')).score,0);
});
test('resgate de tokens exige botão externo e prazo, sem confundir notícia',async()=>{
  const prefix='Token allocation program. Submit before the deadline. ';
  assert.ok((await result(prefix+'<a href="https://other.example/claim">Claim</a>',true)).score>=4);
  assert.equal((await result(prefix+'<a href="https://empresa.example/claim">Claim</a>',true)).score,0);
  assert.equal((await result(prefix+'<a href="https://news.example/article">Read the article</a>',true)).score,0);
  assert.equal((await result('Token allocation program. <a href="https://other.example/claim">Claim</a>',true)).score,0);
});
