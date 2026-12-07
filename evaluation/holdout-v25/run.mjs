import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {analyze,RULES_VERSION} from '../../analyzer.js';

// Reproduz a rodada congelada; rejeita código ou amostras alterados.
const here=new URL('./',import.meta.url);
const app=new URL('../../',import.meta.url);
const hash=b=>createHash('sha256').update(b).digest('hex');
const protocolBytes=await readFile(new URL('protocolo.json',here));
if(hash(protocolBytes)!==(await readFile(new URL('protocolo.sha256',here),'utf8')).trim())throw new Error('Protocolo alterado');
const protocol=JSON.parse(protocolBytes);
async function verify(){
 for(const[file,expected]of Object.entries(protocol.engineHashes))if(hash((await readFile(new URL(file,app),'utf8')).replace(/\r\n/g,'\n'))!==expected)throw new Error('Código alterado: '+file);
 if(RULES_VERSION!==protocol.rulesVersion)throw new Error('Versão alterada');
}
await verify();
const cache=process.env.PHISHING_CORPUS_DIR?resolve(process.env.PHISHING_CORPUS_DIR):new URL('.cache/',here);
const pathFor=c=>typeof cache==='string'?resolve(cache,c.file):new URL(c.file,cache);
if(process.argv.includes('--download')){
 await mkdir(cache,{recursive:true});
 for(const c of protocol.cases.filter(c=>c.kind==='real')){
  const response=await fetch(c.download,{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error('Download: '+response.status);
  const raw=Buffer.from(await response.arrayBuffer());
  if(hash(raw)!==c.sha256)throw new Error('Hash incorreto: '+c.id);
  await writeFile(pathFor(c),raw);
 }
}
const rows=[];
for(const c of protocol.cases){
 const bytes=await readFile(c.kind==='real'?pathFor(c):new URL(c.file,here));
 if(hash(bytes)!==c.sha256)throw new Error('Amostra alterada: '+c.id);
 try{
  const r=await analyze(bytes,{mode:'eml'});
  const outcome=r.classification==='INCONCLUSIVO'?'inconclusivo':c.expected==='review'?(r.score>=3?'verdadeiro positivo':'falso negativo'):(r.score>=3?'falso positivo':'verdadeiro negativo');
  rows.push({id:c.id,score:r.score,classification:r.classification,outcome});
 }catch(error){rows.push({id:c.id,outcome:'erro',error:error.message});}
}
await verify();
const counts={};for(const r of rows)counts[r.outcome]=(counts[r.outcome]||0)+1;
await writeFile(new URL('reproducao.json',here),JSON.stringify({rulesVersion:RULES_VERSION,engineCommit:protocol.engineCommit,counts,rows},null,2));
console.table(rows);console.log(counts);
