import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { analyze } from './analyzer.js';

test('HTML malformado de 1 MiB termina dentro do orçamento de 4 segundos', async () => {
  const outcome = await new Promise((resolve, reject) => {
    const worker = new Worker(`
      const { parentPort, workerData } = require('node:worker_threads');
      (async () => {
        const { analyze } = await import(workerData.module);
        const message = 'From: teste@empresa.example\\nContent-Type: text/html\\n\\n' + '<script>'.repeat(131072);
        const result = await analyze(message);
        parentPort.postMessage({ score: result.score });
      })().catch(error => parentPort.postMessage({ error: error.message }));
    `, { eval: true, workerData: { module: new URL('./analyzer.js', import.meta.url).href } });
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error('HTML malformado excedeu 4 segundos.'));
    }, 4000);
    worker.once('message', value => { clearTimeout(timer); worker.terminate(); resolve(value); });
    worker.once('error', error => { clearTimeout(timer); worker.terminate(); reject(error); });
  });
  assert.deepEqual(outcome, { score: 0 });
});

test('HTML com profundidade excessiva é rejeitado em vez de receber risco baixo', async () => {
  const message = 'From: teste@empresa.example\nContent-Type: text/html\n\n' + '<div>'.repeat(514) + 'urgente senha';
  await assert.rejects(analyze(message), /complexo demais/);
});
