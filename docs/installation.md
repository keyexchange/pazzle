# Local installation · v1.1.0

**PROTOTYPE only · Author: Prof Ash**

Use Node.js 24.7 or later with `node:sqlite` and `crypto.argon2Sync`, npm, and a browser with WebAssembly. Earlier 24.x versions lack the server’s [Argon2 API](https://nodejs.org/api/crypto.html#cryptoargon2syncalgorithm-parameters). WebGL2 is for the 3D figures. The app offers named portraits if the renderer cannot start.

## Start the app

Run from the project root with the bundled `public/wasm/pazzle_core.wasm`:

```sh
npm ci
npm run build
npm run server
```

Open [Pazzle](http://127.0.0.1:8787/) and choose **Practice**. The [interactive guide](http://127.0.0.1:8787/docs/) uses the same server. Stop it with Ctrl+C. If the port is busy, use `PORT=8788 npm run server` and change the port in both links.

The server binds to `127.0.0.1`. It reads the app from `dist/` and the guide from `docs/site/`. Rebuild after client or WebAssembly changes. Vite preview alone does not start the verifier.

## Rebuild WebAssembly when needed

With Podman running, use the repository image to test Rust and refresh the browser and server module:

```sh
make rust-image
make test-rust
make build-wasm
npm run build
```

Restart the server after replacing the module.

## Test data

`PAZZLE_DATA_DIR` selects a directory for SQLite and local key files. It defaults to `.pazzle-data` under the project root. Keep it outside the web roots and out of source control. Use a separate directory for each test installation. **Do not run `make clean` to fix a stale build:** it also removes the default account data and keys.

The verifier accepts `PAZZLE_PEPPER_KEY` and `PAZZLE_ENC_KEY` as alternatives to local key files. Do not post their values in logs or issues. `PAZZLE_SECURE_COOKIES=1` requests secure cookies; it does not enable TLS. This setup is for local tests, not a public deployment.
