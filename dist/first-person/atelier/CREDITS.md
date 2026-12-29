# Avatar models

The two outfits and their equipment layers come from the Avatar Atelier Blender wardrobe. The fitted heads and hair use MetaHuman Creator assets from Epic Games, edited in Blender. The real-time exports use a fixed facial expression and curved strips for the hair.

The additional portraits are original characters. Each uses a separate blend of Creator meshes with its own groom bound to the scalp. The skin tone for exposed hands comes from the cheeks of that character. The two curl styles include a surface sampled from the density of the original Blender strands.

The portrait menu shows numbers 01–07. Portrait 01 is the original blond pair and the default for new adventures. The game loads additional heads from `portraits/` on demand and records the selected ID in the save slot's metadata. A standalone save archive without that metadata opens with portrait 01.

The [Create Game Characters MetaHuman exports](https://github.com/creategamecharacters/metahuman-to-glb) contributed source material. The accompanying [MIT notice](LICENSE-CGC.txt) is also embedded in the head files. It applies to that project's contributions. Epic's MetaHuman content is separate.
