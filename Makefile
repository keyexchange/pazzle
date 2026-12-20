.PHONY: math-tables math-tables-write rust-image build-wasm test-rust check-rust build test coverage serve clean

RUST_IMAGE := localhost/pazzle-rust-wasm:2.1.0
CARGO_VOL := pazzle-cargo

rust-image:
	podman build -t $(RUST_IMAGE) -f containers/Containerfile.rust .

check-rust:
	podman run --rm -v "$(CURDIR)":/workspace:Z -v $(CARGO_VOL):/usr/local/cargo/registry -w /workspace $(RUST_IMAGE) cargo check --workspace --tests

test-rust:
	podman run --rm -v "$(CURDIR)":/workspace:Z -v $(CARGO_VOL):/usr/local/cargo/registry -w /workspace $(RUST_IMAGE) cargo test --workspace -- --nocapture

build-wasm:
	podman run --rm -v "$(CURDIR)":/workspace:Z -v $(CARGO_VOL):/usr/local/cargo/registry -w /workspace $(RUST_IMAGE) \
		sh -c "cargo build -p pazzle-core --target wasm32-unknown-unknown --release && mkdir -p public/wasm && cp target/wasm32-unknown-unknown/release/pazzle_core.wasm public/wasm/pazzle_core.wasm"

build: build-wasm
	npm run build

test:
	npm test

coverage:
	npm run test:coverage

serve:
	node server/index.ts

clean:
	rm -rf dist coverage target .pazzle-data

# Print the WASM-derived math tables, or refresh the generated blocks in docs/mathematical-proof.md.
math-tables:
	node docs/tools/generate-math-tables.ts

math-tables-write:
	node docs/tools/generate-math-tables.ts --write-doc
