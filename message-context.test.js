import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze} from './analyzer.js';
import {PDFDocument,StandardFonts} from 'pdf-lib';
const email=(body,{html=false,subject='',reply=''}={})=>`From: equipe@empresa.example\nSubject: ${subject}\n${reply?`Reply-To: ${reply}\n`:''}Content-Type: text/${html?'html':'plain'}; charset=utf-8\n\n${body}`;
const run=(body,options)=>analyze(email(body,options),{mode:'eml'});

test('alerta em imagem com mailto externo continua detectável com texto de preenchimento',async()=>{
  for(const verb of ['log','Iog']){
    const r=await run('<p>'+('Texto sobre viagens e culinária. '.repeat(100))+'</p><a href="mailto:suporte@outside.example?subject=Report"><img src="https://images.example/photo.jpg"></a>',{html:true,subject:`Someone tried to ${verb} in To Your Account`});
    assert.ok(r.evidence.some(e=>e.id==='security-mailto'));
  }
});
test('mailto considera cópia externa e não confunde imagem promocional nem suporte interno',async()=>{
  const anchor=href=>`<a href="${href}"><img src="cid:imagem"></a>`;
  assert.ok((await run(anchor('mailto:help@empresa.example?cc=help%40outside.example'),{html:true,subject:'Unusual sign-in'})).score>=4);
  assert.ok((await run(anchor('mailto:help@empresa.example'),{html:true,subject:'Unusual sign-in'})).score<3);
  assert.ok((await run(anchor('mailto:help@outside.example'),{html:true,subject:'Nossa nova coleção'})).score<3);
});
test('pesquisa francesa combina prêmio, escassez e ação sem condenar toda pesquisa',async()=>{
  const body='Votre récompense vous attend. Répondez au sondage. Dépêchez-vous! <a href="https://survey.example/">Répondez au sondage</a>';
  assert.equal((await run(body,{html:true})).score,2);
  assert.equal((await run(body.replace('Dépêchez-vous!','Participez quand vous voulez.'),{html:true})).score,0);
  assert.equal((await run(body.replace('Votre récompense vous attend.','Donnez votre avis.'),{html:true})).score,0);
});
test('coleta de documento e renda por email dentro de PDF requer revisão',async()=>{
  const doc=await PDFDocument.create(),page=doc.addPage(),font=await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Loan application. Send an email with your ID number, full name and monthly income.',{x:30,y:700,size:10,font});
  const raw=`From: loans@empresa.example\nMIME-Version: 1.0\nContent-Type: multipart/mixed; boundary="parts"\n\n--parts\nContent-Type: text/plain\n\nSee attached application form.\n--parts\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="application.pdf"\nContent-Transfer-Encoding: base64\n\n${Buffer.from(await doc.save()).toString('base64')}\n--parts--`;
  const r=await analyze(raw,{mode:'eml'});
  assert.ok(r.evidence.some(e=>e.id==='loan-identity-email'));
  assert.equal((await run('Loan application: enter your ID number and monthly income in the banking app.')).score,0);
  assert.equal((await run('Loan fraud warning: never send an email with your ID number and monthly income.')).score,0);
});
test('cotação exige produto fora da área, pedido de busca e domínio de resposta divergente',async()=>{
  const body='Request for quotation. The product is outside your scope of work. We would like you to source the product.';
  assert.equal((await run(body,{reply:'buyer@other.example'})).score,4);
  assert.equal((await run(body,{reply:'buyer@empresa.example'})).score,0);
  assert.equal((await run(body.replace('outside your scope of work','in your catalog'),{reply:'buyer@other.example'})).score,2);
});
test('movimentação de patrimônio exige convite pessoal e resposta, não só relatório financeiro',async()=>{
  const body='A confidential client asks you to help her receive and reinvest her asset funds, 14.2 M USD overseas. Please reply if interested.';
  assert.ok((await run(body)).evidence.some(e=>e.id==='third-party-funds'));
  assert.equal((await run('A confidential client has 14.2 M USD in asset funds. The report describes how the custodian will manage them.')).score,0);
  assert.equal((await run(body.replace('help her','never help her'))).score,0);
});
test('newsletter com you won’t e milhões de usuários não vira prêmio',async()=>{
  const body="Our software is trusted by millions. You can respond to this newsletter. "+'Release notes. '.repeat(80)+"You won't be disappointed by these icons.";
  assert.equal((await run(body)).score,0);
  assert.equal((await run(body.replace("won't","won’t"))).score,0);
  assert.ok((await run('You have won $4 million. Please reply to claim your prize.')).score>=4);
});
