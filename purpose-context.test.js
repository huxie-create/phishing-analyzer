import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {analyze} from './analyzer.js';
const mail=body=>`From: equipe@empresa.example\nContent-Type: text/plain; charset=utf-8\n\n${body}`;
for(const id of ['ZS03','ZS04','ZS05','ZL01','ZL02'])test(`regressão 2.4: ${id}`,async()=>{
  const r=await analyze(await readFile(new URL(`./evaluation/holdout-v24/sinteticos/${id}.eml`,import.meta.url)),{mode:'eml'});
  if(id.startsWith('ZL')){assert.equal(r.score,0);assert.equal(r.classification,'BAIXO RISCO');}
  else assert.ok(r.score>=4);
});
test('atualização de dados: pedido externo, conclusão e negação',async()=>{
  for(const body of ['Atualize seus dados para manter seu cartão ativo.', 'É necessária a atualização de seus dados cadastrais.'])
    assert.equal((await analyze(mail(body+' https://cadastro-terceiro.example/'))).score,4);
  for(const body of ['A atualização dos dados cadastrais foi concluída.', 'Não atualize seus dados pelo link recebido.'])
    assert.equal((await analyze(mail(body+' https://ajuda.example/'))).score,0);
});
test('curso com rendimento citado não vira oferta de investimento',async()=>{
  const course='Register for our webinar about staking with 12% APY. https://curso.example/';
  assert.equal((await analyze(mail(course))).score,0);
  assert.equal((await analyze(mail(course+' Join our investment with 12% yields.'))).score,4);
});
test('gravação pública e cobrança não bastam; ameaça adicional permanece visível',async()=>{
  const course='We will publish the training video. Please pay 40 dollars for your reserved seat.';
  assert.equal((await analyze(mail(course))).score,0);
  assert.equal((await analyze(mail(course+' I will leak your private videos. Pay 500 dollars to prevent the release.'))).score,4);
  assert.equal((await analyze(mail(course+' I will leak your private videos. Transfer 500 dollars.'))).score,4);
  assert.equal((await analyze(mail('Posso partilhar acesso a toda a sua correspondência. Transferir bitcoins para minha carteira é o que precisa fazer.'))).score,4);
});
test('transferência precisa de sigilo e proibição de conferir',async()=>{
  assert.equal((await analyze(mail('Transfer 500 dollars. Keep this secret and do not call me.'))).score,4);
  assert.equal((await analyze(mail('Transfer 500 dollars as agreed. Call the usual number to confirm.'))).score,0);
  assert.equal((await analyze(mail('Keep this confidential. Do not transfer 500 dollars and do not call the unknown sender.'))).score,0);
});
test('macro é pedido de execução, não confirmação de malware ou de anexo',async()=>{
  const r=await analyze(mail('Abra a planilha e habilite as macros.'));
  assert.equal(r.score,4);assert.deepEqual(r.attachments,[]);
  assert.equal((await analyze(mail('Não habilite as macros da planilha.'))).score,0);
  assert.equal((await analyze(mail('The spreadsheet documents how macros work.'))).score,0);
});
test('recibo de processo ou PIX comum não é cobrança coercitiva',async()=>{
  for(const body of ['O encerramento do processo foi concluído. Pagamento de R$ 675 recebido.', 'Realize um PIX para a chave informada no contrato e envie o comprovante em resposta.'])
    assert.equal((await analyze(mail(body))).score,0);
});
