# Rendering a name pack

Players can download a voice pack in the game. These offline tools are for
maintainers who already have the trusted casting studio, synthetic voice
references, local dialogue extraction and the matching production plan.
Those inputs stay outside the public repository. The planner and renderer
execute code from the selected studio, so use only a trusted local path.

The recording workstation needs Node.js, FFmpeg and the studio Python
environment with CUDA, PyTorch, Qwen3-TTS, NumPy, SoundFile and the cached
Qwen3-TTS 12Hz 1.7B Base model. Set `$studio` to the studio project root and
`$python` to its Python executable, then run from the mod root.

```powershell
& $python -B scripts/name-voices/test_render.py
& $python -Bu scripts/name-voices/render.py --studio $studio --check --all
& $python -Bu scripts/name-voices/render.py --studio $studio --all
& $python -Bu scripts/name-voices/render.py --studio $studio --verify --all
node scripts/name-voices/bundle.mjs
```

Supply exact catalog names and quote multiword names. For a range, use
`--all --start 1 --count 10` in place of the names. The first rank is 1.
Omitting the range after `--all` selects the full catalog, which can take
several days of GPU time. Each name needs about 17 MB for the rendered
recordings, plus another 17 MB if retaining a bundled archive.

The planner checks each dialogue key against the installed voice indexes.
It restores the player's name before generating the whole spoken turn.
The current cast has 59 speaking roles and 336 statements. Eleven
statements alternate between a character and the narrator, giving 348
separately rendered actor turns. The existing narrator recordings stay
in the base game. Each MP3 uses the face ID, statement ID and zero-based
actor turn number as its filename.

All working files stay under the ignored `build/name-voices/` directory.
Only one renderer can own the studio workspace at a time. Create an empty
file named `.studio/pause-after-batch` there to pause between batches. This
also blocks new publication requests. Remove that marker and rerun the same
commands to resume. Completed packs have a per-file digest record in
`.ready/`. The renderer checks those digests before skipping a pack.

If the studio produces an invalid MP3 or fails to mix a turn, the renderer
moves the affected intermediate files to `.studio/rejected/` and retries
with a new seed. After three unsuccessful attempts, `--all` reports the
failed pack and continues with the next name. At the end it lists the
names needing review and exits with an error. A storage or GPU failure
can stop the worker immediately.

`--check` verifies inputs without generating audio. `--verify` decodes
existing MP3s, checks channel count, rate, framing and signal level, and
records digests for complete packs. These checks cannot establish the
pronunciation of a person's name. Listen to representative lines before
approving a new pronunciation. Keep transcripts, intermediate takes,
studio plans, voice references and verification logs private.

## Publishing the full collection

The assembly command verifies all 750 names, their individual digests and
the exact 348 recorded actor turns for each name. It writes the complete
catalog last, under `build/name-voices/.bundles/`. A partial collection cannot
be exported. The 261,000 recordings and their archives take about 25 GB
combined. Allow extra space for temporary files.
`U7_VOICE_OUTPUT` can point to an absolute local staging directory.

Run the offline checks before using any GitHub credentials.

```powershell
node --test scripts/name-voices/complete-test.mjs scripts/name-voices/publish-test.mjs
node scripts/name-voices/publish.mjs --check
```

For authorized maintainers, use a process-scoped `GH_TOKEN` for this
repository. Never store the token in files. The publisher runs the full
local check before making any network request.

- `--stage` uploads each pack as a separate asset in one unpublished draft.
  It checks the existing server digests when resuming an interrupted upload.
- `--release` checks every filename, size and SHA-256 digest before publishing
  the draft. A missing or damaged asset blocks publication.
- `--verify` checks that the full library is public and matches the local
  archives.

Only ship the complete `.bundles/catalog.json` as
`dist/first-person/name-packs/catalog.json` with the tested game update.
Set `CatalogHash` in `launcher/SpokenNameDownloads.cs` to the lowercase
SHA-256 of the exact UTF-8 catalog with LF line endings before rebuilding
the player. The host checks this digest before offering any downloads.
Keep the MP3s and archives outside Git and never publish a separate catalog
branch. The game fetches one content-addressed archive on request.
