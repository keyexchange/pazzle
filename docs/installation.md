# Installation Guide (`v1.0.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

## Requirements

- **Node.js:** `>= 24.0.0` (verified on `v26.8.2` with built-in `node:sqlite` and `crypto.argon2Sync`)
- **npm:** `>= 10.0.0`
- **Podman** (recommended on locked-down macOS hosts) or **Rust `>= 1.85`** with the `wasm32-unknown-unknown` target (only required if modifying `crates/pazzle-core`; a verified release binary is already committed at `public/wasm/pazzle_core.wasm`)

## Local Setup

```bash
# Install Node dependencies
npm install

# Build the production TypeScript SPA bundle into dist/
npm run build

# Start the local verifier and web server on 127.0.0.1:8787
npm run server
```

## Rebuilding the Rust/WASM Core

On systems that restrict executing freshly compiled native binaries (such as macOS Santa Lockdown), build and test `crates/pazzle-core` inside Podman:

```bash
# Build the local Rust + wasm32-unknown-unknown container image once
make rust-image

# Run all Rust unit tests inside the Linux VM
make test-rust

# Compile optimized release WebAssembly binary to public/wasm/pazzle_core.wasm
make build-wasm
```

## Production Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8787` | Local TCP port on `127.0.0.1` |
| `PAZZLE_DATA_DIR` | `.pazzle-data` | Directory storing `pazzle.sqlite` and mode-`0600` keyfiles |
| `PAZZLE_PEPPER_KEY` | Auto-generated `0600` file | 64-char hex (256-bit) HMAC-SHA256 pepper key (set via KMS in production) |
| `PAZZLE_ENC_KEY` | Auto-generated `0600` file | 64-char hex (256-bit) AES-256-GCM metadata encryption key |
| `PAZZLE_SECURE_COOKIES` | `0` | Set to `1` behind TLS to enforce `__Host-` cookie prefixes and `Secure` attribute |
