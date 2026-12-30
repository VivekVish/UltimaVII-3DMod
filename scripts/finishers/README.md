# Cinematic finisher previews

These four staged shots use the mod's fitted fighter, weapons and creature rigs in a separate court. They run outside the game. They do not read a campaign, start Exult, change the installation check or affect the update channel.

## Review the shots

Open `build/finishers/review.html` after rendering. Play the reel, choose a creature to jump to its shot, or enable **Loop shot** and **Half speed** to check the contact. The MP4 also plays by itself.

| Start | Weapon | Enemy | Action |
| --- | --- | --- | --- |
| 0 s | Two-handed hammer | Stone golem | An overhead strike sends cracks across the chest. The original mesh breaks into falling stones. |
| 3 s | Crossbow | Gazer | The camera follows the bolt to the central eye. The bolt stays attached as the creature falls. |
| 6 s | Sword | Giant spider | A low cut meets the lunge. The legs fold in flight before the shell hits the floor. |
| 9 s | Lightning wand | Ghost | Branching arcs surround the ghost as it dissolves into sparks. |

**Cinematic kills** in the local viewer controls a simulation of 20 eligible kills spaced 12 seconds apart. The default is on. Each eligible kill has a 20% chance once at least 45 seconds have passed since the previous shot. The switch leaves manual playback available.

## Rebuild on Windows

Use Node.js 24, Chrome with WebGL 2, and FFmpeg with libx264 on PATH. Set `CHROME_PATH` if Chrome is installed elsewhere. Run in PowerShell from the mod root. Keep preview dependencies and outputs in the ignored build directory.

```powershell
npm install --prefix build/finisher-tools --no-save --no-package-lock playwright-core@1.66.1
$env:NODE_PATH = (Resolve-Path 'build/finisher-tools/node_modules').Path
node --test scripts/finishers/shots.test.mjs
node scripts/finishers/render.mjs --video
node scripts/finishers/reel.mjs
node scripts/finishers/check-review.mjs
```

Rendering uses a headless browser with locally intercepted asset requests. It starts no server. The renderer advances animation in fixed steps and sends frames directly to FFmpeg. The reel script synthesizes the four sound effects, adds chapter markers and builds the offline viewer. No music or game recordings are used.

For faster visual checks, run `node scripts/finishers/render.mjs hammer` without `--video` for stills. The other shot IDs are `bolt`, `sword` and `storm`. A full video render defaults to 1920 × 1080 at 48 fps.

## Scope

The selector takes a simulated, already confirmed player kill and the victim's state before the hit. It ignores party members, neutral targets, sleepers, knockouts, duplicate events, obscured views and busy scenes. The game does not currently send events to this preview. Live use would need player attribution for both direct hits and projectiles, camera clearance in the current location and a safe return to the player's view. The staged shots use fixed marks and a WebGL preview renderer. They have not been integrated into either desktop player.
