import { analyze } from "./analyzer.js";

// O trabalho pesado fica separado da interface.
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({
      result: await analyze(data.input, { mode: data.mode }),
    });
  } catch (error) {
    self.postMessage({
      error: error.message || "Não foi possível ler esta mensagem.",
    });
  }
};
