# DirectX 12 player

Run **Play Ultima VII DirectX 12.cmd** from the extracted game folder on 64-bit Windows 10 or 11 with a Direct3D 12 graphics driver. Press **Enter** to start, **F11** or **Alt + Enter** to toggle fullscreen, **H** for controls, **V** for third person, **F5** to quicksave and **F9** to manage saves.

The first launch needs an internet connection, a writable project folder and space for the local compiler and runtime. It uses x64 Node.js 24 or newer when available. Otherwise it downloads Node.js into `.tools`. The build script downloads LLVM-MinGW, obtains the matching Node headers and import library if needed, and installs the dependencies from the lockfile into `native/node_modules`. It compiles the native module into `build/dx12`. Further launches use the local build. No administrator privileges, WebView2 runtime or local server are required.

Keep the mod extracted beside its `dist` folder. The DirectX player checks the saved installation location, GOG registry entries and conventional game folders. To use another folder, run `.\native\run.ps1 -GameDir 'D:\Games\Ultima 7'`. Each run verifies the 193 original files against the size and checksum manifest and checks the complete package in memory. Missing or altered data stops launch. The original files stay in the game installation. For the engine tests, a nonstandard location can be supplied with `$env:U7_TEST_GAME_DIR`.

## Saves and controls

This player keeps its own game files in `%LOCALAPPDATA%\UltimaVII-3DMod\DirectX12`. Save before closing. For a backup, exit the game and copy that folder. The campaign uses a single SQLite database with an exclusive writer. Preferences are in `controls.json`. The existing player and its campaigns stay separate. This preview does not migrate them.

To install a separate fullscreen desktop shortcut after setup, run this command from the project root.

```powershell
.\native\run.ps1 -InstallShortcut
```

## How it works

Exult runs from the existing WebAssembly build in Node's V8 runtime. The game scripts still use Three.js for geometry, animation and the camera. Worker threads build scenery. A local, non-rendering DOM holds the control state from the existing interface. The player paints its controls with Skia and mixes audio through a local audio device.

The native module creates a Win32 window, chooses a high-performance hardware adapter, and issues indexed and instanced draws to a Direct3D 12 command queue. It compiles the HLSL shaders in `world.hlsl` on startup. The scene uses depth testing, a sunlight shadow map, point lights, fog, procedural skies, mipmapped textures and multisampling when supported. The last pass blends the interface over the world. Win32 raw input drives camera movement. There is no WebGL fallback in this player.

## Preview limits

The new materials and lighting differ from the original renderer. Some specialized effects, reflective surfaces and post-processing are simplified or missing. The native UI uses the original inventory icons. The rotating model previews, wardrobe preview, title-screen film replays and in-game update checker are unavailable. Endings rely on Exult's built-in playback. The world renders at the window size. The complete campaign, all menus and every graphics driver have not been tested.

## Rebuild and verify

Use these commands from the project root with x64 Node.js 24 or newer and a prepared game installation.

```powershell
.\native\build.ps1
node --test native/device-test.mjs native/engine-test.mjs native/scene-test.mjs
.\native\run.ps1 -Test
```

The device test draws into a hidden hardware swap chain and reads back the result after resizing and replacing textures. The engine tests check movement, dialogue, a silent stereo mixer, an isolated quicksave, a fresh process resuming the save and the writer lock. The integrated test uses a hidden window, a silent audio sink and a fresh profile in `build/dx12/test-*`. It captures the title, opening questions, movement, both camera modes, maps, inventory, journal, party and save gallery. Captures and test profiles stay local.
