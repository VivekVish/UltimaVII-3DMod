# Rebuilding the 3D engine on Windows

This procedure is for engine developers. Players can use the prebuilt engine with the installation steps in the main README.

From the repository root in PowerShell, install Git and Python 3.10 or newer if needed. Then run the following commands once to set up the pinned Emscripten SDK.

~~~powershell
git clone https://github.com/emscripten-core/emsdk.git .tools/emsdk
Push-Location .tools/emsdk
.\emsdk.bat install 4.0.15
.\emsdk.bat activate 4.0.15
Pop-Location
~~~

Keep the shipped `dist/engine-3d/static.tsv` as the input checklist. Substitute the path to your own matching Black Gate installation or its `STATIC` folder.

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\rebuild-engine.ps1 -GamePath "C:\Program Files\GOG Galaxy\Games\Ultima 7" -Jobs 8
~~~

The script verifies and stages the local files under `build/mod-game/`, prepares the pinned Exult sound packs, compiles the source in `engine/exult/` and `web/`, then splits the preload. The first build needs internet access. If the audio mirrors are unavailable, place `U7MusicOGG_1of2.zip` and `JDHarding-UltimaVII.zip` in `build/music-downloads/` and `sqsfxbg.zip` in `build/audio-downloads/`. The preparation scripts check each archive before use.

Keep all staged data and the complete preloaded engine in the ignored `build/` directory. Never publish that directory. The only engine outputs for distribution are `exult.js`, `exult.wasm`, `exult.base` and `static.tsv` under `dist/engine-3d/`. Launch the mod normally to test the result against your installation.

To repeat only the export from an existing full build, run `python scripts/split-package.py build/mod-full dist/engine-3d`. The destination must be separate from the full build and may contain only the four mod outputs.
