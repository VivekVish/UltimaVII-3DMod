# DirectX 12 player

Run **Play Ultima VII 3D Mod.exe**, **Play Ultima VII 3D.cmd** or **Play Ultima VII DirectX 12.cmd** to choose **DirectX 12** (native) or **WebGL** (original). Press Enter to play or Esc to cancel. Both desktop players share your saves.

The DirectX 12 player limits gameplay, menus and movies to 60 frames per second to reduce CPU and GPU use on high-refresh displays. VSync stays on, so slower displays and demanding scenes can run below 60 FPS.

The menu selects **DirectX 12** the first time and remembers the mode you last chose with **Play**. Check **Always use this** to skip the menu on future launches. Hold **Ctrl** while launching to reopen the menu and change modes or saved adventures. Clear the checkbox and press **Play** to see the menu every time. Cancel leaves your settings unchanged.

If startup stops before the first 3D view of Britannia appears, the menu reopens next time even with **Always use this** checked. Retry the selected mode or switch to the other one. Leaving the box checked resumes automatic launch after a successful start. Quitting normally from the title screen also counts as a successful start.

The launcher records the last mode in `renderer.txt` in the game folder. The first line is `DirectX12` or `WebGL`. A second line containing `Always` skips the menu. Run `.\native\run.ps1 -Renderer Choose` to reopen it or `.\native\run.ps1 -Renderer Saved` to use the last selection. Use `-Renderer WebGL` or `-Renderer DirectX12` for a one-time override.

Run **Play Ultima VII DirectX 12.cmd** from the extracted game folder on 64-bit Windows 10 or 11 with a Direct3D 12 graphics driver. Press **Enter** to start, **F11** or **Alt + Enter** to toggle fullscreen, **Esc** or **H** for the field guide and controls, **V** to cycle through first person, third person and isometric on foot, **F5** to quicksave and **F9** to manage saves.

The first DirectX launch after installing or upgrading needs an internet connection and a writable game folder. The launcher downloads a checksum-verified copy of Bun into `.tools`. The build script verifies LLVM-MinGW, SPIRV-Cross and the native API headers, then installs the packages pinned in `native/bun.lock`. Further launches reuse the runtime and the local build in `build/dx12`. No administrator privileges, Node.js installation, npm or local server are required.

In Task Manager, `bun.exe` runs the game scripts and Exult engine while DirectX 12 is selected. WebGL runs through WebView2. If you upgraded from an older version, the launcher leaves any previous Node.js downloads alone and no longer uses them.

The player loads precompiled shaders from `native/materials.dx12.br` and prepares graphics pipelines for the current GPU before the title screen. Updated scenery can compile in the background. An unseen material or render state needed immediately can still pause a frame. The player stores extra shaders and pipeline descriptions locally in `build/dx12/shaders` for future launches. Each native build has its own `bin-*` folder, so an update can leave a running game open.

Keep the mod extracted beside its `dist` folder. The DirectX player checks the saved installation location, GOG registry entries and conventional game folders. To use another folder, run `.\native\run.ps1 -GameDir 'D:\Games\Ultima 7'`. Each run verifies the 193 original files against the size and checksum manifest and checks the complete package in memory. Missing or altered data stops launch. The original files stay in the game installation. For the engine tests, a nonstandard location can be supplied with `$env:U7_TEST_GAME_DIR`.

## Saves and controls

In **isometric view** outside combat, aim with the tip of the green arrow. Move it farther from the Avatar to speed up. Use a short arrow for slow steps, a medium arrow to walk and a long arrow to run. You can also hold **Shift** to run.

Left-click open ground to go there at the pace shown when you click. Hold the right mouse button and move the mouse to steer and change speed. Release to stop. **WASD** takes over at any time. Left-click a person or object to interact. In combat, hold the right mouse button to guard.

In isometric view, stepping indoors reveals the current floor in every building on screen. Roofs return when you go outside.

In isometric conversations, the speaker’s 3D portrait appears beside their words at the top of the screen. The Avatar appears beside the replies below. Click a topic or use the arrow keys and **Enter**.

Press **F5** and wait for **Game saved**, or make a named save. Close the game, pick either renderer at startup and choose **Continue adventure** to resume from the last manual save or load. **F9** opens the same gallery, including autosaves. To leave the game, press **Esc** and choose **Exit game** at the bottom left. The desktop DirectX player offers both **Save and return to title** and **Save and exit game** in **F9**. Both replace the quicksave after confirmation. Returning to the title restarts the engine in the same graphics mode. Quitting from Esc alone does not save your latest movement. Only one player can open an adventure at a time.

The first upgrade copies any old desktop WebGL adventure into SQLite and leaves the original WebView2 data intact. This one-time import uses a hidden WebView2 window to read the old storage without starting the game. If both versions already have progress, the launcher shows the selected adventure under **Saved games**. The summary uses the latest save and shows the number of saves, including the number of named slots. Choose **Change** to see both adventures and select the one you want. Press **Play** to remember it. Each keeps its own world, slots and preferences. Changing graphics modes leaves the selected adventure in place.

For a backup, close both players and copy `%LOCALAPPDATA%\UltimaVII-3DMod`. The shared `campaign.sqlite` and `controls.json` are in the existing `DirectX12` folder. When there are two adventures, the imported one lives under `WebGL`. Keep `campaigns-v1` and `campaign.txt` (if present) with them. Standalone browser tabs and the classic game have separate saves.

To install a separate fullscreen desktop shortcut after setup, run this command from the project root.

```powershell
.\native\run.ps1 -InstallShortcut
```

## Models and movies

Press **I** to open the inventory. Select an item and press **F** or right-click to inspect it. Drag or use the arrow keys to rotate it. Use the wheel or **+** and **−** to zoom. Select wearable gear and press **T** to preview it without changing equipment. Open the full figure for a closer look, switch to portrait view or press **Home** to reset the pose.

The title screen offers the introduction and, after a victory, the ending replay. Playback includes pause, seek and captions. Press **Esc** to return to the title. During the game the engine controls both endings and their speech cues.

## How it works

Exult runs from the existing WebAssembly build in Bun. Bun provides the compatible APIs used by the JavaScript modules and loads the native `.node` libraries directly. The game scripts use Three.js for geometry, animation and the camera. Worker threads build scenery. A local, non-rendering DOM holds the control state from the existing interface. The player paints its controls with Skia and mixes audio through a local audio device.

The native module creates a Win32 window and selects a hardware adapter. Three.js prepares the original scene, lights, materials and draw calls. A local command adapter supplies the graphics interface used by Three.js and the introduction. glslang and SPIRV-Cross translate the game's shader programs to HLSL. Direct3D 12 performs all 3D rendering, including instancing, skinning, point sprites, shadow maps, multisampled HDR color and depth, water, mirrors, focus and glow. The adapter implements the operations used by the game. It does not load a WebGL driver.

World and movie frames stay on the GPU. Inventory models render to transparent offscreen targets that feed the 2D interface. The Esc menu, maps, inventory, journal, books and save gallery use the original game's controls and artwork. Direct3D blurs the scene beneath open panels and blends them in sRGB at window resolution. Win32 raw input drives camera movement.

## Updates and known limitations

Choose **Check for updates** on the title screen, then **Update and restart** to close the player, install changes and restart with your graphics preference. The [update instructions](../README.md#update-the-mod) cover older copies and the full ZIP fallback. The launcher rebuilds native code or refreshes dependencies on the next DirectX launch when needed.

The startup menu and desktop shortcuts handle returning to the title after a save. Running `native/main.mjs` directly offers save and exit only. Font spacing can differ from WebGL. Image details can vary with the GPU, driver and supported sample count. The tests cover selected scenes and engine transitions. They do not run the entire campaign.

## Rebuild and verify

Use these commands from the project root with a prepared game installation. The launch check runs the player with Node.js and npm excluded from the search path.

```powershell
.\native\launcher-test.ps1 -Launch
. .\native\runtime.ps1
$bun = Get-PlayerRuntime
& $bun test --timeout 60000 ./native/modules-test.mjs ./native/campaign-store-test.mjs ./native/frame-pacing-test.mjs ./native/device-test.mjs
foreach ($suite in '--test','--test-effects','--test-movies','--test-variants','--test-cinematics','--test-finishers') {
    & $bun native/main.mjs $suite --verify-shaders
    if ($LASTEXITCODE) { throw "Shader check failed for $suite" }
}
& $bun native/main.mjs --test-stables
& $bun native/main.mjs --test-greeting
```

The integrated tests use a hidden window, silent audio and fresh profiles under `build/dx12/test-*`. They leave screenshots there for inspection. The gameplay test checks character creation, dialogue, walking, all three camera modes, Esc tabs and settings, inventory controls, maps, journal notes and the save gallery. Each gameplay panel also checks its enabled controls against the actual pointer targets, including controls outside the scripted play path. The effects test compares fixed-camera frames for moving water, weather, lightning, night, particles, reflections and glow. The movie test checks playback controls, captions, key frames of both endings and the return to the title.

The cinematic camera test renders all 19 views against controlled events. The stables test walks from Finnigan to the discovery during a new adventure. The greeting test simulates a first meeting away from the throne. Both check quicksave, Continue and a manual save and reload using the game's own controls. The camera history lives in each slot’s pose metadata. A missed first meeting is stored separately from completed shots.

The variants test draws additional scenery, spells, creatures, vehicles and equipment. The finishers test stages every attack in a clearing. Set `$env:U7_FINISHER_REEL='1'` to capture each frame at 24 fps. The gameplay test also skips an in-world finisher through the desktop input path. The `--verify-shaders` flag starts each test with an empty local cache and fails if rendering needs extra shader compilation, a local cache read or a new pipeline.

After changing shaders, the translator or `bun.lock`, rebuild the library with `& $bun native/bake-shaders.mjs` and rerun the checks. This records all six rendering suites and packs only shader bytecode, reflection metadata and graphics pipeline descriptions. To combine more runs, pass the paths of their `materials.json` files as arguments to the same command. Create those files by replacing `--verify-shaders` with `--record-shaders`. Keep the test profiles and recordings local.

Device and engine tests cover shader compilation, textures, depth, hardware animation, resizing, the stereo mixer, quicksave, resume and the exclusive save lock. For graphics diagnostics on systems with the Windows Graphics Tools installed, set `$env:U7_DX12_DEBUG=1` before running a test.

### Checking cave routes

Run `node --test native/cave-sampling-test.mjs` with the game installed. Each stage samples ten distinct safe starting tiles by default. A walk starts with a blank cave map and follows the journal and walker to the next objective, crossing or required action. The test checks steps for hazards and rejects missing directions, loops and stops in the wrong place. It models passable doors and fixed scenery. The dedicated route tests cover locks, moving doors and switches separately.

For a larger repeatable run, use these settings in PowerShell. Change the seed to sample different starts.

```powershell
$env:U7_CAVE_SAMPLES='100'
$env:U7_CAVE_SEED='314159265'
node --test native/cave-sampling-test.mjs
```

To check the first bend from every eligible Ambrosia tile in both directions, run the following in a separate PowerShell session. This avoids repeating the entire walk through shared passages.

```powershell
$env:U7_CAVE_BENDS='1'
node --test --test-name-pattern='Hydra|Garden' native/cave-sampling-test.mjs
```

### Checking for flicker

Run the native tests above before comparing screenshots. Use `& $bun native/cast-test.mjs` separately for the full set of fitted appearances. The following checks isolate short flashes that can be hard to catch in a still image.

| Trigger | What the check compares |
| --- | --- |
| Dialogue advances | `--test` checks the camera across page callbacks. `forge-camera-test.mjs` checks the scripted wide shot and the return to player control. `--test-stables` checks the isometric view after a cinematic and a save reload. |
| Doors and windows | `door-camera-test.mjs` checks clearance at the ends of each swing. `scene-test.mjs` approaches lit panes at dusk. |
| Competing wall surfaces | `architecture-visibility-test.mjs` reverses the order of flat-coloured finishes and checks the result from above, below, the front, the end and an angle. |
| Scenery replacement | In `--test-effects`, compare the `street-*` and `sea-*` pairs with time and viewpoint fixed. The `trees-*` sequence starts a cancelled job, installs another layer and rebuilds it during a fade. Only advancing the animation should move the leaves. |
| Nearby lights and weather | `lighting-test.mjs` crosses a lamp ranking boundary, a doorway and the edge of a storm. It checks the light level on a rendered wall as well as the lamp positions. |
| Equipment and overlays | `actor-visibility-test.mjs` checks gear and occlusion. `ui-text-test.mjs` resizes a long reply list and checks shortcut clearance at small window sizes. |
| Frame presentation | `raster-regression-test.mjs` checks presentation counts, thin highlights and multisample depth at silhouettes. |
