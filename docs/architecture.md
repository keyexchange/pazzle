# Pazzle architecture · v1.1.0

**PROTOTYPE only · Author: Prof Ash**

The browser separates learning a story from submitting a key. The same room layout serves every world. Practice ends at a local comparison. Only a submitted account form sends the replay to the verifier in these flows.

```mermaid
flowchart LR
    Study["Untimed study"] --> Recall["Timed recall"]
    Recall --> Compare["Compare in browser"]
    Compare --> Practice["Practice result"]
    Compare --> Save["Create key form after match"]
    SignIn["Timed sign-in"] --> Form["Sign-in form"]
    Form --> Server["Node verifier"]
    Save --> Server
    Server --> Store["Local SQLite"]
```

## Component boundaries

| Component | Responsibility | Status |
|---|---|---|
| Catalog and stage | Six world IDs share four rooms with six figures each. Three.js draws figures; named buttons accept moves even if 3D initialization fails. | PROTOTYPE |
| Recorder | Collects 6–16 moves for submission. Study is untimed. Recall and sign-in limit the first-to-last move interval to ten seconds. | PROTOTYPE |
| Rehearsal | Checks world, rhythm setting, length and ordered move fields. A mismatch resets recall without a server attempt. | PROTOTYPE |
| Rust/WebAssembly | Supplies cadence grouping, sequence validation and canonical encoding to the browser and server. | PROTOTYPE |
| Node and SQLite | Handle account creation, challenges, verification, retry state, sessions and audit records. | PROTOTYPE |
| Documentation | Static HTML, CSS and JavaScript served under `/docs/` independently of the app bundle. | PROTOTYPE |

## Stable spatial cues

A node number from 0 through 23 selects a room by integer division by six and a slot by remainder. Slots run left to right across the back row, then the front row. Switching rooms changes only which figures are available. Switching worlds clears the route. The [name lookup](user-guide.md#find-an-original-landmark) links each old label to a figure without rewriting saved records.

## What a match means

The browser compares node, gesture, harmonic and view for each move. With rhythm enabled it also compares cadence groups after the first move. Neither screen position nor exact duration participates in this comparison. The recorder checks timing separately; client-supplied duration is not independent proof of human performance.

Create key submits the timed replay after a match and a policy check. Sign in skips study, requests a challenge after form submission and sends the replay for verification unless sign-in is paused. The startup policy and session requests do not include a practice route. See the [API reference](api-reference.md) and [threat model](threat-model.md) for the server boundary.
