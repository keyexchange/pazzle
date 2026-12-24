# Installation guide (`v2.2.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

## Requirements

- **Node.js** `>= 24.7.0` (tested on `v26.8.2`). Pazzle uses the built-in `node:sqlite` and `crypto.argon2Sync`, and Node runs the TypeScript server and tools directly.
- **npm** `>= 10`.
- **Podman**, only if you change `crates/pazzle-core`. A built `public/wasm/pazzle_core.wasm` is committed. On machines that allow native builds, Rust `>= 1.85` with the `wasm32-unknown-unknown` target also works.

## Local setup

```sh
npm ci            # install dependencies from the lockfile
npm run build     # type-check and build the web app into dist/
npm run server    # start the verifier and web server on 127.0.0.1:8787
```

Open `http://127.0.0.1:8787/` for the app and `http://127.0.0.1:8787/docs/` for the interactive guide.

## Rebuilding the Rust/WASM core

On systems that block freshly compiled native binaries (such as macOS with Santa lockdown), build and test the core inside Podman. `public/wasm/pazzle_core.wasm` is rebuilt with `make build-wasm`:

```sh
make rust-image   # build the Rust + wasm32 container image once
make test-rust    # run the Rust tests in the Linux VM
make build-wasm   # compile the release WASM to public/wasm/pazzle_core.wasm
```

Then refresh the documented numbers:

```sh
make math-tables-write
```

Check the binary you are serving with `curl -s http://127.0.0.1:8787/api/health`: `wasmCoreVersion` should be `2.2.0` and `protocols` should be `[1, 2]`.

## Upgrading from 1.0.0 or 1.1.0

No manual step is needed. On start, the server adds the `protocol` column to the `accounts` table if it is missing (default `1`), so existing accounts keep signing in with their shape-world sequences. The migration is idempotent and safe to run more than once. Back up `PAZZLE_DATA_DIR` first anyway.

## Upgrading a Cloudflare deployment

`scripts/deploy_cloudflare.sh` does not change the database. Apply any new file in `deploy/cloudflare/migrations/` to your D1 database before deploying. `0002_trusted_devices.sql` is required: without it, enrolling and signing in fail with a server error. `0003_expiry_indexes.sql` is recommended: it keeps the cleanup of expired rows fast. The Node.js server creates its tables by itself.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8787` | Local TCP port on `127.0.0.1` |
| `PAZZLE_DATA_DIR` | `.pazzle-data` | Directory for `pazzle.sqlite` and mode-`0600` key files |
| `PAZZLE_PEPPER_KEY` | auto-generated `0600` file | 64-char hex (256-bit) HMAC-SHA256 pepper key; use a KMS in production |
| `PAZZLE_ENC_KEY` | auto-generated `0600` file | 64-char hex (256-bit) AES-256-GCM metadata key |
| `PAZZLE_BASE_PATH` | empty (serve at `/`) | One lowercase path segment (letters, digits, `-`, `_`; leading and trailing slashes are ignored) to serve the app, API and docs under, for example `pazzle`. See below |
| `PAZZLE_PROXY_HOPS` | `0` | Number of reverse proxies in front of the server (`0` to `9`), used to rate limit each visitor. See below |
| `PAZZLE_SECURE_COOKIES` | `0` | Set to `1` behind TLS for `Secure` cookies: `__Host-` prefix with `Path=/` at the root, or `__Secure-` prefix with `Path=/<base>/` under a base path |

## Running behind a reverse proxy

A proxy hides the visitor's address, so without this setting everyone shares one limit of 120 API requests per minute. Set `PAZZLE_PROXY_HOPS` to the number of proxies between the visitor and the server, usually `1`:

```sh
PAZZLE_PROXY_HOPS=1 npm run server
```

- Every proxy must append the address it saw to `X-Forwarded-For` (in nginx, `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`).
- Do not set a number higher than the real one. Visitors could then forge their address and avoid the limit.
- If the header is missing or is not an IP address, the limit falls back to the address of the connection.

## Serving under a base path

Set `PAZZLE_BASE_PATH` to mount everything under one path segment, for example behind a reverse proxy that forwards `/pazzle/`:

```sh
PAZZLE_BASE_PATH=pazzle npm run server
```

- The app is at `http://127.0.0.1:8787/pazzle/`, the API at `/pazzle/api/...` and the guide at `/pazzle/docs/`.
- The bare prefix (`/pazzle`) redirects with `308` to `/pazzle/`, and `/pazzle/docs` redirects with `308` to `/pazzle/docs/`, so relative links resolve. Without a base path, `/docs` redirects to `/docs/` the same way.
- Nothing outside the prefix is served; other paths return `404`.
- The value must be a single lowercase segment of letters, digits, `-` or `_` (up to 63 characters, starting with a letter or digit). The server refuses to start with anything else.
- Cookies are scoped to the prefix (`Path=/pazzle/`). With `PAZZLE_SECURE_COOKIES=1` they use the `__Secure-` prefix, because `__Host-` cookies must use `Path=/`. At the root they use `__Host-` with `Path=/`.

## Embedding sign-in in another page

`npm run build` writes `dist/embed/pazzle.js`: the palace and replay alone, for a page on the same origin. Serve Pazzle under a base path as above, then mount it in an element that has a height:

```js
import { mountPazzle } from "/pazzle/embed/pazzle.js";

const remove = await mountPazzle(document.querySelector("#sign-in"), {
  baseUrl: "/pazzle",
  tenantId: "default-org",
  username: "guest-one",
  palaceId: 0,
  mode: "signin", // or "enroll" to make a new journey
  onSignedIn: ({ accountId, durationMs }) => {},
});
```

- `mountPazzle` rejects if the palace id is unknown or Pazzle cannot be reached. Call `remove()` to take the palace away and free its WebGL context.
- Mount one palace per element at a time.
- Rhythm is off, and new accounts use the `enterprise` lockout profile.
- `onSignedIn` runs in the browser, so treat it as a hint only. The proof of sign-in is the `HttpOnly` session cookie, which is scoped to the base path; check it with `GET /pazzle/api/session`.
- If the page has a Content Security Policy, it needs `script-src 'self' 'wasm-unsafe-eval'`, `connect-src 'self'` and `img-src data:`.
