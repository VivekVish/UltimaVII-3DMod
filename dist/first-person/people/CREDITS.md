# Character sources

## Human motion capture

The [100STYLE dataset](https://www.ianxmason.com/100style/) by Ian Mason,
Sebastian Starke and Taku Komura is licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The mod trims and filters these recordings, aligns strides to foot contact,
and maps the movement to the fitted characters. It blends the resulting
[motion curves](../people-mocap-data.js) with the game's foot placement,
posture and equipment poses.

To regenerate the curves, extract `Frame_Cuts.csv` and the following BVH
files from the [original 100STYLE archive](https://zenodo.org/records/8127870).

* `Neutral/Neutral_FW.bvh`, `Neutral/Neutral_FR.bvh` and `Neutral/Neutral_ID.bvh`
* `ArmsBySide/ArmsBySide_ID.bvh`, `March/March_FW.bvh` and `Old/Old_FW.bvh`

Run `python scripts/prepare-mocap.py path/to/100STYLE` from the project
root with NumPy and SciPy installed. Only the generated curves are needed
to play.

## Clothing and character models

Mint published the models in the table and their embedded material maps under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Each link leads to the original model and its license. These GLBs are unmodified downloads with shorter filenames.

| File | Mint source |
| --- | --- |
| archer.glb | [Medieval Archer Character](https://mint.gg/free-3d-models/medieval-archer-character) |
| king.glb | [King in Royal Robes](https://mint.gg/free-3d-models/king-in-royal-robes) |
| monk.glb | [Medieval Monk in Brown Robe](https://mint.gg/free-3d-models/medieval-monk-in-brown-robe) |
| guard.glb | [Medieval Town Guard](https://mint.gg/free-3d-models/medieval-town-guard) |
| warrior.glb | [Fantasy Warrior Character](https://mint.gg/free-3d-models/fantasy-warrior-character) |
| woman.glb | [Medieval Peasant Woman](https://mint.gg/free-3d-models/medieval-peasant-woman) |
| elder.glb | [Elderly Man Bust](https://mint.gg/free-3d-models/elderly-man-bust) |
| beard.glb | [Bearded Man Head](https://mint.gg/free-3d-models/bearded-man-head) |
| villager.glb | [European Man Head](https://mint.gg/free-3d-models/european-man-head) |
| smith.glb | [Medieval Blacksmith Character](https://mint.gg/free-3d-models/medieval-blacksmith-character) |
| merchant.glb | [Medieval Merchant Character](https://mint.gg/free-3d-models/medieval-merchant-character) |
| innkeeper.glb | [Medieval Innkeeper Character](https://mint.gg/free-3d-models/medieval-innkeeper-character) |
| farmer.glb | [Medieval Peasant Farmer](https://mint.gg/free-3d-models/medieval-peasant-farmer) |
| pinned.glb | [East Asian Woman Head](https://mint.gg/free-3d-models/east-asian-woman-head) |
| waves.glb | [European Woman Head](https://mint.gg/free-3d-models/european-woman-head) |
| coils.glb | [African Woman Head](https://mint.gg/free-3d-models/african-woman-head) |
| curls.glb | [African Man Head](https://mint.gg/free-3d-models/african-man-head) |
| cropped.glb | [East Asian Man Head](https://mint.gg/free-3d-models/east-asian-man-head) |
| young.glb | [Teenage Boy Head](https://mint.gg/free-3d-models/teenage-boy-head) |
| boxed.glb | [Middle Eastern Man Head](https://mint.gg/free-3d-models/middle-eastern-man-head) |
| bristle.glb | [Middle-Aged Man Head](https://mint.gg/free-3d-models/middle-aged-man-head) |
| stubble.glb | [Latin American Man Head](https://mint.gg/free-3d-models/latin-american-man-head) |
| temples.glb | [Old Man Head](https://mint.gg/free-3d-models/old-man-head) |
| quiff.glb | [Young Man Head](https://mint.gg/free-3d-models/young-man-head) |
| swept.glb | [South Asian Man Head](https://mint.gg/free-3d-models/south-asian-man-head) |
| bald.glb | [Bald Male Head](https://mint.gg/free-3d-models/bald-male-head) |
| straight.glb | [Young Woman Head](https://mint.gg/free-3d-models/young-woman-head) |
| bob.glb | [Middle-Aged Woman Head](https://mint.gg/free-3d-models/middle-aged-woman-head) |
| silver.glb | [Old Woman Head](https://mint.gg/free-3d-models/old-woman-head) |
| parted.glb | [Middle Eastern Woman Head](https://mint.gg/free-3d-models/middle-eastern-woman-head) |

At runtime [people-humans.js](../people-humans.js) combines faces and clothing, adjusts the fit and fabric, adds original accessories, and animates the characters with skeletal skinning and facial blend shapes.

The renderer blends the pale, unfinished sides of the `coils` and `curls` textures into the painted cheek tones. The [linen head covering](../people-veil.js), purple mantle and pendant interpret the details of Ellen's portrait in the installed game. The portrait itself stays in the local game data.

## Male player head

`traveller.glb` adapts **Infinite, 3D Head Scan by Lee Perry-Smith** under [Creative Commons Attribution 3.0 Unported](https://creativecommons.org/licenses/by/3.0/). Based on a work at [Triple Gangers](https://www.triplegangers.com/). See the [original notice](traveller-LICENSE.txt) and [Infinite-Realities](http://www.ir-ltd.net/) for additional permissions.

The [source mesh and maps from the three.js examples](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/LeePerrySmith) are repacked with the closed eyelids removed. Run `node scripts/prepare-avatar-head.mjs path/to/LeePerrySmith` from the project root to reproduce the file. The game reshapes and fits the head and neck, adjusts skin shading and adds separate animated eyes, lids and hair.
