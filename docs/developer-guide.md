# Developer guide · v1.1.0

**PROTOTYPE only · Author: Prof Ash**

Start with [local installation](./installation.md). For client edits, run `npm run dev` alongside the local Node server. Vite proxies `/api` to port 8787. Use [the Node server](http://127.0.0.1:8787/docs/) to check the guide.

## Preserve existing routes

- `src/scenes/catalog.ts` keeps world IDs 0–5 and the old landmark names in their original order. `src/scenes/figurines.ts` supplies a shared ordered cast. Never sort either array by display name. See the [mapping](user-guide.md#find-an-original-landmark).
- `src/ui/palace.ts` pairs the button in each slot with its original node number. `src/scenes/engine.ts` draws the same six figures per room. Keep the accessible name, position and portrait fallback aligned with the model.
- `src/main.ts` owns study, recall, account dialogs and tab changes. `src/core/sequenceRecorder.ts` tracks accepted moves and their timestamps. `src/core/rehearsal.ts` compares a replay with the in-memory study copy. A local match never establishes a server session.
- `src/services/apiClient.ts` handles server requests. `src/wasm/loader.ts` connects the browser and server to the shared module. See the [architecture](./architecture.md) and [API reference](api-reference.md).

## WebAssembly input

`pazzle_eval_payload` reads scene ID and cadence flag (one byte each), duration (four bytes), two UTF-8 fields (organization and username, each prefixed by a two-byte length), then a one-byte move count and five bytes per move: node, verb, sector, harmonic, cadence. Multi-byte integers use big-endian order. The renderer never sends coordinates, room names or figure names as move fields.

## Verify a change

```sh
npm run typecheck
npm test
npm run test:coverage
npm run build
```

Check the coverage output for this build. Vitest measures TypeScript under `src/` and `server/` except `src/types.ts`, `server/types.ts` and `server/index.ts`. It does not measure the Rust core, guide JavaScript or visual quality. Use `make test-rust` after building the Podman image.

Compare all 24 figures in each world with the old catalog. Exercise keyboard and pointer selection, the portrait fallback, both themes and reduced motion. Check short routes, the 16-move limit, undo, timeout and rhythm boundaries. Confirm that Practice submits no route, mismatched recall cannot save and account changes need a session. Use disposable identities and keep route details out of logs and screenshots.
