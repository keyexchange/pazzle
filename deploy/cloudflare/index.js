/**
 * Pazzle 2.1.0 Cloudflare Pages Edge Worker entrypoint.
 * Author: Prof Ash (ash@keyexchange.org)
 */
import wasmModule from "./pazzle_core.wasm";
import { createWorkerHandler } from "./workerCore.js";

const wasmInstance = new WebAssembly.Instance(wasmModule, {});
const handler = createWorkerHandler(wasmInstance.exports);

export default {
  async fetch(request, env, ctx) {
    return handler(request, env, ctx);
  },
};
