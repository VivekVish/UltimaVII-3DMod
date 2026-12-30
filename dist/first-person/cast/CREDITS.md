# Britannia cast

See [Humanoid enemies](../monsters/CREDITS.md) for the creature models fitted to the combat rigs.

The mod uses 257 fitted appearances for named characters, alternate story appearances and shared human encounters. The player Avatar has a separate wardrobe. The NPC heads and grooms were created with Epic Games’ MetaHuman Creator and edited in Blender. Hair and facial hair use curved strips with painted root shading. The [Avatar credits](../atelier/CREDITS.md) and [MIT notice](../atelier/LICENSE-CGC.txt) cover additional contributions from Create Game Characters. Epic’s MetaHuman content is separate.

The outfits build on the mod’s [credited character meshes](../people/CREDITS.md), with tailoring, original accessories and separate spectral clothing for the nine human spirits. The exported models contain no original game files, dialogue portraits or saves.

Each compressed file contains a game mesh, material maps, inverse joint matrices and relative displacements for poses or expressions. The loader shares these assets across repeated appearances and fits each instance to its own animated skeleton. Original low-detail figures remain available at a distance, while the game reads a model, and if a model is unavailable. Recruited companions use the game’s interchangeable equipment. The existing free-hand and workshop clothing cuts are used where the base outfit has a weapon or tool welded into it.

The [Charsiu English phoneme model](https://huggingface.co/charsiu/en_w2v2_fc_10ms) estimated speech timings from the mod’s cast and Petre recordings. The game uses the resulting mouth poses and durations. Developers can regenerate these with `scripts/prepare-lip-sync.py` after replacing recordings. The model and Python are only needed for that step.

Run `node native/cast-test.mjs` from the repository root on a prepared DirectX build to check all appearances. The test uses a separate, temporary profile. Set `U7_CAST_IDS` to a comma-separated list such as `npc-001,npc-031,npc-142` for a smaller visual check.
