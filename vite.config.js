import { defineConfig } from "vite";

// Permite ao worker carregar o leitor de PDF somente quando ele é necessário.
export default defineConfig({ worker: { format: "es" } });
