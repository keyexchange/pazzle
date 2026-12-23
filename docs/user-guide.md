# Pazzle user guide (`v2.2.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

Pazzle is a local prototype. Use test identities only. Nothing here has been through a user study or a production security review.

## The idea in one minute

You remember a short journey through a familiar place. At each step you leave a thing at a spot along the way and make it do something, for example, in the Family Home, a teacup that spins on the hall bench, then a tabby cat that floats over the stairwell beam. Competitive memorizers use the same trick, called the method of loci or memory palace: places and routes are easy to remember, and a vivid image left at a known spot comes back when you walk the route in your mind. The [research notes](research/memory-palace.md) explain the evidence and its limits.

## Palaces, stations and things

There are ten palaces: Family Home, Kitchen, Classroom, Office, Market Street, Park Garden, Train Station, Harbor Beach, Museum Hall and Forest Campsite. Which palace you pick is part of your secret; sign-in never tells anyone which one you used.

Each palace has:

- **24 stations** along one numbered walk that goes clockwise, grouped in 4 zones of 6. Stations sit at different heights (floor, table, shelf, overhead) so each one is easy to tell apart.
- **24 things**: characters and objects that belong in that place, with clearly different shapes and colours.

Each move combines:

| Choice | Options |
|---|---|
| Station | one of 24 |
| Thing | one of 24 |
| Action | Stand, Spin, Hop, Topple, Grow, Float |
| View | where the camera is when you place it: 4 compass directions, low or high |
| Tint | Gold, Rose, Sea, Leaf |
| Rhythm (optional) | the pause before the move: brisk, steady or measured |

A journey has 6 to 16 moves. Each palace move needs two pointing steps (a thing and a station), so by a Fitts's-law estimate (not a measurement) a practiced 6-move journey takes roughly 5 to 10 seconds and longer journeys may not fit in the 10-second sign-in window without practice. Start short and add moves once the blind practice feels easy. You can visit stations in any order and come back to one. The station numbers help you plan, but a journey that simply walks 1, 2, 3, 4... is the first thing an attacker would try, so Pazzle gives it less credit.

## Enroll a new account

1. Open Pazzle at `http://127.0.0.1:8787/` and choose **Enroll**.
2. Enter your organization ID (2 to 32 lowercase letters, digits or hyphens), a username (3 to 32 characters) and an optional display name.
3. Pick a lockout policy:
   - **Enterprise Standard:** 3 grace attempts, `2 s` doubling backoff up to `24 h`, `24 h` quiet auto-reset, `60-bit` minimum effective entropy.
   - **High Assurance:** 2 grace attempts, `5 s` tripling backoff up to `24 h`, `48 h` quiet auto-reset, `78-bit` minimum.
   - **Interactive Demo Window:** 2 grace attempts, `2 s` doubling up to `32 s`, `20 s` quiet auto-reset, `50-bit` minimum. Good for watching lockout and auto-reset happen live.
4. Choose a palace.
5. **Study your journey** without a timer. Place things at stations, pick actions, views and tints, and watch the live entropy panel beside the scene. Use **Walk the route** to replay the journey in order.
6. **Practice blind.** The placed things are hidden and you repeat the journey from memory within 10 seconds. Practice is checked on your own device and does not use a sign-in attempt. Repeat until it feels easy.
7. **Enroll this journey.** The server rejects journeys below your policy minimum and tells you what to vary.

Tips that follow the research:

- Make each image vivid and make the thing interact with the station: a candle toppling off the fireplace mantel is easier to recall than a candle standing near it.
- Walk the route in your head a few times over the next day. Spaced, active recall is what makes it last.
- Do not reuse a journey you use somewhere else, and do not use one you have shown anyone.
- Jump between zones and vary actions, views and tints. A journey that walks the numbered stations with one action, one view and one tint scores about 66 effective bits: enough for Enterprise Standard, not for High Assurance.

## Sign in

1. Choose **Sign in**, enter your organization ID and username, pick your palace and perform your journey within 10 seconds. The ten seconds run from your first move to your last.
2. Pazzle fetches a fresh single-use challenge and the server checks your journey against the stored Argon2id verifier.
3. After the grace attempts, each failure adds a growing delay and the app shows a countdown. After a quiet period with no failures, or after a successful sign-in, the failure counter resets to zero.

### Older keys from the shape worlds

Accounts enrolled with 1.0.0 still work. Choose **Sign in with a v1 key**, pick your shape world and replay your moves within 10 seconds. Shape-world moves combine a landmark, a gesture (`Tap`, `Double-Tap`, `Hold`, `Orbit-CW`, `Orbit-CCW`, `Chord`), a camera sector and a harmonic (`Pure`, `Echo`, `Prism`, `Nova`). The server can move an account from a shape-world sequence to a palace journey through `POST /api/account/rotate` (see the [API reference](api-reference.md)); the web app does not have a rotate screen yet.

## Math & Lockout Lab

The **Math & Lockout Lab** tab shows the live numbers from the WebAssembly core for both protocols: states per move, the combinatorial ceiling for each length with and without rhythm, password equivalents, and the lockout schedule with the 100-year attempt bound. The full derivation is in the [mathematical proof](mathematical-proof.md).

## Keyboard and accessibility

- `Tab` / `Shift+Tab` moves focus across tabs, scene choices, the 3D canvas and form controls.
- Actions have number keys `1` to `6` (Stand to Float) and tints have `Z`, `X`, `C`, `V` (Gold, Rose, Sea, Leaf).
- In shape worlds, `ArrowLeft` / `ArrowRight` on the canvas cycles landmarks, `Enter` / `Space` records a move, and `Q` / `E` / `W` orbit the camera and switch low and high views.
- Light and dark themes follow your system setting and can be switched at the top right.
- With `prefers-reduced-motion: reduce`, continuous camera motion, action animations and transitions are paused.

## Generating passwords and tokens (`v2.1.0`)

1. Enroll or sign in, then open **Vault**.
2. In the **Password generator** card, keep **Require Google Authenticator** checked if you want two-factor protection, then click **Set up generator**.
3. If Google Authenticator is turned on, scan the locally drawn QR code with your authenticator app and save your 8 one-time recovery codes in a safe place.
4. Click **Open Generate to confirm**, choose your palace, place 6 to 16 moves (rhythm is off and there is no 10-second timer here), enter your 6-digit code if enabled, and click **Confirm setup**. Pazzle refuses a first journey below your policy minimum (60, 78 or 50 bits, the same as for enrolling); an unedited random journey counts at its true strength. Remember the two **key-check words** shown once active.
5. On any future visit, open **Generate**, enter your organization, username, authenticator code (if turned on), website address (or switch to **Free label** for API tokens), rotation counter, and output format, then replay your journey and click **Generate**.
6. Use **Copy** (clears clipboard after 30 seconds if unchanged), **See / Hide**, or **Save .txt** (explicit plain-text download; never automatic) on either the selected format or the **Full BLAKE3 hash (256-bit)** row. Always check the two key-check words and the target website address before pasting.

Replacing the seed, turning off the generator or deleting your account loses every password made with it. If you signed in more than 2 minutes ago, Pazzle asks you to replay your sign-in journey first, then finishes the change for you.

## Random journey (`v2.2.0`)

A journey you make up yourself tends to follow habits that make it easier to guess. The **Random journey** card picks everything for you.

1. Open **Generate**. Below the generator controls you will find the **Random journey** card.
2. Pick a **Target strength**. Each option shows how many moves it needs: 64 to 100 bits use 6 moves, 128 bits (the default) uses 8, 160 uses 10, 192 uses 12 and 256 uses 16.
3. Choose **Random place** (the default, which adds about 3.3 bits) or **Keep** your current place.
4. Click **Roll a random journey**. The card lists every move in plain words, for example "1. Station 5, Flour sack crate: Florist, Spin, Gold glow, view North high" in Market Street, with a short story under each one ("At the flour sack crate, the florist spins round and round, glowing gold. You watch from the north, high up.").
5. Click **Show me the walk** to see the things placed in the 3D scene while the camera walks the route. Walk it as often as you like.
6. To use it as a password journey, click **Use this journey to confirm setup** (when your generator is waiting for its first journey) or **Use this journey and generate** (when it is already active). This runs the normal generator, so the result is exactly what you will get later by replaying the journey by hand: same place, same moves, same camera views.

The card shows two numbers. **True strength** is the real figure for a random draw: every move adds about 16.75 bits, and a random place adds about 3.3 bits more. The **live strength meter** shows a lower number because it assumes a person chose the journey and discounts common habits; a fair random draw has no such habits, so the true strength is the one to trust.

Things to know:

- You still have to remember the journey. Learn it with the list and stories, or store the study card as carefully as a password. Anyone who sees the card can rebuild every password it produces.
- **Copy study card** clears the clipboard after 30 seconds if it has not changed. If you close the tab before then, the clipboard is left as it is, so clear it yourself. **Save .txt** writes a plain text file; delete it once you know the journey.
- **Roll a new one** and **Discard** throw the old journey away for good. There is no way to get it back.
- If your generator is already active with a different journey, a new random journey will not match its key check, and the mismatch counts as a failed attempt toward the lockout. Reset the generator in **Vault** first if you want to switch.
- If you are not signed in, or have not set up the generator in **Vault**, you can still roll, study and save a journey; the password step needs the server and a set-up generator.
- On the **Enroll** study step, **Suggest a random journey** puts a random journey into your study journey (rhythm is turned off). Practice it until you can repeat it within 10 seconds, then enroll.
