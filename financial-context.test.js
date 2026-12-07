import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze} from './analyzer.js';
const mail=body=>`From: equipe@empresa.example\nContent-Type: text/plain; charset=utf-8\n\n${body}`;
const score=async body=>(await analyze(mail(body))).score;

test('códigos promocionais e código-fonte não são credenciais; pedido adicional continua visível',async()=>{
  for(const text of ['Enter promo code DEAL for a discount.','Envie seu código promocional para receber o desconto.','Submit source code to the project repository.'])
    assert.equal(await score(text+' https://externo.example/'),0);
  assert.ok(await score('Enter promo code DEAL. Send your password to finish the order. https://externo.example/')>=4);
  assert.ok(await score('Digite o código recebido no celular em https://externo.example/')>=4);
});
test('participação societária e quantidades em notícias não viram ordens financeiras',async()=>{
  assert.equal(await score('Our investment newsletter discusses interest rates of 3%. The company will sell its stake in the mobile phone business. https://news.example/'),0);
  assert.equal(await score('Transfer millions of files with this USB device. Find a job among one million postings. https://news.example/'),0);
  assert.ok(await score('Stake your tokens in our investment with 18% APY. https://externo.example/')>=4);
});
test('proposta monetária continua sendo examinada após uma notícia comum',async()=>{
  assert.ok(await score('The magazine reviews fast file transfer. Help claim the inheritance of 4 million dollars; you are the beneficiary.')>=4);
  assert.ok(await score('The newspaper reported quarterly profits. '+ 'Contexto editorial. '.repeat(50)+'Join our investment with 14% returns. https://externo.example/')>=4);
});
test('liberação de fundos exige resposta; orientação negativa não equivale a pedido',async()=>{
  assert.ok(await score('Seu fundo abandonado pode ser liberado por transferência bancária. Retorne para receber as instruções.')>=4);
  assert.equal(await score('O fundo abandonado consta no relatório de transferência bancária. Não retorne a mensagens sobre sua liberação.'),0);
});
test('doação aleatória de ganhador difere de notícia ou agradecimento',async()=>{
  assert.ok(await score('A lottery winner donated money to random emails. Reply with your donation number.')>=4);
  assert.equal(await score('A lottery winner donated to charity. Thank you for supporting the annual donation drive.'),0);
});
test('guarda de dinheiro com participação difere de custódia sem recompensa',async()=>{
  assert.ok(await score('Please help me safeguard this money. I offer you 22% of the amount. Get back to me.')>=4);
  assert.equal(await score('The guide explains how banks safeguard money. The article compares the fees charged for custody.'),0);
});
test('pedido para personificar herdeiro difere de informação sobre sucessão',async()=>{
  assert.ok(await score('The bank holds a deceased depositor balance. I would like you to stand in as the next of kin.')>=4);
  assert.equal(await score('The bank asked the next of kin for a court order. This article explains the inheritance process.'),0);
});
test('indenização com coleta de dados difere de comunicação processual',async()=>{
  assert.ok(await score('Scam victims receive compensation of USD 900000. Forward your home address to the agent.')>=4);
  assert.equal(await score('The court announced compensation of USD 900000 for scam victims. Check the published case status at https://court.example/'),0);
});
test('saldo cripto com senha externa difere de recibo e de conta demonstrativa',async()=>{
  assert.ok(await score('We deposited 18 BTC in your portfolio. Customer ID: 923. Password: example-only. https://externo.example/signin')>=4);
  assert.equal(await score('Your bitcoin deposit was credited to your portfolio. Check the app you already use.'),0);
  assert.equal(await score('Demo account for the bitcoin course. User: student. Password: example-only. https://training.example/'),0);
});
test('KYC coercitivo exige sinais adicionais; pedido de documento e selfie continua visível',async()=>{
  assert.equal(await score('KYC verification is required to continue. Your account will be restricted. Verify at https://externo.example/'),0);
  assert.equal(await score('KYC verification is required to continue. Your account will be restricted. Verify at https://empresa.example/'),0);
  assert.equal(await score('Our KYC onboarding guide explains verification for a new account at https://partner.example/'),0);
  assert.ok(await score('Never verify anything received from strangers. KYC verification is required to continue. Your account will be restricted. Provide your photo ID and selfie at https://externo.example/')>=4);
});
