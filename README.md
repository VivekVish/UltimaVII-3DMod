# Ultima VII 3D Mod

Play **The Black Gate** and **Forge of Virtue** in first person, third person or an isometric view, with voiced conversations, real-time combat, a spell hotbar, and a 3D world. This is an unofficial Windows mod built on Exult.

**You need an installed copy of Ultima VII.** The mod reads the original world, scripts, and other game data from your computer every time you launch it. The tested edition is the unmodified English Black Gate with Forge of Virtue included in [Ultima VII Complete on GOG](https://www.gog.com/en/game/ultima_7_complete).

## Install and play

The startup menu selects **DirectX 12** (native) the first time. After that, it remembers your last choice of DirectX 12 or **WebGL** (original). To skip the menu on future launches, check **Always use this** and press **Play**. If the game crashes during startup, the menu reopens automatically on the next launch so you can try the other mode.

Hold **Ctrl** while launching to reopen the menu at any time. Clear the checkbox and press **Play** to see the menu every time.

Both modes check the installed game. Neither requires Node.js or npm. DirectX 12 downloads a private copy of Bun and its build tools on first use. The `bun.exe` process runs the game locally. WebGL uses WebView2 and needs no compiler or Bun. See [setup, tests and current limitations](native/README.md).

**Switching versions** — Press **F5**, wait for **Game saved**, close the player and choose **Continue adventure** in the other version. Both desktop players share your saves. If you already had progress in both versions, the launcher shows a summary of the selected adventure under **Saved games**. Use **Change** to pick the other adventure. Switching graphics modes keeps the same adventure selected.

1. **Install the original game.** In GOG Galaxy or the offline installer, install the Black Gate portion of Ultima VII Complete. Find the folder containing `STATIC`. A typical location is `C:\Program Files\GOG Galaxy\Games\Ultima 7`. If you already have it installed, keep it where it is.
2. **[Download the mod ZIP](https://github.com/VivekVish/UltimaVII-3DMod/archive/refs/heads/main.zip).** The download is over 1 GB and contains thousands of voice clips. Use **Extract All** to unpack the whole archive to a separate folder such as `C:\Games\U7-3D`. Keep the executable, DLLs and `dist` folder together. Leave the original game folder unchanged.
3. **Double-click `Play Ultima VII 3D Mod.exe`** in the extracted folder on 64-bit Windows and choose your preferred version. The executable is unsigned. You can also [build the launcher from source](#build-and-test).
4. **Select the original game if prompted.** The launcher checks the saved location, GOG's install record, and common GOG folders. If it asks, select the Black Gate folder or its `STATIC` subfolder. The folder must contain files such as `USECODE`, `U7MAP`, `U7CHUNKS`, `SHAPES.VGA`, and `INITGAME.DAT`.
5. Choose **Enter Britannia** to start the adventure. The arrival in Trinsic plays to the first question automatically. Press **Esc** or **H** during play for controls. **Exit game** is at the bottom left of that menu. Save before quitting.

Choose **Watch intro** on the title screen for the full 3D opening at up to 4K, from the Lord British credit and butterfly through the Guardian’s speech, the computer desk and the red moongate. The Guardian’s face emerges from the plasma in three stages. His lips follow the original voice recording. The mod reads the reveal masks, voice, butterfly’s wing markings, map and story lettering from your installed game. Press **Space** to pause or resume, **←** or **→** to jump five seconds, and **Esc** to return to the title screen. **Captions** toggles the Guardian’s dialogue. The story text always appears.

**Cinematic camera** — The camera briefly follows the action during 19 scenes, including Trent’s final hammer blow on the Soul Cage and his reunion with Rowena. The couple stay in each other’s arms through the conversation and afterward. Both graphics modes render these views in real time with the current party, lighting, dialogue and sound. Press **F8** to return to your view without advancing the conversation.

Each save remembers which shots you finished or skipped. Combat, a blocked view or a missing character can prevent or interrupt a shot without marking it seen. The story still moves on. For example, meeting Lord British elsewhere means his first greeting will not play again at the throne. Loading a save from before the meeting restores the opportunity.

Both endings play in 3D at up to 4K. In the victory sequence, the Guardian tries to pull himself through the Black Gate before it shatters. The scene uses all three original Guardian recordings. Victory unlocks **Replay ending** on the title screen. The replay has the same controls as the intro and leaves your saves untouched. During play, **Esc** skips the film. The original ending plays automatically if the 3D renderer is unavailable.

The installation check replaces the cloth-map and printed-book quizzes. You still need to investigate the murders, report to Finnigan, and give the gate guard the password. Batlin’s personality questions and Fellowship missions remain. If you failed the book quiz in an older save, speak to Batlin again to finish the ceremony.

For a desktop shortcut, right-click the executable and select **Show more options → Send to → Desktop (create shortcut)**. Leave the actual executable with its files.

## Play together

Choose **Multiplayer** on the title screen in DirectX 12 or WebGL. Up to **four players** can play together, including the host. Each player needs the same mod version and a compatible local installation of the game.

- **Host a game** from the title screen and choose which adventure to share. **New multiplayer adventure** lets you create an Avatar. **Continue last adventure** resumes the same world as the title screen’s Continue button. **Load saved adventure** opens your saves so you can select a specific campaign. Check the day and location, such as **Day 12 in Paws**, before starting.
- **Already playing?** Use **Esc → Multiplayer** to host your current adventure exactly where you are, including unsaved progress.
- Leave **Use a game code** checked and choose **Start hosting**. No public IP address, router changes or relay account are needed.
- **Share the eight-character code and six-character password** privately, then choose **Enter game** or **Return** if you’re already playing. You can find both again under **Esc → Multiplayer**. Each session gets a fresh code and password. You can change the password before hosting or clear **Require a password** for an open game.
- **Join a game** from the title screen. Enter your name, the code and the password. The code accepts either case, with or without the dash. The password is case-sensitive. Leave it blank for an open game. If you join before the host enters the world, wait for them to start.
- **Voice chat** is on by default. Clear the checkbox before connecting or press **F7** during play to switch your microphone and incoming voice together. The game remembers your choice. Voice uses the Windows communications devices when at least two players have voice on. Headphones help prevent echo. If a device fails, check Windows microphone access and turn voice back on.

Guests start near the Avatar and can explore Britannia independently with no distance limit. Use **WASD** to move, **Shift** to run, the mouse to look, **V** to change camera and **left-click** to strike a nearby enemy. Press **Shift + R** or choose **Regroup with host** to return to the Avatar or ride along.

**Find each other on the map.** The world atlas (**M**), local map (**J**) and cloth map show the other players by name and colour, even without a sextant. The local map points toward players beyond its edges. The usual sextant rule still applies to your own position.

**Split the party.** Press **K** on foot, choose a companion, then select a player under **Send [name] with**. Stand on the same floor within eight tiles of both the companion and the other player. Only the selected companion changes leaders. Repeat for another companion, or have the new leader use **K** to send someone back. Guests can also send companions to each other.

**When a guest dies**, their surviving companions follow the host during the ten-second wait. Once the guest revives near the host, those companions automatically rejoin them. If several guests die together, each gets their own group back. Companions dismissed or sent to another player during the wait keep their new orders.

**Travel to any player.** From on foot, press **O**, choose **Moongate** on the map or open the Multiplayer menu. Select a player in the Orb of the Moons and choose **Open gate**. You can do this without carrying the Orb. Its holder can still choose **Aim Orb** for ordinary travel. A red gate opens where you stand and a blue gate appears at your destination. You arrive beside the player or aboard their vehicle, even in flight. Your companions follow you. If the destination player leaves or there’s nowhere safe to land, you stay where you are.

**Vehicles and crew**

The host and guests can each pilot a different vehicle at the same time. Two players can drive two separate carts or sail different ships. To travel together, use one vehicle with one pilot and up to three passengers. The maps label each active vehicle with its pilot and passengers.

**Recover an empty vehicle in multiplayer.** Everyone can see parked ships and carts while any player or the Avatar’s party carries the matching deed or title. The carpet appears after its first flight. On foot, press **O**, choose an empty vehicle in the Orb of the Moons and select **Open gate**. You can also select its marker on the atlas and choose **Moongate**. You arrive aboard as pilot, even on a ship left at sea. This works for the host after the last guest disconnects as long as the room stays open. If someone else takes the helm first or boarding is blocked, you stay where you are.

| Action | Controls |
| --- | --- |
| Start a journey | Press **E** near the ship’s mast, on the flying carpet or at a cart’s draft horse. |
| Drive | Use **WASD**, turn with the mouse or arrows, and press **Q** to cruise. Press **V** to switch views. |
| Join another crew | Press **F6** or select **Crew** on the map. Select a rider and choose **Board** within three tiles or **Open gate** from farther away. |
| Change pilots | A passenger can **Ask to pilot** or withdraw the request. The pilot selects any passenger under **F6** and chooses **Give control**. The former pilot stays aboard. If a pilot disconnects, a remaining rider takes over. |
| Get off | Passengers can choose **Disembark** near safe ground. The pilot can press **E** to stop a cart, furl sails or land a carpet, returning everyone to control of their characters. Get off before using a gate to another vehicle. |

When the host saves, everyone can continue the live voyage. Loading that save resumes the Avatar’s ship or carpet with the host as pilot. Carts are parked, other ships have their sails furled and a guest-only carpet is parked near takeoff.

| Guest action | Controls |
| --- | --- |
| Talk, shop, read, open a container or use an object | Aim and press **E**. The player who starts a conversation chooses the replies and pays from their own purse. |
| Take a loose item or move it | **R** to take. **G** to move, then **E** to place or **Esc** to cancel. |
| Manage your own pack and equipment | **I** to open or close. Select an item to use, equip, drop or give it to a nearby player. |
| Pick a lock or cast a spell | **U** with a lockpick or **B** with a spellbook. **F** bookmarks a spell and **L** casts it. Each caster uses their own mana and reagents. |
| View maps or your journal | **M** for the atlas, **J** for the local map, **N** for conversations and notes. Guest notes and pins last until leaving or loading a save. |
| Sleep together | Press **K** or use **E** on an empty bed or an unrolled bedroll. Choose the hours and select **Sleep together**. Anyone can press **Esc** to wake the group. |

**Personal menus keep the world running.** The host and guests can open their inventory, maps, journal or party panel while everyone else keeps playing. Your character can still be attacked while you browse.

**Everyone sleeps where they are.** Only the player using a bed needs to be near it. The game checks every player for danger, even in another town or dungeon. Enemies, combat, recent injuries, hazardous ground, poison, incapacitation or an unfinished conversation can prevent sleep or wake the group. Time advances once for everyone. Rest restores health and mana and uses food.

**You can talk to different NPCs at the same time.** Each player sees and answers their own dialogue and shop menus. Everyone else can keep exploring. The world clock keeps running, so find a safe spot before you start a long conversation. If someone is already speaking to the same NPC, wait until they finish. Leaving the game releases the NPC.

**Listen as you walk by.** Within eight tiles, you can hear a nearby NPC talking to another player. The voice fades with distance. The NPC’s words and the other player’s chosen replies appear above their heads while you can see them. You can keep walking or turn away. Only the person talking to the NPC gets the dialogue controls and list of replies.

**Everyone can read the conversations.** Open **N → Conversations** to see who spoke to an NPC, what the NPC said and which replies the player chose. Players joining later also receive the campaign’s conversation history. Personal notes and map pins stay private.

**Forge of Virtue rewards are shared.** When any player completes a trial, everyone receives the attribute bonus. Lord British’s blessing raises every player’s Strength to 60. Players who join later inherit these rewards from the host’s adventure.

The world and quest progress are shared. Scripted scenes and the host’s pause and save menus can still pause everyone. The host controls the Avatar and Avatar-specific story triggers. Finish all conversations before the host saves or loads a game.

**Only the host needs to save.** Each guest keeps their own attributes, experience, training points, health, mana, hunger and equipment in that adventure. Rejoin the same host from the same Windows profile, even with a different name, player slot or game code. A first visit starts from the host’s attributes. Returning players receive any Forge rewards earned while they were away.

**Companions remember their leader.** After a disconnect or reload, the host leads each absent player’s companions until that player returns. They automatically rejoin the right player in any join order, even if the host saves again while someone is away. Dismissing a companion or sending them to another player overrides the old assignment. For older saves that lack assignments, use **K** to split the party once and save again.

**Offline packs.** Press **I** and select **[name] · Offline** to browse an absent player’s gear. Anyone still playing can choose **Take**, including the host playing alone. Stored items add no carry weight until someone takes them. The returning player gets everything left in their pack. While a player is online, you can give them items nearby, and only they manage their inventory.

**Shared quest items.** Open **I → Quest items** to use an item carried by someone else, including an offline player. Keys work automatically on matching locks. Press **E** at a matching Black Gate pedestal to place a shared prism. The party has one physical item, so turning it in, consuming it or placing it removes it from the original pack for everyone.

Older saves retain tagged guest belongings. Until a guest returns, their pack may be labelled **Traveller**. Older saves did not record personal stats, so the first return uses the host’s starting values for that session.

Guests can press **Esc → Leave game** to return to the title screen. **Stop hosting** lets the host continue solo. Joining leaves your own single-player adventure intact.

### Connections and privacy

Online games use the [Magic Wormhole public Transit Relay](https://magic-wormhole.readthedocs.io/en/latest/introduction.html). Both ends make outbound TCP connections on port **4001**. The relay pairs them and forwards encrypted game and voice traffic. It can see connection addresses, timing and traffic volume. There is no public game list. The volunteer service has no uptime guarantee. Groups running a compatible Transit relay can set `U7_TRANSIT_RELAY` to the same `hostname:port` on each PC before launching.

For **direct IP** play, clear **Use a game code** before hosting. On the same network, share the LAN IPv4 address displayed under **Esc → Multiplayer**. Enter that address in place of a code when joining. This mode uses TCP port **25937** and can work offline. Direct connections from outside the network may need firewall or router configuration.

## Hear your character's name

Type a name in **New adventure**. The game checks for a matching voice pack on your PC. You can select **Begin** at any time and keep the usual “Avatar” audio until a voice is ready.

- **Download voice pack** appears for [750 supported names](dist/first-person/name-packs/CREDITS.md). Select it to fetch just that name from GitHub, usually about 17 MB. Each pack contains complete lines from 59 characters. It works offline after download. The game shows the size before you download anything.
- **Generate voice** is optional for other names. Select **Start generation** to create the lines on this PC. First setup downloads several GB of tools and model weights and checks for 20 GB of free space. A compatible NVIDIA GPU speeds up generation. On the CPU it can take hours. The generator uses Qwen3-TTS, the mod's synthetic cast and the dialogue in your installed game. The generator keeps your name and dialogue on your PC.

You can play while the game prepares a voice. Leave the player open until it finishes. Stopping or closing the player discards unfinished work. Pronunciation may vary by speaker.

Both graphics modes use the same local recordings, including for existing saves with the same name. To check progress or delete recordings, open **New adventure**, enter that name, and use **Remove voice** if desired. Choose **Cancel** to leave without starting a new game. Removing a voice keeps your saves and the reusable tools and model. To reclaim all the space, close the game and remove only the `%LOCALAPPDATA%\UltimaVII-3DMod\SpokenNames` folder.

## Display options

Both DirectX 12 and WebGL limit 3D rendering to 60 frames per second to reduce CPU and GPU use on high-refresh displays. Slower displays and demanding scenes can run below 60 FPS.

Choose **Display options** on the title screen or press **Esc** or **H** during play and select **Settings → Display options**. Changes take effect immediately. Both desktop players remember your choices for the selected adventure.

- **Display mode** switches between a resizable window and borderless fullscreen. Fullscreen uses your desktop resolution and leaves your Windows display settings alone.
- **3D resolution** controls the detail of the game world. **Automatic** can lower it to improve performance. Choose **Native** to match the window, a percentage to follow the window size, or a fixed resolution to keep the same detail as you resize. The list adapts to your aspect ratio. The renderer supports up to 3840 pixels on either side.
- **Interface size** adjusts text, menus and controls independently. On a 4K screen, try **1920 × 1080** for the world and **125%** for larger controls. **100%** uses the standard scaling for your display.

**Reset defaults** restores fullscreen, Automatic resolution and 100% interface size.

## Controls

| Action | Control |
| --- | --- |
| Move, look, sprint, jump | WASD, mouse, Shift, Space |
| Interact or talk | E or left-click |
| Bet at the House of Games | E on an empty square, type an amount or use the arrows, then Enter to bet or Esc to cancel |
| Advance dialogue or ask about the next topic | Space waits at decisions and selects **Bye** once you’ve tried every other visible reply in this conversation |
| Choose a reply or revisit a topic | Click, press its shortcut, or use the arrows and Enter |
| Cycle through first person, third person and isometric on foot | V |
| Aim and zoom in isometric view | Mouse or arrow keys to aim, scroll to zoom |
| Move in isometric view outside combat | Left-click open ground to go there or hold the right mouse button to steer. A longer green arrow means a faster pace. |
| Sail a ship | E at the mast sets sail. Hold W or press Q to cruise. Steer through 360° with the mouse or arrow keys. A and D slide sideways, S backs up, and E furls the sails. |
| Fly the carpet | Hold W or press Q to cruise. Steer in any direction with the mouse or arrow keys. A and D slide sideways, S backs up, and E lands. |
| Inventory, spellbook | I, B |
| Buy spells | Select **spells** in conversation. Click spells across circles or use the arrows and Space. Choose **Buy spells** to learn them together or press Esc to cancel |
| Buy reagents | Select **reagents** in conversation. Type a quantity or use **−** and **+** for each ingredient. Tab moves between quantities. Choose **Buy reagents** to place the order or press Esc to cancel |
| Journal, world atlas, local or cave map | N, M, J |
| Follow a waypoint or tracked quest on foot, by ship or by flying carpet | P to start or stop. Surface routes require a sextant |
| Pass time during a route or while cruising with Q | T to switch between faster and normal time |
| Disembark near a pier or shore | L to start or stop |
| Share food automatically | H → Settings → Auto-eat when hungry |
| Pause and open the game menu | Esc or H. Press Esc again to resume mouse look |
| Return from a cinematic camera angle | F8 |
| Skip a cinematic kill | F8, Space or Esc |
| Toggle cinematic kills | H → Settings → Cinematic kills |
| Quicksave, load menu | F5, F9 |
| Toggle fullscreen | F11 or Alt + Enter |
| Switch multiplayer voice chat on or off | F7 |

When you get within five tiles of someone walking about town, they pause for about 2½ seconds and turn to face the Avatar. Aim and press **E** to talk. If you stay close, they pause again every few steps.

**Isometric view** looks northwest over the Avatar and keeps the 3D world at a fixed angle. Press **V** twice from first person. Scroll to zoom in or out.

Roofs stay on outdoors. Step inside to see the current floor across every building in view. Roofs and upper floors return when you step back outside. Movement and interaction still follow the usual rules for walls and doors.

Outside combat, aim with the **tip of the green arrow**. Move it farther from the Avatar to speed up. Use a short arrow for slow steps, a medium arrow to walk and a long arrow to run. You can also hold **Shift** to run.

Left-click open ground to go there at the pace shown when you click. To change direction and speed as you move, hold the right mouse button and steer with the mouse. Release to stop. **WASD** takes over and moves relative to the screen. To talk or use an object, point at it and left-click or press **E**.

In combat, hold the right mouse button to guard. While locked onto an enemy, **W** approaches, **A** and **D** circle, and scrolling switches targets.

During conversations the camera stays overhead. The speaker’s words appear beside a portrait drawn from their 3D model. When it’s your turn, the Avatar appears beside your replies. Click a topic or use the arrow keys and **Enter**. Special scenes still use their own cameras.

Hold **Z** for a closer look at eye level. Spell targeting and item placement use their usual close views. Saves remember your view and isometric zoom.

Third person keeps a fixed distance by default. Walls, trees and other scenery fade where they block your view of the Avatar. For a camera that moves in near walls, press **H** and choose **Settings → Third person → Move closer**.

Choose **Use** on Rudyom’s Wand in your inventory, aim at blackrock up to **31 tiles** away and press **E**. Hold **Z** to zoom. If the blast warning appears, press **Esc** and back away before trying again. Fire and lightning wands can target objects or ground up to **16 tiles** away.

The aiming prompt shows each spell’s range. **Explosion** reaches **16 tiles**, **Fire Blast** and **Sleep** reach **24**, and other aimed spells reach **30 or 31**. You can also cast **Heal** or **Cure** from the party panel (**K**) on a companion in clear sight up to **31 tiles** away.

Ask Lord British to **heal** once to restore the whole party to full health, cure poison and resurrect fallen companions for free. You can leave their bodies where they fell. If **heal** is missing, ask about **job → homeland → aid** first.

**Mark and Recall** use the colored Virtue Stones in the east room of Britain’s Royal Museum. Runes won’t work. Keep the stones in the Avatar’s pack. Cast either spell to browse the eligible stones using the mouse or arrow keys. The map shows where each marked stone leads, including its original destination. Confirm **Mark** to replace that destination with your current location, or **Recall** to take the party there. Press **Esc** or choose **Cancel** to keep your mana and reagents.

To check a destination without casting, right-click a stone in inventory or select it and press **F** or **View map**. In the world, aim at a marked stone and press **E** to inspect it or **R** to take it.

Each spell seller shows their own stock and prices by circle. Spells already in your spellbook are gray and marked **Owned**. The total and remaining gold update as you select spells. The Avatar pays first. If companions carry gold, the shop also shows the combined party balance. You can browse without a spellbook, but someone in the party must carry one to buy spells.

Reagent sellers show how many of each ingredient the party carries, the price per unit and the cost of each line. You can buy up to 20 of each ingredient in one order. The same gold tally updates as you change quantities. If the party cannot carry the whole order, you keep your gold. When Wis-Sur is willing to bargain, you can pay his asking prices or leave the quantities at zero and choose **Haggle individually**.

At Buccaneer’s Den, Virtue Roulette, Rat Race and Triples accept up to **100 gold per square** from the Avatar and nearby companions combined. The amount starts at 1. The picker shows party gold before and after the bet. The Avatar pays first, then companions cover the rest. Press **E** on an unplayed bet or winnings to pick up the gold.

To spin wool into thread, aim at a spinning wheel and press **U**, or choose **Use** on a bale of wool in inventory and target the wheel. Stay at the wheel until the spindle goes into your pack. If you’re carrying too much or left thread behind, make room, aim at the wheel and press **R** to collect the spindle beside it.

Press **M** for the world atlas and **J** for nearby streets or explored cave passages. Press the current map key again to close it. You can always place pins. Choose **Use** on the cloth map in inventory to unfold it.

Green arches mark discovered cave exits on the map and the round minimap. On **J**, click an **Exit** label or choose **Mark nearest exit** to plot a route. If the nearest connected exit is off the map, a green arrow points toward it. Press **P** to follow the route.

On the surface, anyone in the party can carry a **sextant** to reveal your position, compass bearings, distances and routes. Gargan sells them for 80 gold at the Trinsic shipyard. Beverlea sells one for 20 gold at the House of Items in Paws. If you paid her in an older version and still need to collect it, aim at the sextant between the mirror and the bell on the north table and press **R**. You don’t need to pay again. Cave navigation works without one.

In a cave, press **P** to follow your tracked quest around bends and through forks. The route can rejoin the main passage from a side room, even on a save with an empty cave map. A marker you place on **J** takes priority. When exploring without quest directions, face the passage you want and press **P**.

On Ambrosia, **P** leads from the ruined arch toward the Hydra and the crater. After a lock, panel or conversation, press **P** again to continue. Once you have enough Caddellite for the party, the route leads back through the caverns to the garden.

In Bee Cave, tracking the honey or hermit quest guides you through the forks. In Dungeon Despise, the Sphere route takes both hidden teleporters automatically and continues on the other side. You still jump the caltrops and enter the red moongate yourself.

On foot, press **P** once to follow consecutive directions for a tracked quest. The party opens hinged doors along the way if they’re unlocked or anyone carries the matching key. Other locks stop the walk. You decide when to use lockpicks, cast spells or operate switches.

You can check your inventory, journal or maps during travel. Close the panel with **Esc** or its usual key to resume. **Pass time** stays on if you enabled it. Changing the tracked quest or waypoint stops the old route. In the world, press **WASD**, **Esc** or the travel key again to stop.

Aim at the bars and press **E** to speak to a guard at a closed Trinsic gate or to Ian at the locked Meditation Retreat gate while he’s at his post. Once the party has the Retreat key, **E** unlocks and opens the gate.

In Yew, press **E** at the bars to talk to Gharl or D’Rel, or to call Goth from inside your cell. In Castle Britannia, Weston can hear you through his cell door and the barred window on the wall walk. When **E** offers to talk through a door, **R** tries the lock or uses a matching key.

At normal speed and during **Pass time**, routes and cruises continue past nearby enemies and missed attacks. Poison still drains health without interrupting travel. Any other damage pauses travel and a message tells you who was hurt. Travel also stops on arrival or when the path is blocked.

In open water, the bow follows your exact heading. Near a pier or shore, the ship can slide clear before it turns. Press **V** to switch to the deck view.

When following a pin with **P**, the ship tries to sail around new obstacles, moving sideways or astern in tight spots. It waits briefly for traffic to clear if it can’t find a detour. For a pin on land it heads for nearby open water. When **L Disembark** appears, press **L** to line up with a nearby pier or a clear stretch of shore, lower the gangplank and walk ashore. Use **E** to furl the sails manually or to land the carpet.

The world atlas, local map and cloth map show a ship or cart while someone in the party carries its deed or title. The flying carpet appears at its last landing after your first flight. Click a vehicle icon in the atlas to mark it, or preview it on the cloth map and choose **Set waypoint**.

Cinematic kills are on by default in 3D. Every Black Gate hand weapon has a move for each enemy type. When the Avatar or a companion triggers victory with a weapon hit or its explosion, there’s a 50% chance of a close-up, even with music muted. Unarmed kills, environmental damage and blocked camera angles skip the close-up. Combat pauses for two seconds. Attack clicks are ignored during the shot. Press F8, Space or Esc to skip, or turn shots off under **H → Settings → Cinematic kills**. Reduced motion also suppresses them. The move depends on the attacker's weapon, shield and enemy. [Motion capture credits and adaptations](dist/first-person/finishers/CREDITS.md)

Auto-eat is off by default. It shares carried rations with nearby hungry travellers outside combat, starting with the hungriest, and saves garlic for spells. Open **K** to feed someone manually.

**Defending children** — Deliberately attacking a non-hostile child or toddler with a weapon, offensive spell or wand turns every current companion against the Avatar, even if the attack misses. They leave immediately, try to shield the child and refuse to rejoin. Each companion has a separate voiced reaction for a child and a toddler. The betrayal stays in that adventure's saves. Stray shots, nearby explosions and other incidental damage do not count.

## Installation help

- **Stuck at the title screen** — If the button says **Enter Britannia** or **Continue adventure**, click it to begin. During loading, the player shows the current step. After 30 seconds without progress, a warning offers **Copy report**. You can keep waiting. If the page itself freezes, the Windows player can show the last step after 60 seconds.
- **Reporting a startup problem** — Paste the copied report into your bug report, or press **Win + R**, enter `%LOCALAPPDATA%\UltimaVII-3DMod`, and attach only `startup.log`. Copy it **before launching again**. The Windows player replaces it on each new session after verifying the installation. Include a screenshot if possible and say whether you clicked **Enter Britannia**. The log records startup steps, timings, Windows and WebView2 versions, graphics details when available, and errors. Nothing is sent automatically. Keep the entire local mod profile private. It contains your saves.
- **Wrong folder or missing file** — Select the installed Black Gate files. A GOG installer download, Serpent Isle directory, DOSBox folder, and saved games are insufficient. Hold **Shift** while launching to choose another location.
- **File does not match** — The launcher checks all 193 required files for the supported release. Use an unmodified installation and verify or repair the original files in GOG if needed. Other releases, translations, and edited data can fail the check.
- **Player does not open** — Confirm the ZIP finished extracting and the three WebView2 DLLs are beside the executable. Install the [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/#download) if missing. The renderer needs WebGL 2 and a working graphics driver. Start the executable directly. Opening `dist/3d.html` in a browser cannot supply the game data.

## Update the mod

Choose **Check for updates** on the title screen in WebGL or DirectX 12. When a new version is available, choose **Update and restart**. The player closes and the updater compares the two versions on GitHub. It downloads only new or changed files, verifies them before installing, removes obsolete mod files and restarts the launcher with your graphics preference. Keep the mod folder writable and wait for the updater to finish.

**Resume an interrupted update** — Close the game and run `Update Ultima VII 3D Mod.exe` again in the same mod folder. The updater saves completed files in `build\update-cache` and checks them against the latest version before reusing them. Even if a newer update has come out, it downloads only missing, changed or damaged files. A partly downloaded file starts over. After a successful installation the updater clears its cached files.

The updater also retries temporary download errors automatically. If GitHub reports a request limit, wait before trying again. If the problem continues, include the full error message in your report.

**Older copies with only a ZIP button or a recurring download error** can use the [latest standalone Windows updater](https://raw.githubusercontent.com/VivekVish/UltimaVII-3DMod/main/Update%20Ultima%20VII%203D%20Mod.exe). Close the game, save the updater beside `Play Ultima VII 3D Mod.exe` and run it once. If your copy has no version stamp, choose **Download mod ZIP** and extract it to a clean folder.

If a local edit would be overwritten, the updater stops. Back up the edit and restore the original file, or extract the full ZIP into a new folder. Saves and your installation path remain in `%LOCALAPPDATA%\UltimaVII-3DMod`. To back them up, close the game and copy that directory. The updater leaves your original game installation and `renderer.txt` alone.

Git users need a clean `main` branch with the official HTTPS origin and Git on the Windows PATH. The updater only fast-forwards and stops if there are local changes or conflicting commits.

## How the game dependency works

The mod ships the 3D renderer, a WebAssembly build of Exult, supplemental resources, and new voice performances. The original `STATIC` files and complete engine preload are excluded. The player reads the selected installation in read-only mode, checks file sizes and SHA-256 digests, builds the missing portion of the preload in memory, and verifies the complete result before opening the game. WebView2 receives it directly from the player. No local web server, account sign-in, or upload of game files is involved. The check establishes that compatible data is present. It cannot verify a store purchase.

WebGL and DirectX 12 play 55 musical cues from your installation with [sampled instruments](dist/first-person/orchestra/CREDITS.md) in 48 kHz stereo. The original MIDI and XMIDI data supply the notes, tempo changes and timing. The player uses acoustic instruments for some custom synthesizer sounds. It prepares the battle and victory cues at the title screen so they can start promptly. Ambience and the separate Exult theme keep their existing recordings. The recordings also serve as a fallback if a score or instrument is unavailable.

The voice indexes use identifiers derived from the game's dialogue, including variable lines such as prices. Characters speak their own lines. Fir narrates the descriptions and stage directions between them. Dialogue advances as you listen and waits for you to choose a reply. Press **Space** to skip ahead or continue if a recording is missing.

You can keep moving and fighting while the Guardian speaks during exploration. His subtitles disappear automatically. Press **N** to reread them in the journal.

## Build and test

The included Windows player and updater are ready to run. To rebuild both, use Windows PowerShell from the repository root. The build uses the .NET Framework C# compiler and downloads a checksum-verified WebView2 SDK.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\launcher\build.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\launcher\multiplayer-test.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\launcher\voice-test.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\launcher\updater-test.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\launcher\history-update-test.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\launcher\checkout-update-test.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\native\launcher-test.ps1 -Launch
. .\native\runtime.ps1
$bun = Get-PlayerRuntime
& $bun test --timeout 60000 ./scripts/multiplayer.test.mjs ./native/ui-multiplayer-test.mjs ./native/ui-multiplayer-dialog-test.mjs ./native/ui-multiplayer-atlas-test.mjs ./native/ui-multiplayer-journal-test.mjs ./native/ui-maps-test.mjs ./native/ui-crew-test.mjs
& $bun --no-env-file --no-install native/main.mjs --test-multiplayer
node --test --test-concurrency=2 native/multiplayer-engine-test.mjs native/guest-*-test.mjs
# Optional live relay check with synthetic messages and voice off
node scripts/check-online-game.mjs
& $bun test --timeout 60000 ./scripts/updates.test.mjs ./native/ui-title-test.mjs
& $bun test --timeout 60000 ./scripts/score-reader.test.mjs ./scripts/music.test.mjs ./native/score-test.mjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\launcher\test.ps1 -GamePath "C:\Program Files\GOG Galaxy\Games\Ultima 7" -Launch -StartupFailures
```

**Test a real update locally.** From a Git checkout, run `history-update-test.ps1` as shown above. It extracts a full ZIP from two commits ago, interrupts the current updater after a few downloads, then starts a fresh process to finish the update to `HEAD`. It checks every tracked file against Git, verifies that completed downloads were reused, and removes the temporary copy. Allow about 4 GB of free space for recent revisions. The test runs offline and never starts the game or reads your saves.

Use `-From HEAD~4` to start four commits back, or pass an older commit ID. Pick a version with a title-screen revision stamp and at least two distinct new or changed files. Add `-Live` to fetch file lists and changed files from GitHub for the same two commits. Both commits must already be published for that option.

The installation tests check complete, missing, and altered files in a temporary copy. The optional `-Launch` test starts the actual 3D scene with a temporary profile. `-StartupFailures` checks the on-screen message and log for a missing interface script, a failed data request, and disabled WebGL. See [rebuilding the engine](scripts/REBUILD.md) for the C++ and WebAssembly build.

## Credits

Ultima VII and its original game content belong to their respective rights holders. This fan project is unaffiliated with Electronic Arts or GOG.

- [Exult](https://exult.info/) 1.12.1 with local engine changes, [source](engine/exult), [license](engine/exult/COPYING), and [browser bridge](web)
- [Three.js](dist/first-person/lib/LICENSE.txt) and [Microsoft WebView2](launcher/third-party/WebView2-LICENSE.txt) with [notices](launcher/third-party/WebView2-NOTICE.txt)
- The Guardian uses Epic Games’ MetaHuman Creator and MetaHuman Animator, with sculpting and lighting in Blender. The facial controls and dental textures use material from [Create Game Characters](https://github.com/creategamecharacters/metahuman-to-glb) under the [MIT license](dist/first-person/atelier/LICENSE-CGC.txt).
- [Characters](dist/first-person/people/CREDITS.md), [materials](dist/first-person/materials/CREDITS.md), [landscapes](dist/first-person/wilds/CREDITS.md), and [book sounds](dist/first-person/sounds/CREDITS.md)
- [Instrument samples](dist/first-person/orchestra/CREDITS.md) from Versilian Studios, Meta and contributors
- Fallback music by JD Harding and Roland recordings and sound effects by Simon Quinn from the [Exult audio packs](https://exult.info/download.html)

