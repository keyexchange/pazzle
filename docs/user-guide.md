# Pazzle User Guide (`v1.0.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

## Enrolling Your First 3D Sequence

1. Open Pazzle (`http://127.0.0.1:8787/`) and select the **Enroll** tab.
2. Enter your **Organization ID** (2–32 lowercase letters, digits, or hyphens), **Username** (3–32 characters), and optional **Display name**.
3. Pick a **Lockout & strength policy**:
   - **Enterprise Standard:** 3 grace attempts, `2s` doubling backoff up to `24h`, `24h` quiet auto-reset, `60-bit` minimum effective entropy.
   - **High Assurance:** 2 grace attempts, `5s` tripling backoff up to `24h`, `48h` quiet auto-reset, `78-bit` minimum effective entropy.
   - **Interactive Demo Window:** 2 grace attempts, `2s` doubling up to `32s`, `20s` quiet auto-reset, `50-bit` minimum effective entropy (ideal for trying lockout and auto-reset live).
4. Choose one of the **6 secret 3D worlds**. Remember which world you picked—sign-in never hints at your enrolled world.
5. Perform **6 to 16 moves within 10 seconds**:
   - **Click** (or press `Enter`/`Space`) any of the 24 landmarks to record a move.
   - **Mix gestures:** single click (`Tap`), double click (`Double-Tap`), press and hold >= 320 ms (`Hold`), right click (`Orbit-CW`), Alt+click (`Orbit-CCW`), Shift+click (`Chord`), or pick a gesture chip (`1`–`6`).
   - **Shift camera vantage:** drag the 3D scene to orbit or press `Q`/`E` (compass quadrants) and `W` (Low/High elevation). Watch the **Vantage** badge update cleanly.
   - **Switch harmonics:** click `Pure`, `Echo`, `Prism`, or `Nova` (keys `Z`/`X`/`C`/`V`) between moves.
   - **Optional cadence rhythm:** check **Require inter-move cadence rhythm** if you want pause timing (`Brisk`, `Steady`, `Measured`) factored into your secret.
6. Confirm the **Live Security Telemetry** meter meets your policy floor, then select **Save & Enroll Sequence**.

## Signing In & Exponential Backoff Lockout

1. Switch to **Sign In**, enter your Organization ID and Username, select your secret 3D world, and replay your sequence within 10 seconds.
2. Select **Verify & Sign In**. Pazzle fetches a fresh single-use challenge nonce and verifies your Argon2id credential on the server.
3. If an attempt fails beyond your policy's grace tries, the server activates exponential backoff and displays a live countdown timer. Once the quiet window passes without failed attempts (or after a valid sign-in), your failure counter automatically resets to zero.

## Keyboard & Accessibility Controls

- `Tab` / `Shift+Tab`: Move focus across tabs, scene pills, canvas, gesture chips, and form controls.
- `ArrowLeft` / `ArrowRight` (on the 3D canvas): Cycle focus across all 24 landmarks with visual highlight and landmark readout.
- `Enter` / `Space`: Record a move on the focused 3D landmark.
- `Q` / `E` / `W`: Orbit camera left/right and toggle Low/High pitch sectors without needing a mouse.
- **Light / Dark Mode:** Toggle at the top right; defaults automatically to your OS preference.
- **Reduced Motion:** Pazzle automatically pauses continuous 3D orbital animations and CSS transitions when `prefers-reduced-motion: reduce` is active.
