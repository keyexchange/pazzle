export declare function createWorkerHandler(
  wasmExports: WebAssembly.Exports,
  options?: { now?: () => number },
): (request: Request, env: Record<string, unknown>, ctx?: { waitUntil?: (p: Promise<unknown>) => void }) => Promise<Response>;
