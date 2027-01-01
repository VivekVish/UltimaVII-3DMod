# Humanoid enemies

The head and body sources come from the project's [MetaHuman Creator](https://www.metahuman.com/) characters. The playable models are fitted to the mod's animation rigs. The [cast credits](../cast/CREDITS.md) and [Avatar credits](../atelier/CREDITS.md) cover the original work in Blender, the wardrobe, and the additional contributions from Create Game Characters. The [MIT notice](../atelier/LICENSE-CGC.txt) for those contributions does not cover Epic's MetaHuman content.

| Encounter | Model construction |
| --- | --- |
| Headless | The Atelier male body with a closed shoulder ridge, long arms, claws and a stitched hide skirt. |
| Troll | The same body fitted to a heavier build. The head and tusks were sculpted separately. The original straps, tunic and wraps move with the new body. |
| Other trolls | Distinct faces for Gharl and the clothed troll. Gharl retains his emaciated torso. |
| Cyclops and Iskander | Both original eye sockets were removed from the fitted heads. A new eye and eyelids share a single opening in the face. |
| Skeleton | A skull shaped from the MetaHuman head envelope, eye positions and dental arches of cast member 001. The other bones are original sculptures. |
| Ferryman | The skeleton's skull, articulated jaw, hands and feet in a hooded robe. The boatman on the Misty Channel uses the same skull and jaw with his own robe, pole and toll gesture. |
| Liches | The skeleton's exposed skull, hinged jaw, hands and feet, fitted to the robed spellcaster rig. The lights in the sockets go out on death. |
| Horance | His human portrait (NPC 141) with an animated silver beard and a charcoal hood, fitted to the robed spellcaster rig. |
| Ghost | A fitted face inside the existing cowl with the ghost's translucent material. |
| Gargoyle enemies | Winged, wingless, warrior and Forskis heads use four different cast meshes. They have a flat midface with two recessed slits, sculpted cheekbones, scaled skin and individual irises. The ears, horns, wings and clothing use the existing gargoyle rig. |
| Gremlin and harpies | The renderer reshapes cast members 135 and 005, including their facial expressions. The gremlin retains its cap, the harpies retain their wings, and the stone guardian retains its crown. |
| Stone golem | A broad, angular head with a granite surface fitted between the shoulders. |

## Rebuilding and checking the models

Run these commands from the repository root. The Python scripts use NumPy, Pillow and SciPy. The skeleton sculpt also requires scikit-image and fast-simplification.

- `python scripts/prepare-skeleton.py` builds the skeletal enemy. Run it first if rebuilding the shared bones.
- `python scripts/prepare-monsters.py` generates the heads and outfits from the existing game-ready cast and the finished `skeleton.bin`.
- `python scripts/prepare-ferryman.py` fits the robe to the finished `skeleton.bin` and exports the Ferryman.
- `python scripts/prepare-headless.py path/to/Male.bin` and `python scripts/prepare-troll.py path/to/Male.bin` use the original local Atelier body export described in the Headless script. The source export stays outside the repository.
- `node native/monster-test.mjs` checks the fitted encounters and saves DirectX renders in a temporary test profile. A prepared native build is required.
- `node --test native/monster-remains-test.mjs native/remains-preview-test.mjs` checks the body sheets, poses, inventory previews and placement.

Close models load within 16 tiles, in previews and for conversations. The game restores the lightweight versions beyond 21 tiles. When a body is moved or loaded from a save, fitted creatures keep their full resting rigs. The body sheet and frame identify the species when the original actor is unavailable.
