import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeInWorker } from "./worker-client.js";

// Simula um worker que não responde, para testar o controle de tempo e cancelamento.
function fakeWorker(context) {
  const previous = globalThis.Worker;
  let current;
  globalThis.Worker = class {
    constructor() {
      current = this;
      this.terminated = false;
    }
    postMessage(message) {
      this.message = message;
    }
    terminate() {
      this.terminated = true;
    }
  };
  context.after(() => {
    if (previous) globalThis.Worker = previous;
    else delete globalThis.Worker;
  });
  return () => current;
}

test("worker excedendo o tempo é encerrado e não entrega resultado atrasado", async (context) => {
  const current = fakeWorker(context);
  const pending = analyzeInWorker("Olá.", { timeoutMs: 20 });
  await assert.rejects(pending, /demorou demais/);
  assert.equal(current().terminated, true);
  current().onmessage({ data: { result: { score: 10 } } });
  await assert.rejects(pending, /demorou demais/);
});

test("cancelar interrompe a análise e encerra o worker", async (context) => {
  const current = fakeWorker(context);
  const controller = new AbortController();
  const pending = analyzeInWorker("Olá.", { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, /cancelada/);
  assert.equal(current().terminated, true);
});

test("worker preserva bytes enviados e é encerrado após entregar o resultado", async (context) => {
  const current = fakeWorker(context);
  const bytes = new Uint8Array([65, 231, 227, 111]);
  const pending = analyzeInWorker(bytes, { mode: "eml" });
  assert.deepEqual(current().message.input, bytes);
  current().onmessage({ data: { result: { score: 2 } } });
  assert.deepEqual(await pending, { score: 2 });
  assert.equal(current().terminated, true);
});
