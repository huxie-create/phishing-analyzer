import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {analyze,RULES_VERSION} from '../../analyzer.js';
const here=new URL('./',import.meta.url),app=new URL('../../',import.meta.url);
const hash=b=>createHash('sha256').update(b).digest('hex');
const bytes=await readFile(new URL('protocolo.json',here)),p=JSON.parse(bytes);
if(hash(bytes)!==(await readFile(new URL('protocolo.sha256',here),'utf8')).trim())throw Error('Protocolo alterado');
async function verify(){
 for(const[f,h]of Object.entries(p.engineHashes)){
  const data=(await readFile(new URL(f,app),'utf8')).replace(/\r\n/g,'\n');
  if(hash(data)===h)continue;
  // Única exceção auditada: metadado incorreto de pacote, sem troca do código instalado.
  if(f==='package-lock.json'){
   const correction=JSON.parse(await readFile(new URL('correcao-metadado-lockfile.json',here)));
   const original=data.replace('"node_modules/dom-serializer": {\n      "version": "3.2.0"','"node_modules/dom-serializer": {\n      "version": "3.3.0"');
   if(correction.originalSHA256===h&&hash(original)===h&&hash(data)===correction.correctedSHA256)continue;
  }
  throw Error('Código alterado: '+f);
 }
 if(RULES_VERSION!==p.rulesVersion)throw Error('Versão alterada');
}
await verify();
if(process.argv.includes('--download'))execFileSync(process.platform==='win32'?'py':'python3',[fileURLToPath(new URL('download.py',here))],{stdio:'inherit'});
const cache=process.env.PHISHING_CORPUS_DIR?resolve(process.env.PHISHING_CORPUS_DIR):fileURLToPath(new URL('.cache/',here)),rows=[];
for(const c of p.cases){
 const raw=await readFile(c.kind.endsWith('real')?resolve(cache,c.file):new URL(c.file,here));if(hash(raw)!==c.sha256)throw Error('Amostra alterada: '+c.id);
 try{const r=await analyze(raw,{mode:'eml'}),outcome=r.classification==='INCONCLUSIVO'?'inconclusivo':c.expected==='review'?(r.score>=3?'verdadeiro positivo':'falso negativo'):(r.score>=3?'falso positivo':'verdadeiro negativo');rows.push({id:c.id,kind:c.kind,score:r.score,classification:r.classification,outcome});}
 catch(e){rows.push({id:c.id,kind:c.kind,outcome:'erro',error:e.message});}
}
await verify();
const counts={},groups={},reasons=[];
for(const r of rows)counts[r.outcome]=(counts[r.outcome]||0)+1;
for(const kind of [...new Set(rows.map(r=>r.kind))]){
 const data=rows.filter(r=>r.kind===kind),total=data.length,c={};for(const r of data)c[r.outcome]=(c[r.outcome]||0)+1;
 const attack=kind.startsWith('phishing'),recall=attack?(c['verdadeiro positivo']||0)/total:null,falsePositiveRate=attack?null:(c['falso positivo']||0)/total,coverage=(total-(c.inconclusivo||0)-(c.erro||0))/total;
 groups[kind]={total,counts:c,recall,falsePositiveRate,coverage};
 if(attack&&recall<p.policy.minimumAttackRecall)reasons.push(kind+': detecção abaixo de 90%');
 if(!attack&&falsePositiveRate>p.policy.maximumLegitimateFalsePositiveRate)reasons.push(kind+': falsos alarmes acima de 5%');
 if(coverage<p.policy.minimumConclusiveCoverage)reasons.push(kind+': cobertura abaixo de 90%');
 if(c.erro)reasons.push(kind+': erro de execução');
}
if(groups['phishing real'].total<p.policy.minimumNewRealAttacks||groups['legitimo real'].total<p.policy.minimumNewRealLegitimate)reasons.push('Amostra abaixo do mínimo');
const gate={passed:reasons.length===0,reasons,certifiesProductionReliability:false};
await writeFile(new URL('reproducao.json',here),JSON.stringify({rulesVersion:RULES_VERSION,counts,groups,gate,rows},null,2));
console.log(JSON.stringify({counts,groups,gate},null,2));
if(process.argv.includes('--check')&&!gate.passed)process.exitCode=1;
