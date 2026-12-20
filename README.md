# Pazzle v1.1.0

**PROTOTYPE only · Author: Prof Ash · [MIT license](LICENSE)**

Pazzle is a local experiment in remembering a sequence of actions. Pick a world, invent a story with 6–16 moves, then retrace it from memory. Try **Practice** first: you can study without a timer, then check your recall without creating an account.

Each world has the same four rooms: Courtyard, Library, Workshop and Tower. Each room holds six figures in fixed places. Imagine Pip the Fox carrying the Star Lantern into the Library. As you replay the scene, remember the figure, gesture, harmonic and view for each move. Changing rooms alone never adds a move.

![Portraits from the 24 models, one row for each room](docs/figures.webp)

The four rows show Courtyard, Library, Workshop and Tower. Each row reads back left to back right, then front left to front right. See the [room design](docs/adr/ADR-0004-memory-palace.md) and [limits of the scoring model](docs/mathematical-proof.md).

## Run locally

Use Node.js 24.7 or later with `crypto.argon2Sync` and npm. From the repository root:

```sh
npm ci
npm run build
npm run server
```

Open [Pazzle](http://127.0.0.1:8787/) or the [interactive guide](http://127.0.0.1:8787/docs/). See [installation](docs/installation.md) to rebuild WebAssembly or change the local data directory.

## Try a route

1. Open **Practice**, choose a world, then select a gesture and harmonic. Choose a figure once per move. Repeats are allowed.
2. Select **Review route** to check your story, then **Test my memory**. The ten-second window runs from the first move to the last, not while reading the instructions.
3. Select **Check my route**. For a disposable local account, use **Create key** instead, repeat the route and follow the save prompt. **Sign in** uses timed recall without a study round.

The [method of loci](https://doi.org/10.1177/1747021821993457) inspired the layout. No study here establishes faster recall, better retention or stronger authentication for Pazzle users. A visible route can be observed, and the server receives submitted moves. Use test identities and original practice routes only.

## Guides

- [How to play and find former landmarks](docs/user-guide.md) · [Offline guide source](docs/site/index.html)
- [Developer guide](docs/developer-guide.md) · [Architecture](docs/architecture.md) · [API reference](docs/api-reference.md)
- [Security policy](SECURITY.md) · [Threat model](docs/threat-model.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)
