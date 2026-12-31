# Combat motion sources

## Weapon attacks

The [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/)
provided the swordplay and archery captures. Its data collection was funded
by NSF EIA-0196217. CMU permits use in games, including commercial products,
and prohibits direct resale of the data, including converted data.

We used [Bruce Hahne's 2010 MotionBuilder BVH conversion](https://github.com/una-dinosauria/cmu-mocap/blob/master/READMEFIRST.txt).

| Source take | Adaptation |
| --- | --- |
| [02_07](https://github.com/una-dinosauria/cmu-mocap/blob/master/data/002/02_07.bvh) | Two-handed diagonal and overhead swings, return cuts and low sweep |
| [02_08](https://github.com/una-dinosauria/cmu-mocap/blob/master/data/002/02_08.bvh) | One-handed crosscut |
| [02_09](https://github.com/una-dinosauria/cmu-mocap/blob/master/data/002/02_09.bvh) | Advancing slash and rising cut |
| [79_86](https://github.com/una-dinosauria/cmu-mocap/blob/master/data/079/79_86.bvh) | Bow draw and release |

The game uses trimmed, filtered body and grip curves. We animated the
weapon angles, adapted sword motions to axes and hammers, and aligned
the contact and release frames to the game's choreography.

## Defensive motion

The [Open Motion Project](https://accad.osu.edu/research/motion-lab/mocap-system-and-data)
by ACCAD, The Ohio State University, is licensed under
[Creative Commons Attribution 3.0 Unported](https://creativecommons.org/licenses/by/3.0/).
The Male 2 recordings `E1_TurnAroundRight`, `E5_Retreat`, `E19_DodgeLeft`
and `E11_BlockLeftHigh` supplied the defensive weight shifts. We trimmed
and smoothed the poses, measured changes from the ready stance, and
adapted the upper body and arm motions to the equipped sword and shield.
The game controls all movement and block outcomes.

## Dialogue gestures

The Female 1 recording `D3_ConversationGestures` from the same
[ACCAD Open Motion Project](https://accad.osu.edu/research/motion-lab/mocap-system-and-data)
at The Ohio State University is also licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). We isolated
three gestures, removed the speaker's torso motion, and fitted her arm
and elbow angles to the existing timing of voiced dialogue.

## Regenerating the game curves

Place the four linked BVH files together in a folder, or use the
`data` directory of the linked conversion. Download the Male 2 and Female 1 BVH ZIPs
from the Open Motion Project. With NumPy and SciPy installed, run from
the root of the repository

```
python scripts/prepare-weapon-motion.py path/to/data path/to/Male2_bvh.zip path/to/Female1_bvh.zip
```

This writes [the weapon tracks](weapon-motion-data.js),
[the defensive gestures](../guard-motion-data.js), and
[the dialogue gestures](../people-gesture-data.js). Omit both ZIP arguments
to update only the weapon tracks.
