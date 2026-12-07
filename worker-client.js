export function analyzeInWorker(
  input,
  { mode = "auto", signal, timeoutMs = 8000 } = {},
) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Análise cancelada."));
      return;
    }
    const worker = new Worker(
      new URL("./analysis-worker.js", import.meta.url),
      { type: "module" },
    );
    let settled = false;
    let timer;
    function finish(error, result) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      worker.terminate();
      if (error) reject(error);
      else resolve(result);
    }
    function cancel() {
      finish(new Error("Análise cancelada."));
    }
    signal?.addEventListener("abort", cancel, { once: true });
    timer = setTimeout(
      () =>
        finish(
          new Error("A análise demorou demais. Tente uma mensagem menor."),
        ),
      timeoutMs,
    );
    worker.onmessage = ({ data }) =>
      finish(data.error ? new Error(data.error) : null, data.result);
    worker.onerror = () =>
      finish(
        new Error(
          "Não foi possível iniciar a análise. Recarregue a página e tente novamente.",
        ),
      );
    worker.onmessageerror = () =>
      finish(new Error("Não foi possível receber o resultado da análise."));
    try {
      worker.postMessage({ input, mode });
    } catch (error) {
      finish(error);
    }
  });
}
