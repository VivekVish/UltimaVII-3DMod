// SPDX-License-Identifier: GPL-2.0-or-later
// The 3D camera observes Exult's loaded chunks. Only the normal event loop
// may start actions or enter usecode. Browser callbacks can run at any yield.
#include <emscripten.h>
#include "actions.h"
#include "actors.h"
#include "animate.h"
#include "barge.h"
#include "cheat.h"
#include "chunks.h"
#include "combat.h"
#include "combat_opts.h"
#include "conversation.h"
#include "dir.h"
#include "effects.h"
#include "exult.h"
#include "frflags.h"
#include "first-person-profiles.h"
#include "first-person-talk.h"
#include "game.h"
#include "gameclk.h"
#include "gamemap.h"
#include "gamewin.h"
#include "Gump_manager.h"
#include "monsters.h"
#include "monstinf.h"
#include "mouse.h"
#include "npcdollinf.h"
#include "npctime.h"
#include "objiter.h"
#include "online.h"
#include "party.h"
#include "paths.h"
#include "ready.h"
#include "schedule.h"
#include "spellbook.h"
#include "theft_status.h"
#include "ucmachine.h"
#include "ucsched.h"
#include "usefuns.h"
#include "vgafile.h"
#include "virstone.h"
#include "weaponinf.h"
#include "Zombie.h"

#include <algorithm>
#include <charconv>
#include <iterator>
#include <set>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

extern int u7_fp_transfer(int, Game_object*, Game_object*, int);
extern void u7_fp_clear_guest_items();
Container_game_object* u7_fp_guest_loot(int);
extern bool u7_fp_can_read_scroll(Actor*, Game_object*, Game_object*);
extern int u7_fp_gear_slot(Game_object*);
extern int u7_fp_place_transfer(Game_object*, const Tile_coord&, bool, bool, Game_object_shared&, int);
extern std::string u7_fp_panels(Game_window*);
extern bool u7_fp_jump_tick(Game_window*);
extern bool u7_fp_jumping();
extern bool u7_fp_over_field();
extern bool u7_fp_follower_hop(Actor*);
extern void u7_fp_jump_clear();
extern std::string u7_fp_jump_state();
extern bool u7_fp_is_sailor(const Game_object*);
extern Tile_coord u7_fp_guest_portal(Actor*, const Tile_coord&, const Tile_coord&);
extern bool u7_fp_file_tick(Game_window*, bool);
bool u7_fp_manual_combat(Actor*);

// Match recall_virtue_stone, including preset destinations and marks
// restored from a save. A destination on either map axis still works.
static bool has_destination(Virtue_stone_object* stone) {
    const auto pos = stone->get_target_pos();
    return pos.tx > 0 || pos.ty > 0;
}

std::string u7_fp_stone_destination(Game_object* item) {
    auto* stone = item->as_virtstone();
    if (!stone || !has_destination(stone)) return {};
    const auto pos = stone->get_target_pos();
    return ",\"destination\":{\"x\":" + std::to_string(pos.tx)
        + ",\"y\":" + std::to_string(pos.ty) + ",\"z\":" + std::to_string(pos.tz)
        + ",\"map\":" + std::to_string(stone->get_target_map()) + '}';
}

// A Dead_body keeps its NPC number in the save, even inside a backpack.
// Keep these appearance fields separate from the container's own identity.
std::string u7_fp_body_appearance(const Game_object* body) {
    const int npc = body->get_live_npc_num();
    if (npc > 0) {
        if (const auto* source = Game_window::get_instance()->get_npc(npc)) {
            auto appearance = ",\"liveNpc\":" + std::to_string(npc)
                + ",\"liveShape\":" + std::to_string(source->get_shapenum());
            // Restoring a body in bed needs the person's height, not
            // the body sprite's height, to recover the pillow position.
            const auto& info = source->get_info();
            if (info.get_shape_class() == Shape_info::human)
                appearance += ",\"liveHeight\":" + std::to_string(info.get_3d_height());
            return appearance;
        }
    }
    return {};
}

namespace {
bool knocked_out(Actor* actor) {
    return actor->is_knocked_out() && !actor->is_in_party() && !actor->is_dead()
        && !actor->is_dying() && !actor->get_flag(Obj_flags::tournament)
        && !actor->in_usecode_control();
}

bool knocked_out_person(Actor* actor) {
    return actor->get_npc_num() > 0 && actor->get_info().get_shape_class() == Shape_info::human
        && knocked_out(actor);
}

bool downed_person(Actor* actor) {
    return (actor->get_framenum() & 15) == Actor::sleep_frame && knocked_out_person(actor);
}
}

// Sleep_schedule stores a sleeper at the south-east corner of a bed.
// Recover the same bed as arch-bed.js for both targeting and getting
// up after a reload. The schedule's bed pointer isn't saved.
Game_object* u7_fp_occupied_bed(Actor* actor) {
    if (!actor || !actor->get_chunk() || (actor->get_framenum() & 15) != Actor::sleep_frame
        || actor->get_info().get_shape_class() != Shape_info::human
        || !(actor->get_flag(Obj_flags::asleep) || actor->get_schedule_type() == Schedule::sleep
            || downed_person(actor)))
        return nullptr;
    auto anchor = actor->get_tile();
    const int shift = std::max(0, 4 - actor->get_info().get_3d_height());
    anchor.tx += shift;
    anchor.ty += shift;
    anchor.fixme();
    Game_object_vector objects;
    Game_object::find_nearby(objects, anchor, c_any_shapenum, 0, 0);
    for (auto* bed : objects) {
        const int shape = bed->get_shapenum(), frame = bed->get_framenum();
        if (shape != 696 && shape != 1011 && shape != 312 && shape != 363) continue;
        const bool open = frame >= 4 && frame <= 16 && !(frame & 1);
        if (bed->get_lift() + (open ? 0 : bed->get_info().get_3d_height()) == anchor.tz) return bed;
    }
    return nullptr;
}

Tile_coord u7_fp_bed_contact(Game_object* target, const Tile_coord& from) {
    auto* bed = u7_fp_occupied_bed(target->as_actor());
    if (!bed) return Tile_coord(-1, -1, 0);
    // The head, torso and feet occupy the three tiles nearest the
    // pillow along the outside row. Bedrolls use the middle instead.
    const int frame = bed->get_framenum();
    const int w = bed->get_info().get_3d_xtiles(frame), d = bed->get_info().get_3d_ytiles(frame);
    auto point = bed->get_tile();
    if (bed->get_shapenum() == 1011 && (frame & 31) == 17) {
        point.tx -= w / 2;
        point.ty -= d / 2;
    } else if (w > d) {
        point.tx -= std::clamp(Tile_coord::delta(from.tx, point.tx), w - 3, w - 1);
    } else {
        point.ty -= std::clamp(Tile_coord::delta(from.ty, point.ty), d - 3, d - 1);
    }
    point.fixme();
    point.tz = target->get_lift() + 1;
    return point;
}

namespace {
constexpr int radius = 52;
bool ready = false;
unsigned world_revision = 0;
unsigned lightning_serial = 0;
int wait_depth = 0;
struct Movement {
    int dx = 0, dy = 0;
    bool run = false, slow = false;
    bool maneuver = false;
    int route_origin = 0;
    double sail_stride = 0;
    bool active() const { return dx || dy; }
};
Movement desired, walking;
bool sprint_limited = false, sprint_danger = false;
struct Helm {
    Game_object_weak vessel;
    unsigned long next_step = 0;
    bool blocked = false;
};
Helm helm;
Game_object_weak boarding_sail;
Game_object_weak descending;
Game_object_weak open_book;
struct Eye {
    bool active = false;
    Tile_coord pos;
    unsigned long next = 0;
    bool vision = false;
};
Eye eye;

Barge_object* sailing_ship(Game_window* window, Actor* avatar) {
    auto* ship = window->get_moving_barge();
    // The landing script clears moving_barge before it lowers the party.
    if (!ship) {
        const auto landing = descending.lock();
        if (landing && Usecode_script::find(landing.get())) ship = landing->as_barge();
    }
    return ship && ship->fp_controls() && ship->contains(avatar) ? ship : nullptr;
}

bool flying_carpet(Barge_object* ship) {
    const auto* controls = ship ? ship->fp_controls() : nullptr;
    return controls && controls->get_shapenum() == 840;
}

bool changing_altitude(Barge_object* ship) {
    return flying_carpet(ship) && Usecode_script::find(ship);
}

void sail(Game_window* window, Barge_object* ship) {
    if (helm.vessel.lock().get() != ship) helm = {ship->weak_from_this()};
    sprint_limited = false;
    if (!desired.active() || !window->main_actor_can_act()) {
        helm.blocked = false;
        return;
    }
    const auto now = Game::get_ticks();
    if (now < helm.next_step) return;
    // Auto-flight holds a fixed heading even at full cruise. Only the
    // last two guided tiles use the slower pace for lining up a landing.
    const int tick = window->get_std_delay();
    const bool flying = flying_carpet(ship);
    // Holding a course mixes axial and diagonal steps. Time each by the
    // distance along that course (one to sqrt(2) tiles), even when a
    // correction holds the bow fixed like a sideways maneuver.
    const bool cruising = !flying && desired.sail_stride >= 1 && desired.sail_stride <= 1.415;
    const int delay = flying && !desired.route_origin
        ? tick * (desired.run ? 2 : 3) / 8
        : tick * (desired.run ? 2 : desired.maneuver && !cruising ? 6 : 4) / 5;
    // A single native step per interval permits precise docking. Get the
    // anchor *after* rotating. The southeast corner changes on a 90° turn.
    ship->stop();
    ship->gather();
    // Backing off or edging alongside a quay requires a fixed heading.
    if (!desired.maneuver) ship->face_direction(Get_direction4(-desired.dy, desired.dx));
    auto dest = ship->get_tile();
    dest.tx = (dest.tx + desired.dx + c_num_tiles) % c_num_tiles;
    dest.ty = (dest.ty + desired.dy + c_num_tiles) % c_num_tiles;
    const int interval = cruising ? static_cast<int>(delay * desired.sail_stride + .5)
                                  : desired.dx && desired.dy ? delay * 14 / 10 : delay;
    helm.next_step = now + std::max(45, interval);
    helm.blocked = !ship->step(dest);
}
constexpr int place_verb = 9; // Only u7_fp_place may queue this action.
constexpr int magic_verb = 10;
constexpr int feed_verb = 11;
constexpr int pick_verb = 12;
constexpr int wager_verb = 14;
struct WagerSource {
    unsigned id, carrier;
    int quantity;
};
int hours_left = 0, wait_reason = 0;
bool waiting_hungry = false;
bool shared_sleep = false;
bool sleeping() { return shared_sleep && hours_left > 0; }
unsigned next_hour = 0;
struct Action {
    Game_object_weak object;
    unsigned id = 0;
    int verb = 0; // 0 use in world, 1–6 transfer, 7 use carried item, 8 give
    int slot = -1;
    bool world = false;
    Tile_coord destination, source;
    Game_object_weak carrier;
    int map = -1;
    unsigned pedestal = 0;
    unsigned tool_target = 0;
    int place_amount = 0, source_shape = -1, source_quantity = 0;
    std::vector<WagerSource> wager;
    int bookmark = -1;
    bool shortcut = false;
    unsigned loot_id = 0;
    unsigned gate_speaker = 0;
};
Action pending;
int take_result = 0, transfer_result = 0, take_excess = 0;
enum KeyResult { NoResult, Opened, NoChange, OutOfReach, MissingKey, NoPicks, FailedPick, MagicLock };
KeyResult key_result = NoResult;
bool classic = false;
bool resume_control = false;
Game_object_weak loot;
Game_object* click_target = nullptr;
// The bucket, Ether Gem and workshop scripts request a target in a later
// event. At that point activate() and its ScriptSelection have returned.
struct DeferredTool {
    Game_object_weak tool, target;
    unsigned started = 0;
} deferred_tool;
// A script waiting for click_on_item is suspended in Get_click. Its
// selection must stay separate from a queued real-time world action.
struct Selection {
    Game_object_weak object;
    Tile_coord tile;
    bool pending = false, resolved = false, ground = false, cancelled = false;
    int spell_function = -1;
};
Selection selection;

constexpr int max_spell_range = 31;
struct TargetReach {
    int range = 10;
    int blackrock = 0;
    int spell = -1;
};
TargetReach target_reach;

// An id is valid for this instance of an object, even when an address is
// recycled after changing maps or unloading a distant chunk. The renderer
// must never keep unloaded objects alive.
struct Handle {
    Game_object_weak object;
    unsigned id = 0;
    unsigned seen = 0;
    int split_hp = 0;
    int poison_loss = 0;
    unsigned fallen_actor = 0;
    unsigned hurt = 0;
};
std::unordered_map<Game_object*, Handle> handles;
unsigned next_id = 0, generation = 0;
unsigned last_fallen_body = 0;

// Only the last confirmed party kill can be shown. Keep the serial
// after its short presentation window so a kill is never rolled twice.
// This state never belongs in an adventure save.
struct KillActor {
    unsigned id;
    int x, y, z, shape, frame, w, d, h, npc, facing;
    bool female, human;
};
struct Outfit {
    int shape[both_hands], frame[both_hands];
};
struct KillAssist {
    KillActor actor;
    Outfit outfit;
    int weapon, shield, ammo;
    bool ranged;
};
struct KillSnapshot {
    unsigned serial = 0, at = 0, body = 0;
    KillActor killer, victim;
    Outfit outfit;
    std::vector<KillAssist> assists;
    int weapon, shield, map, hp;
    bool asleep, downed, ranged, explosive, victory;
} player_kill;

// A lethal hit may transfer inventory, change shape, or even leave no
// body. Match the exact actor in Actor::die, never just a nearby corpse.
struct DeathLink {
    Actor* actor = nullptr;
    unsigned body = 0;
    bool victory = false;
} death_link;

Handle& handle_for(Game_object* obj) {
    auto& handle = handles[obj];
    if (handle.object.expired()) {
        handle = {obj->weak_from_this(), ++next_id};
    }
    handle.seen = generation;
    return handle;
}

unsigned identify(Game_object* obj) { return handle_for(obj).id; }

Game_object_shared resolve(unsigned id) {
    for (const auto& entry : handles)
        if (entry.second.id == id) return entry.second.object.lock();
    return {};
}

bool is_locked(Game_object* item) {
    const auto& info = item->get_info();
    return (info.is_door() && item->get_framenum() % 4 >= 2)
        || (item->as_container() && !item->as_actor() && info.is_container_locked());
}

// 081b returns frame % 4. On the four standard doors, 0273 can
// pick 2, whereas 0667 (Unlock Magic) checks for 3. Key script 0815
// cannot release a 3 even if a key happens to match the quality.
bool magic_door(Game_object* target) {
    switch (target->get_shapenum()) {
    case 270: case 376: case 432: case 433: return target->get_framenum() % 4 == 3;
    default: return false;
    }
}

// Black Gate 0x273 only rolls for these doors and chests. Other locks
// still go through normal interaction, including any scripted responses.
bool accepts_pick(Game_object* target) {
    if (!is_locked(target)) return false;
    switch (target->get_shapenum()) {
    case 522: return target->get_quality() == 0 || target->get_quality() == 255;
    case 270: case 376: case 432: case 433: return target->get_quality() == 0 && !magic_door(target);
    default: return false;
    }
}

// The prompt and the original key action must see the same accessible
// party inventory, including nested bags but excluding locked containers.
Game_object* matching_key(Game_window* window, Game_object* target) {
    // Batlin's dispatch is sealed by script 031e. Its quality identifies
    // the delivery and must never select a key from a companion's pack.
    if (target->get_shapenum() == 798 && target->get_quality() == 1) return nullptr;
    Actor* party[EXULT_PARTY_MAX + 1];
    const int count = window->get_party(party, 1);
    for (int i = 0; i < count; ++i) {
        Game_object_vector keys;
        party[i]->get_objects(keys, 641, target->get_quality(), c_any_framenum);
        for (auto* key : keys)
            if (!key->inside_locked()) return key;
    }
    return u7_fp_shared_find(641,target->get_quality(),c_any_framenum);
}

int carried_picks(Actor* avatar, Game_object** first = nullptr) {
    Game_object_vector items;
    avatar->get_objects(items, 627, c_any_qual, c_any_framenum);
    int total = 0;
    for (auto* item : items) {
        if (item->inside_locked()) continue;
        if (first && !total) *first = item;
        total += item->get_quantity();
    }
    return total;
}

// Like Exult's Try Keys action, supply one exact click to the original
// script. Restore any prior intercept even if this script ignores it.
class ScriptSelection {
    Usecode_machine* machine;
    Game_object* item = nullptr;
    Tile_coord* tile = nullptr;
public:
    ScriptSelection(Usecode_machine* owner, Game_object* target) : machine(owner) {
        machine->save_intercept(item, tile);
        machine->intercept_click_on_item(target);
    }
    ScriptSelection(Usecode_machine* owner, const Tile_coord& target) : machine(owner) {
        machine->save_intercept(item, tile);
        machine->intercept_click_on_tile(new Tile_coord(target));
    }
    ~ScriptSelection() { machine->restore_intercept(item, tile); }
};

bool visible(Game_object* obj, Actor* avatar) {
    if (obj == avatar || !obj->is_findable() || obj->is_invalid()) return false;
    auto* actor = obj->as_actor();
    return !actor || (!actor->get_flag(Obj_flags::bg_dont_render)
        && (!actor->get_flag(Obj_flags::invisible) || actor->is_in_party()));
}

bool gumps_open(Game_window* window) {
    auto* manager = window->get_gump_man();
    return manager->gump_mode() || manager->modal_gump_mode();
}

bool locked(Game_window* window) {
    auto* actor = window->get_main_actor();
    return !ready || wait_depth || gumps_open(window)
        || !window->main_actor_can_act_charmed() || actor->in_usecode_control()
        || actor->get_flag(Obj_flags::bg_dont_render);
}

// The camera chooses one handle. Keep it weak through the windup, then
// check the actual occupants, equipment and obstructions at contact.
struct Strike {
    Game_object_weak target;
    unsigned id = 0, start = 0;
    int duration = 0, impact = 0, result = 0, resisted = 0, shape = -1, heading = -1;
    int resisted_type = -1;
    bool queued = false, winding = false, heavy = false, force = false, aimed = false, counter = false;
    int remaining() const {
        const unsigned elapsed = Game::get_ticks() - start;
        return elapsed < unsigned(duration) ? duration - int(elapsed) : 0;
    }
} strike;
int swing_serial = 0, block_serial = 0;
int guard_dir = -1;
int combat_level = 1;
struct GeneratorCharge {
    unsigned last = 0, remaining = 0, period = 0;
} generator;
// Only count time in the active world. Never convert a system sleep, a
// loading screen, accelerated wait or a cutscene into a burst of mana.
struct ManaRecovery {
    unsigned last = 0, elapsed = 0, interval = 0;
    int mana = 0;
    bool tick(unsigned now, int current, int maximum, int level) {
        const unsigned period = level == 0 ? 8000 : level == 1 ? 14000 : 0;
        if (!period || current < 0 || current >= maximum) {
            *this = {};
            return false;
        }
        const unsigned dt = now - last;
        last = now;
        if (period != interval || current < mana) elapsed = 0;
        else if (dt <= 1000) elapsed += dt;
        mana = current;
        interval = period;
        if (elapsed < period) return false;
        elapsed -= period;
        if (++mana >= maximum) *this = {};
        return true;
    }
} recovery;
int fire_direction = -1;
unsigned fire_time = 0;
std::unordered_map<int,unsigned> last_wound;
std::unordered_map<int,unsigned> last_burn;
Game_object* manual_target = nullptr;
struct WeaponHit {
    Game_object* from;
    Game_object* to;
    bool ranged, explosive;
} weapon_hit{};

struct Defence {
    static constexpr unsigned window = 300, recovery = 680, opening = 1300;
    unsigned raised = 0, last = 0;
    bool started = false, timed = false;
    int serial = 0;
    Game_object_weak foe;

    int left() const {
        const auto elapsed = Game::get_ticks() - last;
        return elapsed < opening && !foe.expired() ? int(opening - elapsed) : 0;
    }
    void lower() {
        timed = false;
        foe.reset();
    }
} defence;

const Weapon_info* equipped(Actor* avatar, int& shape) {
    int damage;
    Game_object* item;
    return avatar->get_weapon(damage, shape, item);
}

int shield(Actor* avatar) {
    auto* item = avatar->get_readied(rhand);
    // A helmet stored in this hand is still a helmet. Use the same
    // off-hand test as Equip for the first-person model and guard bonus.
    return item && item->get_info().get_armor_info() && u7_fp_gear_slot(item) == rhand
        ? item->get_shapenum() : 0;
}

bool enemy(Actor* actor, Actor* avatar) {
    if (!actor || actor == avatar || actor->is_in_party() || actor->is_dead()) return false;
    if (actor->get_flag(Obj_flags::defended_child)) return true;
    // Robin, Battles and Leavell already have hostile alignments when
    // asking for passage. Their boat dialogue (0486) puts all three in
    // combat. Until then they can be questioned like the other witnesses.
    const int npc = actor->get_npc_num();
    if (!classic && npc >= 134 && npc <= 136 && Game::get_game_type() == BLACK_GATE
        && actor->get_schedule_type() != Schedule::combat) return false;
    if (Combat_schedule::is_enemy(avatar->get_effective_alignment(),
            actor->get_effective_alignment())) return true;
    // A neutral actor can become an aggressor before its alignment changes.
    auto* victim = actor->get_target();
    return actor->get_schedule_type() == Schedule::combat && victim &&
        (victim == avatar || (victim->as_actor() && victim->as_actor()->is_in_party()));
}

// Ordinary monsters can stay alive and solid below zero HP for minutes.
// Only a settled knockout qualifies, never a sleep spell, a death frame,
// a companion or a scripted surrender.
bool downed_monster(Actor* actor) {
    if (!actor->is_monster() || actor->get_npc_num() >= 0
        || !actor->get_flag(Obj_flags::asleep) || !knocked_out(actor)) return false;
    const int frame = actor->get_framenum();
    if ((frame & 15) == Actor::sleep_frame) return true;
    // Actor::change_frame substitutes standing when the sleep sprite is
    // empty (e.g. Black Gate bats). Check the same facing and shape file.
    if ((frame & 15) != Actor::standing) return false;
    const ShapeID sleep(actor->get_shapenum(), (frame & 48) | Actor::sleep_frame, actor->get_shapefile());
    const auto* sprite = sleep.get_shape();
    return !sprite || sprite->is_empty();
}

bool can_fight(Game_window* window) {
    return !classic && !eye.active && !u7_fp_jumping() && !Combat::is_paused()
        && !window->get_moving_barge() && !window->main_actor_dont_move()
        && window->main_actor_can_act() && !window->is_dragging()
        && loot.expired() && open_book.expired() && !u7_fp_is_sailor(boarding_sail.lock().get());
}

bool guarding() {
    // The last part of recovery can flow into guard, but cannot start
    // another strike. A committed heavy attack has a longer vulnerable gap.
    return guard_dir >= 0 && !strike.queued && !strike.winding && strike.remaining() <= 165;
}

bool covers(Actor* from, Actor* to) {
    if (!guarding() || !u7_fp_manual_combat(to) || !from || from == to
        || !from->get_chunk() || from->get_map() != to->get_map()
        || !can_fight(Game_window::get_instance())) return false;
    const int arc = (to->get_direction(from) - guard_dir + 8) % 8;
    return arc <= 1 || arc >= 7;
}

void disengage() {
    guard_dir = -1;
    defence.lower();
    if (strike.winding) strike.result = -5;
    strike.winding = strike.queued = false;
    strike.target.reset();
}

// This is the same distinction as Game_window::double_clicked in combat.
// Usable unlocked doors, open containers, corpses and party stay interactive.
bool combat_object(Game_object* object) {
    if (auto* actor = object->as_actor()) return !actor->is_in_party();
    const auto& info = object->get_info();
    return !info.is_body_shape() && !(info.is_door() && object->get_framenum() % 4 < 2)
        && !(info.get_shape_class() == Shape_info::container && !info.is_container_locked());
}

Game_object_shared strike_target(Game_window* window, Actor* avatar) {
    auto keep = strike.target.lock();
    auto* target = keep.get();
    if (!target || keep != resolve(strike.id) || target == avatar || target->get_owner()
        || !target->get_chunk() || target->get_map() != avatar->get_map()
        || !visible(target, avatar) || target->get_lift() >= window->get_render_skip_lift()
        || !combat_object(target)) return {};
    auto* actor = target->as_actor();
    if ((actor && actor->is_dead()) || (!strike.force && !enemy(actor, avatar))) return {};
    return keep;
}

bool ranged_attack(const Weapon_info* weapon, int distance) {
    return weapon && (weapon->get_uses() == Weapon_info::ranged || distance > weapon->get_range());
}

bool clear_strike(Actor* avatar, Game_object* target, bool ranged, const Tile_coord& contact) {
    if (contact.tx >= 0) {
        // As in is_straight_path, skip the two participants' own
        // collision volumes, including the sleeper's original tile.
        Zombie path;
        path.NewPath(avatar->get_center_tile(), contact, nullptr);
        Tile_coord t;
        bool done;
        while (path.GetNextStep(t, done)) {
            if (!avatar->blocks(t) && !target->blocks(t) && avatar->get_map()->is_tile_occupied(t))
                return false;
        }
        return true;
    }
    if (Fast_pathfinder_client::is_straight_path(avatar, target)) return true;
    // With matching south-east anchors on one axis, Get_closest_edge can
    // aim across the entire width of a large monster. That ray may cross
    // a companion beside the Avatar even when the monster is directly ahead.
    if (ranged || !target->as_actor() || avatar->get_lift() != target->get_lift())
        return false;
    const auto body = target->get_block();
    const auto here = avatar->get_tile();
    if ((body.w == 1 && body.d == 1) || target->blocks(here)) return false;
    // Test the adjacent tile directly. When the monster sidesteps, distance()
    // may measure to the far edge too. A shared face leaves no intervening
    // tile and excludes diagonal corners. Weapon reach is still checked first.
    for (int dir = 0; dir < 8; dir += 2) {
        const auto tile = here.get_neighbor(dir);
        if (!target->blocks(tile)) continue;
        // find_blocking only searches the tile's chunk. The monster's
        // anchor can be in the next chunk while its body occupies this one.
        const auto* blocker = Game_object::find_blocking(tile);
        return !blocker || blocker == target;
    }
    return false;
}

int resolve_strike(Game_window* window, Actor* avatar) {
    if (!strike.id) return -1;
    const auto keep = strike_target(window, avatar);
    auto* target = keep.get();
    if (!target || !window->in_combat()) return -5;
    int shape;
    const auto* info = equipped(avatar, shape);
    if (shape != strike.shape) return -5;
    const auto contact = u7_fp_bed_contact(target, avatar->get_tile());
    const int distance = contact.tx >= 0 ? avatar->distance(contact) : avatar->distance(target);
    const int direction = contact.tx >= 0 ? avatar->get_direction(contact) : avatar->get_direction(target);
    if (distance > avatar->get_effective_range(info)) return -2;
    // The opponent can run across the player during the windup. Keep the
    // stroke in the initial forward arc instead of snapping round after it.
    if (strike.heading >= 0 && distance && target->as_actor()) {
        const int delta = (direction - strike.heading + 8) % 8;
        if (delta > 1 && delta < 7) return -1;
    }
    const bool ranged = ranged_attack(info, distance);
    if (!clear_strike(avatar, target, ranged, contact)) return -3;
    // A thrown sidearm leaves the hand and can be lost. Only release it
    // when the player deliberately aims. A step backwards during windup
    // should otherwise turn a close swing into a miss.
    if (ranged && !strike.aimed && info->get_uses() != Weapon_info::ranged) return -6;
    if (info) {
        Game_object* ammo = nullptr;
        if (avatar->get_weapon_ammo(shape, info->get_ammo_consumed(), info->get_projectile(),
                ranged, &ammo) && !ammo && !avatar->ready_ammo()) return -4;
    }
    if (!avatar->is_moving())
        avatar->change_frame(avatar->get_dir_framenum(direction, Actor::standing));
    // A heavy stroke applies only to this direct hit. A projectile keeps
    // its attack roll in Exult's effect queue and can never buff a later hit.
    if (ranged) strike.counter = false;
    manual_target = target;
    const bool hit = Combat_schedule::attack_target(avatar, target, contact, shape, true);
    manual_target = nullptr;
    if (hit && !ranged && strike.resisted) return strike.resisted;
    return hit ? (ranged ? 2 : 1) : -1;
}

void strike_tick(Game_window* window, Actor* avatar) {
    if (!strike.queued && !strike.winding && guard_dir < 0) return;
    if (!can_fight(window)) { disengage(); return; }
    if (strike.queued) {
        // Enter combat before impact, so even the first out-of-range
        // attempt shows feedback. Sheathing now cancels the windup.
        if (const auto target = strike_target(window, avatar)) {
            if (!window->in_combat()) window->toggle_combat();
            avatar->set_target(target.get());
        }
        const auto* info = equipped(avatar, strike.shape);
        const int dex = std::clamp(avatar->get_effective_prop(Actor::dexterity), 0, 30);
        strike.queued = false;
        strike.winding = true;
        strike.start = Game::get_ticks();
        strike.impact = strike.counter ? 105 : strike.heavy ? 340 : 145;
        strike.duration = strike.counter ? 505 - dex * 5 : strike.heavy ? 1040 - dex * 8 : 660 - dex * 7;
        ++swing_serial;
        if (info && info->get_sfx() >= 0)
            Object_sfx::Play(avatar, info->get_sfx(), strike.impact / 2);
    }
    if (strike.winding && Game::get_ticks() - strike.start >= unsigned(strike.impact)) {
        strike.winding = false; // Usecode can suspend this tick during the strike.
        const int serial = swing_serial, result = resolve_strike(window, avatar);
        if (serial == swing_serial) strike.result = result;
    }
}

// Full snapshots contain several thousand tiles. Reuse the output buffer
// and append integers directly to avoid repeated stream allocations.
std::string state;
void number(int value) {
    char buffer[16];
    auto end = std::to_chars(buffer, buffer + sizeof(buffer), value).ptr;
    state.append(buffer, end);
}

void field(const char* name, int value) {
    state += ",\"";
    state += name;
    state += "\":";
    number(value);
}

Outfit outfit_of(Actor* actor) {
    Outfit outfit;
    for (int slot = 0; slot < both_hands; ++slot) {
        const auto* item = actor->get_readied(slot);
        outfit.shape[slot] = item ? item->get_shapenum() : 0;
        outfit.frame[slot] = item ? item->get_framenum() : 0;
    }
    return outfit;
}

void append_outfit(const Outfit& outfit) {
    for (bool frames : {false, true}) {
        state += frames ? ",\"outfitFrames\":[" : ",\"outfit\":[";
        for (int slot = 0; slot < both_hands; ++slot) {
            if (slot) state += ',';
            number(frames ? outfit.frame[slot] : outfit.shape[slot]);
        }
        state += ']';
    }
}

void append_kill_actor(const KillActor& a) {
    field("id", a.id);
    field("npc", a.npc);
    field("shape", a.shape);
    field("frame", a.frame);
    field("x", a.x);
    field("y", a.y);
    field("z", a.z);
    field("w", a.w);
    field("d", a.d);
    field("h", a.h);
    field("facing", a.facing);
    field("female", a.female);
    field("human", a.human);
}

void append_fighter(const KillActor& actor, const Outfit& outfit, int weapon, int guard, bool ranged) {
    append_kill_actor(actor);
    field("weapon", weapon);
    field("shield", guard);
    field("ranged", ranged);
    field("headgear", outfit.shape[head]);
    append_outfit(outfit);
}

void append_kill(int map) {
    const auto& k = player_kill;
    field("killSerial", k.serial);
    if (!k.serial || map != k.map) return;
    const unsigned age = Game::get_ticks() - k.at;
    if (age > 1500) return;
    state += ",\"kill\":{\"serial\":";
    number(k.serial);
    field("age", age);
    field("weapon", k.weapon);
    field("shield", k.shield);
    field("ranged", k.ranged);
    field("explosive", k.explosive);
    field("body", k.body);
    field("victory", k.victory);
    if (k.victory && !k.assists.empty()) {
        state += ",\"assists\":[";
        for (size_t i = 0; i < k.assists.size(); ++i) {
            if (i) state += ',';
            const auto& ally = k.assists[i];
            state += "{\"actor\":1,\"party\":1";
            append_fighter(ally.actor, ally.outfit, ally.weapon, ally.shield, ally.ranged);
            field("ammo", ally.ammo);
            state += '}';
        }
        state += ']';
    }
    state += ",\"killer\":{\"actor\":1,\"party\":1";
    append_fighter(k.killer, k.outfit, k.weapon, k.shield, k.ranged);
    state += "},\"victim\":{\"actor\":1,\"hostile\":1";
    append_kill_actor(k.victim);
    field("hp", k.hp);
    if (k.asleep) field("asleep", 1);
    if (k.downed) field("downed", 1);
    state += "}}";
}

// The HUD can switch between a lock and the Avatar's own opponent.
// Both views need the same cumulative transfer across snapshot reads.
void append_identity(Game_object* obj) {
    const auto& handle = handle_for(obj);
    number(handle.id);
    if (handle.split_hp) field("splitHp", handle.split_hp);
    if (handle.fallen_actor) field("fallenActor", handle.fallen_actor);
}

void append_string(const std::string& name) {
    state += '"';
    for (unsigned char c : name) {
        if (c == '"' || c == '\\') state += '\\';
        // Original game text is single-byte, not UTF-8.
        if (c >= 128) {
            constexpr char hex[] = "0123456789abcdef";
            state += "\\u00";
            state += hex[c >> 4];
            state += hex[c & 15];
        } else if (c >= 32) state += c;
    }
    state += '"';
}

void append_name(const std::string& name) {
    state += ",\"name\":";
    append_string(name);
}

} // namespace

// The schedule stores its *next* decision while an action plays. Read the
// live objects and the action already in progress, never run the decision
// or take ownership of a prop. No private schedule state goes into saves.
struct U7_work_view {
    Actor* actor;
    const Tile_coord& origin;

    // A path or a face action often precedes a hand-off. Let the worker
    // aim for its real destination in advance. A second hand-off in the
    // same sequence (shears or wool) becomes current after the first.
    static const Pickup_actor_action* transfer(const Actor_action* action) {
        if (auto* group = dynamic_cast<const Sequence_actor_action*>(action)) {
            for (int i = group->index; group->actions[i]; ++i)
                if (auto* next = transfer(group->actions[i])) return next;
        }
        return dynamic_cast<const Pickup_actor_action*>(action);
    }

    void position(const char* key, const Tile_coord& p) const {
        state += ",\"";
        state += key;
        state += "\":{\"x\":";
        number(origin.tx + Tile_coord::delta(origin.tx, p.tx));
        field("y", origin.ty + Tile_coord::delta(origin.ty, p.ty));
        field("z", p.tz);
        state += '}';
    }

    void item(const char* key, Game_object* obj, const Pickup_actor_action* action = nullptr) const {
        if (!obj) return;
        const bool held = obj->get_owner() == actor;
        if (!held && (obj->get_owner() || !obj->get_chunk() || obj->get_map() != actor->get_map()
            || !visible(obj, actor))) return;
        const auto p = held ? actor->get_tile() : obj->get_tile();
        if (origin.distance_2d(p) > radius) return;
        const auto& info = obj->get_info();
        const int frame = obj->get_framenum();
        state += ",\"";
        state += key;
        state += "\":{\"id\":";
        number(identify(obj));
        field("x", origin.tx + Tile_coord::delta(origin.tx, p.tx));
        field("y", origin.ty + Tile_coord::delta(origin.ty, p.ty));
        field("z", p.tz);
        field("shape", obj->get_shapenum());
        field("frame", frame);
        field("w", info.get_3d_xtiles(frame));
        field("d", info.get_3d_ytiles(frame));
        field("h", info.get_3d_height());
        append_name(obj->get_name());
        if (held) field("held", 1);
        if (action) {
            field("pickup", action->pickup);
            field("step", action->cnt);
            position("to", action->objpos);
        }
        state += '}';
    }

    void item(const char* key, const Game_object_weak& obj) const {
        item(key, obj.lock().get());
    }

    static void begin(const char* phase) {
        state += ",\"work\":{\"phase\":";
        append_string(phase);
    }

    void bake(const Bake_schedule& s) const {
        using B = Bake_schedule;
        const auto* action = transfer(actor->get_action());
        const auto prop = action ? action->obj.lock() : nullptr;
        const char* phase = "search";
        switch (s.state) {
        case B::to_flour: break;
        case B::get_flour: phase = "toFlour"; break;
        case B::to_table:
            if ((actor->get_framenum() & 15) == Actor::bow_frame) phase = "scoop";
            break;
        case B::make_dough: phase = "toTable"; break;
        case B::remove_from_oven:
            // On a reload the oven can already have a batch of its own.
            if (!s.dough.expired()) phase = "knead";
            break;
        case B::display_wares: phase = "unload"; break;
        case B::clear_display: case B::remove_food: phase = "clear"; break;
        case B::get_dough: if (prop) phase = "display"; break;
        case B::put_in_oven: phase = "pickup"; break;
        case B::find_leftovers: if (prop) phase = "load"; break;
        }
        begin(phase);
        item("bag", s.flourbag);
        item("table", s.worktable);
        item("dough", s.dough);
        item("oven", s.oven);
        // Exult releases its weak reference before the walk to the counter.
        if (s.state == B::get_dough && prop) item("batch", prop.get());
        else item("batch", s.dough_in_oven);
        item("counter", s.displaytable);
        item("transfer", prop.get(), action);
        state += '}';
    }

    void sew(const Sew_schedule& s) const {
        using S = Sew_schedule;
        const auto* action = transfer(actor->get_action());
        const auto prop = action ? action->obj.lock() : nullptr;
        const char* phase = "search";
        switch (s.state) {
        case S::get_wool: break;
        case S::sit_at_wheel: phase = "wool"; break;
        case S::spin_wool: phase = "sit"; break;
        case S::get_thread: phase = "spin"; break;
        case S::weave_cloth: phase = "takeThread"; break;
        case S::get_cloth: phase = "weave"; break;
        case S::to_work_table: phase = "takeCloth"; break;
        case S::set_to_sew: phase = "toTable"; break;
        case S::sew_clothes: case S::get_clothes: phase = "sew"; break;
        case S::display_clothes: phase = "takeClothes"; break;
        case S::done: phase = "display"; break;
        }
        begin(phase);
        if (s.state == S::sew_clothes || s.state == S::get_clothes)
            field("cuts", s.sew_clothes_cnt);
        item("bale", s.bale);
        item("wheel", s.spinwheel);
        item("chair", s.chair);
        item("thread", s.spindle);
        item("loom", s.loom);
        if (s.state == S::done && prop) item("cloth", prop.get());
        else item("cloth", s.cloth);
        item("table", s.work_table);
        item("counter", s.wares_table);
        auto* shears = actor->get_readied(lhand);
        if (shears && shears->get_shapenum() == 698) item("shears", shears);
        else if (prop && prop->get_shapenum() == 698) item("shears", prop.get());
        item("transfer", prop.get(), action);
        state += '}';
    }

    void lab(const Lab_schedule& s) const {
        using L = Lab_schedule;
        const bool bottle = s.state == L::start && dynamic_cast<const Frames_actor_action*>(actor->get_action());
        const char* phase = "search";
        if (bottle) phase = "bottle";
        else if (s.state == L::use_potion) phase = "potion";
        else if (s.state == L::read_book) phase = "sit";
        else if (s.state == L::stand_up) phase = "read";
        else if ((actor->get_framenum() & 15) == Actor::bow_frame) phase = "stir";
        else if (s.state == L::use_cauldron) phase = "cauldron";
        begin(phase);
        item("cauldron", s.cauldron);
        item("chair", s.chair);
        item("book", s.book);
        if (bottle || s.state == L::use_potion) position("spot", s.spot_on_table);
        state += '}';
    }

    void farm(const Farmer_schedule& s) const {
        using F = Farmer_schedule;
        begin(s.state == F::crop_attacked ? "cut" : s.state == F::attack_crop ? "toCrop" : "search");
        item("crop", s.crop);
        item("tool", s.tool);
        state += '}';
    }

    void append() const {
        auto* job = actor->get_schedule();
        switch (actor->get_schedule_type()) {
        case Schedule::bake: if (auto* s = dynamic_cast<const Bake_schedule*>(job)) bake(*s); break;
        case Schedule::sew: if (auto* s = dynamic_cast<const Sew_schedule*>(job)) sew(*s); break;
        case Schedule::lab: if (auto* s = dynamic_cast<const Lab_schedule*>(job)) lab(*s); break;
        case Schedule::farm: if (auto* s = dynamic_cast<const Farmer_schedule*>(job)) farm(*s); break;
        }
    }
};

namespace {

bool work_item(const Game_object* obj, int shape) {
    switch (shape) {
    case 658: case 653: case 654: case 851: case 698: case 249: case 738: case 340:
        return true;
    case 377: return obj->get_framenum() <= 6;
    case 863: {
        const int f = obj->get_framenum();
        return f == 0 || f == 13 || f == 14;
    }
    default: return false;
    }
}

// Actor::reduce_health normally puts a defeated opponent to sleep at
// zero. Constructs like the stone harpie reject that flag and continue
// attacking until Actor::is_dying(). Count those remaining hits for
// targeting and the HUD only. Never change the actor's actual health.
int combat_reserve(Actor* actor) {
    if (actor->is_in_party() || actor->is_dead()) return 0;
    // Hook's 01fa only runs on death, not on knockout. Keep his final
    // points visible and targetable until Exult fires the death event.
    if (actor->get_npc_num() == 291 && actor->get_shapenum() == 506
        && Game::get_game_type() == BLACK_GATE && actor->get_map_num() == 0) {
        const auto tile = actor->get_tile();
        if (tile.tx >= 2584 && tile.tx < 2616 && tile.ty >= 2580 && tile.ty < 2624)
            return actor->get_property(Actor::strength) / 3 + 1;
    }
    if (actor->get_flag(Obj_flags::asleep)) return 0;
    const auto* info = actor->get_info().get_monster_info_safe();
    if (info->sleep_safe() || info->power_safe()
        || actor->check_gear_powers(Frame_flags::power_safe | Frame_flags::sleep_safe))
        return actor->get_property(Actor::strength) / 3 + 1;
    return 0;
}

// Combat schedules can pursue or switch targets while the camera looks
// elsewhere. Report only the Avatar's actual target in the loaded scene.
void append_opponent(Actor* avatar, int skip_lift) {
    auto* target = avatar->get_target();
    if (!target || !target->get_chunk() || target->get_map() != avatar->get_map()
        || !visible(target, avatar) || target->get_lift() >= skip_lift
        || avatar->distance(target) > radius) return;
    const auto from = avatar->get_tile();
    const auto contact = u7_fp_bed_contact(target, from);
    const auto to = contact.tx >= 0 ? contact : target->get_center_tile();
    state += ",\"opponent\":{\"id\":";
    append_identity(target);
    append_name(target->get_name());
    field("dx", Tile_coord::delta(from.tx, to.tx));
    field("dy", Tile_coord::delta(from.ty, to.ty));
    if (auto* actor = target->as_actor()) {
        const int reserve = enemy(actor, avatar) ? combat_reserve(actor) : 0;
        field("hp", actor->get_property(Actor::health) + reserve);
        field("maxHp", actor->get_property(Actor::strength) + reserve);
    }
    state += '}';
}

// Read the actual equipment after scripts, swaps and restores as well
// as inventory edits. Two wearables can share a shape but differ in
// appearance by frame. Keep Exult's physical slots in both arrays.
void append_outfit(Actor* actor) {
    append_outfit(outfit_of(actor));
}

// In the renderer's bulk survey, plain scenery needs only its name in
// the JSON list. Its position there preserves iterator order alongside
// actors, doors, items and other objects with variable fields.
std::vector<int> scene_props;

// The actor exists only for this session. Its attributes and gear are
// saved under the guest's identity, outside npc.dat and the monster list.
class Guest_actor final : public Main_actor {
public:
    explicit Guest_actor(int shape) : Main_actor("Traveller", shape) {}
    void move(int x, int y, int z, int map = -1) override { Actor::move(x, y, z, map); }
    void handle_event(unsigned long t, uintptr user) override {
        if (get_action()) {
            U7_guest_scope scope(this);
            Main_actor::handle_event(t, user);
        }
    }
    void activate(int) override {}
    void die(Game_object*) override { set_property(health, 0); }
};
static bool needs_food(Actor* actor) {
    return !actor->get_info().does_not_eat() && !actor->check_gear_powers(Frame_flags::doesnt_eat);
}

static void recover_mana(Game_window* window, Actor* avatar, ManaRecovery& recovery) {
    if (combat_level == 2 || classic || hours_left || eye.active || wait_depth
        || window->is_online() || window->get_moving_barge() || Combat::is_paused()
        || window->is_time_stopped() || !window->have_focus() || locked(window)
        || !loot.expired() || !open_book.expired() || avatar->is_dead()
        || avatar->get_property(Actor::health) <= 0 || avatar->get_flag(Obj_flags::freeze)
        || avatar->get_flag(Obj_flags::poisoned) || avatar->get_flag(Obj_flags::no_spell_casting)
        || (avatar->get_property(Actor::food_level) <= 9 && needs_food(avatar))
        || window->get_effects()->get_weather() == 3) {
        recovery = {};
        return;
    }
    const int mana = avatar->get_property(Actor::mana);
    if (recovery.tick(Game::get_ticks(), mana, avatar->get_property(Actor::magic), combat_level))
        avatar->set_property(Actor::mana, mana + 1);
}

struct Guest_request {
    int serial = 0, verb = 0;
    unsigned id = 0;
    int arg = -1, x = 0, y = 0, z = 0;
};
struct Guest {
    std::shared_ptr<Guest_actor> actor;
    std::string name, identity, next_identity;
    // NPCs waiting for a safe moment to rejoin. These move with the
    // player's profile when the temporary guest actor goes away.
    std::set<int> pending_followers;
    Game_object_weak container, book;
    Guest_request request;
    ManaRecovery mana;
    int ack = 0, result = 0;
    bool retire = false;
    int heading = -1, facing = 4;
    bool connected = false, running = false, left = false, maneuver = false;
    unsigned received = 0, step = 0, attack = 0, respawn = 0, target = 0;
    int action = 0;
    void dismount() {
        if (!actor || !actor->get_chunk()) return;
        auto* ship = Game_window::get_instance()->get_moving_barge();
        // Keep the actor and its entire pack intact while riding aboard.
        actor->set_action(nullptr);
        Game_object_shared keep;
        actor->remove_this(&keep);
        // A barge keeps its own shared references to deck occupants.
        // Drop the guest here so the next step cannot put it back.
        if (ship && ship->contains(actor.get())) ship->gather();
    }
    void detach() {
        dismount();
        actor.reset();
        container.reset();
        book.reset();
        request = {};
        mana = {};
        retire = false;
        ack = result = action = 0;
    }
};
Guest guests[4];
// Only the host resolves a destination. Bind each passage to its traveller
// and either a specific player or a specific stop of a parked vehicle.
constexpr int vehicle_destination = -1;
struct Player_gate {
    int target = 0, phase = 0, map = 0;
    unsigned serial = 0, traveler = 0, destination = 0, since = 0;
    Tile_coord pos{};
    bool opening() const { return phase == 1; }
};
Player_gate gates[4];
unsigned gate_serial = 0;

bool opening_gate() {
    for (const auto& gate : gates) if (gate.opening()) return true;
    return false;
}

Actor* player_at(Game_window* window, int slot) {
    if (!slot) return window->get_npc(0);
    const auto& g = guests[slot];
    return g.connected && !g.retire ? g.actor.get() : nullptr;
}

Barge_object* mount(int slot);
void append_vehicles(Game_window* window);
void append_players(Game_window* window, Barge_object* ship) {
    if (!u7_fp_cooperative()) return;
    append_vehicles(window);
    state += ",\"players\":[";
    bool comma = false;
    for (int slot = 0; slot <= 3; ++slot) {
        auto* actor = player_at(window, slot);
        if (!actor || actor->is_dead() || actor->get_property(Actor::health) <= 0) continue;
        auto* aboard = mount(slot);
        const bool riding = aboard || (ship && ship->contains(actor));
        auto* marker = actor;
        auto* chunk = marker->get_chunk();
        if (!chunk) continue;
        if (comma) state += ',';
        comma = true;
        const auto pos = marker->get_tile();
        const int tx = marker->get_tx(), ty = marker->get_ty();
        state += "{\"slot\":";
        number(slot);
        field("id", identify(actor));
        if (riding) field("aboard", 1);
        if (aboard) field("vehicle", identify(aboard));
        field("x", pos.tx);
        field("y", pos.ty);
        field("z", pos.tz);
        field("map", marker->get_map_num());
        field("dungeon", !riding && chunk->has_dungeon() && chunk->is_dungeon(tx, ty));
        field("inside", !riding && chunk->is_roof(tx, ty, pos.tz) < 31);
        state += '}';
    }
    state += ']';
}

void append_gates() {
    bool first = true;
    const unsigned now = Game::get_ticks();
    for (int slot = 0; slot <= 3; ++slot) {
        const auto& gate = gates[slot];
        if (!gate.phase) continue;
        state += first ? ",\"moongates\":[" : ",";
        first = false;
        state += "{\"slot\":";
        number(slot);
        field("target", gate.target);
        if (gate.target == vehicle_destination) field("vehicle",gate.destination);
        field("serial", gate.serial);
        field("phase", gate.phase);
        field("ms", now - gate.since);
        field("map", gate.map);
        field("x", gate.pos.tx);
        field("y", gate.pos.ty);
        field("z", gate.pos.tz);
        state += '}';
    }
    if (!first) state += ']';
}

constexpr int guest_weapon = 599;
int guest_interact(Game_window*, Guest&, const Guest_request&);
int guest_weapon_shape(Actor* actor) {
    int shape = -1;
    equipped(actor, shape);
    return shape > 0 ? shape : guest_weapon;
}

// The 2D viewport only scrolls with the Avatar. Page in the scenery and
// collision data at each other player's viewpoint during an engine tick,
// never inside a snapshot read. The survey plus one chunk of margin fits
// in less than one superchunk width, so its corners cover every overlap.
void load_guest_area(Game_map* map, const Tile_coord& pos) {
    constexpr int reach = radius + c_tiles_per_chunk;
    static_assert(2 * reach < c_tiles_per_schunk);
    for (int y : {-reach, reach})
        for (int x : {-reach, reach})
            map->ensure_chunk_read((pos.tx + c_num_tiles + x) % c_num_tiles / c_tiles_per_chunk,
                (pos.ty + c_num_tiles + y) % c_num_tiles / c_tiles_per_chunk);
    map->get_chunk(pos.tx / c_tiles_per_chunk, pos.ty / c_tiles_per_chunk)->setup_cache();
}

bool in_guest_view(Game_object* object) {
    for (const auto& g : guests) {
        if (g.actor.get() == object) return true; // Keep identity while sailing, too.
        if (g.actor && g.actor->get_chunk() && object->get_chunk() && g.actor->get_map() == object->get_map()
            && g.actor->get_tile().distance_2d(object->get_tile()) <= radius) return true;
    }
    return false;
}

bool guest_locked(Game_window* window, Actor* host) {
    return locked(window) || classic || eye.active || hours_left
        || window->get_usecode()->in_usecode() || host->is_dead();
}

bool live_player(Actor* actor) {
    return actor && actor->get_chunk() && !actor->is_dead() && actor->get_property(Actor::health) > 0;
}

#include "first-person-vehicles.h"

int gate_blocker(Game_window* window, int slot, Actor* actor, int target, unsigned expected) {
    if (!u7_fp_cooperative() || !live_player(actor)) return -1;
    if (target == vehicle_destination) {
        if (!mooring(window,expected)) return -1;
    } else {
        auto* destination = player_at(window, target);
        if (!live_player(destination) || identify(destination) != expected) return -1;
    }
    if (guest_locked(window, window->get_main_actor()) || u7_fp_talking(slot)
        || !actor->can_act() || actor->in_usecode_control()) return -2;
    if (!slot && (pending.id || u7_fp_jumping() || window->get_moving_barge()
        || !open_book.expired() || !loot.expired() || !can_fight(window))) return -2;
    if (slot && (guests[slot].request.serial || !guests[slot].container.expired()
        || !guests[slot].book.expired())) return -2;
    if (rider(slot)) return -2;
    if (target == vehicle_destination) return 0;
    if (!target && (u7_fp_jumping() || u7_fp_is_sailor(boarding_sail.lock().get())
        || (window->get_moving_barge() && !rider(0)))) return -2;
    if (auto* b = mount(target); b && changing_altitude(b)) return -2;
    return 0;
}

// The generic find_spot searches the host's current map and allows
// flying over water. Look for a walkable tile on the destination's map,
// respecting its floor, collision cache and active field footprints.
Tile_coord gate_landing(Actor* actor, Actor* destination, Barge_object* leaving = nullptr) {
    const auto center = destination->get_tile();
    auto* map = destination->get_map();
    auto* origin = destination->get_chunk();
    const bool underground = origin->has_dungeon() &&
        origin->is_dungeon(destination->get_tx(), destination->get_ty());
    const int height = actor->get_info().get_3d_height();
    for (int r = 1; r <= 6; ++r) {
        for (int dy = -r; dy <= r; ++dy) for (int dx = -r; dx <= r; ++dx) {
            if (std::max(std::abs(dx), std::abs(dy)) != r) continue;
            Tile_coord tile(center.tx + dx, center.ty + dy, center.tz);
            tile.fixme();
            if (leaving && leaving->get_tile_footprint().has_world_point(tile.tx,tile.ty)) continue;
            const int cx = tile.tx / c_tiles_per_chunk, cy = tile.ty / c_tiles_per_chunk;
            if (!map->is_chunk_read(cx, cy)) continue;
            auto* chunk = map->get_chunk_unsafe(cx, cy);
            if (!chunk || !chunk->get_terrain()) continue;
            const int x = tile.tx % c_tiles_per_chunk, y = tile.ty % c_tiles_per_chunk;
            if (underground != (chunk->has_dungeon() && chunk->is_dungeon(x, y))) continue;
            chunk->setup_cache();
            int lift;
            if (chunk->is_blocked(height, center.tz, x, y, lift, MOVE_WALK, 1)) continue;
            tile.tz = lift;
            if (chunk->need_cache()->field_at(tile)) continue;
            if (!lift) {
                const auto flat = chunk->get_flat(x, y);
                if (flat.is_invalid() || flat.get_info().is_poisonous()) continue;
            }
            return tile;
        }
    }
    return Tile_coord(-1, -1, -1);
}

// Ordinary steps use Exult's follow schedules. Only a passage, moongate
// or disembarkation needs an immediate change of neighbourhood.
void regroup_followers(Game_window* window, Actor* leader) {
    Actor* group[EXULT_PARTY_MAX];
    const int count = followers(window,leader,group);
    for (int i = 0; i < count; ++i) {
        auto* npc = group[i];
        if (!live_player(npc) || npc->get_schedule_type() == Schedule::wait || !npc->can_act()) continue;
        const auto spot = gate_landing(npc,leader);
        if (spot.tx < 0) continue;
        npc->set_action(nullptr);
        npc->move(spot,leader->get_map_num());
        npc->change_frame(npc->get_dir_framenum(Actor::standing));
    }
}

// Change neighbourhoods before starting the new leader's follow schedule.
// The previous crew may already have dropped its departing player.
void bring_follower(Actor* npc, Actor* leader, Barge_object* ship) {
    if (!live_player(npc) || (ship && ship->contains(npc))) return;
    Barge_object* old = nullptr;
    for (auto& crew : fleet)
        if (auto* boat = crew.boat(); boat && boat->contains(npc)) old = boat;
    if (!ship && !old && transfer_near(npc,leader)) return;
    const auto spot = ship ? ship->fp_seat(0)
        : gate_landing(npc,leader,old && old->get_map() == leader->get_map() ? old : nullptr);
    if (spot.tx < 0) return;
    npc->move(spot,leader->get_map_num());
    if (old) old->gather();
}

// The host temporarily leads survivors while a guest is away or reviving.
void release_followers(Game_window* window, Guest& guest, Actor* host) {
    Actor* group[EXULT_PARTY_MAX];
    const int count = followers(window,guest.actor.get(),group);
    if (!count) return;
    auto* ship = mount(0);
    for (int i = 0; i < count; ++i) {
        auto* npc = group[i];
        bring_follower(npc,host,ship);
        if (window->get_party_man()->assign_leader(npc,host) && !npc->is_dead())
            guest.pending_followers.insert(npc->get_npc_num());
    }
    if (ship) ship->gather();
}

void rejoin_followers(Game_window* window, Guest& guest, Actor* host, Barge_object* ship) {
    auto* party = window->get_party_man();
    // Assigning a leader cancels pending returns. Consume this group first.
    for (int number : std::exchange(guest.pending_followers, {})) {
        auto* npc = window->get_npc(number);
        if (!npc || npc->get_party_id() < 0 || npc->is_dead() || !party->follows_avatar(npc,host)) continue;
        if (u7_fp_reserved_speaker(npc) || npc->in_usecode_control() || npc->get_flag(Obj_flags::charmed)) {
            guest.pending_followers.insert(number);
            continue;
        }
        bring_follower(npc,guest.actor.get(),ship);
        party->assign_leader(npc,guest.actor.get());
    }
    if (ship) ship->gather();
}

// The network only queues the gate. Resolve the target's current tile on
// the simulation thread after opening, even if they left town meanwhile.
bool gate_tick(Game_window* window) {
    const unsigned now = Game::get_ticks();
    for (int slot : {1, 2, 3, 0}) {
        auto& gate = gates[slot];
        if (!gate.phase) continue;
        auto* actor = player_at(window, slot);
        const unsigned elapsed = now - gate.since;
        if (!live_player(actor) || identify(actor) != gate.traveler
            || (!gate.opening() && elapsed >= (gate.phase == 2 ? 900u : 1200u))) {
            gate = {};
            continue;
        }
        if (!gate.opening()) continue;
        if (const int error = gate_blocker(window, slot, actor, gate.target, gate.destination)) {
            gate.phase = error;
            gate.since = now;
            continue;
        }
        if (elapsed < 650) continue;
        auto* crew = gate.target == vehicle_destination ? nullptr : rider(gate.target);
        if (crew || gate.target == vehicle_destination) {
            const int result = crew ? take_seat(window,*crew,slot,true)
                                    : recover_vehicle(window,slot,gate.destination);
            gate.since = now;
            gate.phase = result == 1 ? 2 : result;
            gate.pos = actor->get_tile();
            gate.map = actor->get_map_num();
            if (!slot) return true;
            continue;
        }
        auto* destination = player_at(window, gate.target);
        const auto pos = gate_landing(actor, destination);
        gate.since = now;
        if (pos.tx < 0) {
            gate.phase = -3;
            continue;
        }
        gate.phase = 2;
        gate.pos = pos;
        gate.map = destination->get_map_num();
        actor->set_target(nullptr);
        actor->change_frame(actor->get_dir_framenum(Actor::standing));
        if (!slot) {
            // Exult updates the Avatar's view and ordinary followers.
            // Guests are never members of that saved party.
            disengage();
            desired = walking = {};
            window->teleport_party(pos, false, gate.map);
            return true; // An arrival trigger can run a script or load.
        }
        auto& g = guests[slot];
        auto* old = actor->get_chunk();
        actor->set_action(nullptr);
        actor->move(pos.tx, pos.ty, pos.tz, gate.map);
        if (old != actor->get_chunk()) window->emulate_cache(old, actor->get_chunk());
        load_guest_area(actor->get_map(), actor->get_tile());
        regroup_followers(window,actor);
        g.step = g.attack = now + 400;
        g.heading = -1;
        g.action = 0;
    }
    return false;
}

// Never enter Exult from network callbacks. Sample the last direction,
// expire a lost release and recheck every interaction on the host's tick.
void guest_tick(Game_window* window, Actor* host) {
    const unsigned now = Game::get_ticks();
    // Stow every departing player before restoring anyone. Two returning
    // players can exchange slots in a single roster update.
    for (int slot = 1; slot <= 3; ++slot) {
        auto& g = guests[slot];
        const bool leaving = g.retire || !g.connected;
        u7_fp_talk_tick(slot, leaving);
        if (!leaving && (!g.actor || g.actor->get_property(Actor::health) > 0)) continue;
        if (g.actor) {
            release_followers(window,g,host);
            u7_fp_stow_guest(slot,g.actor.get(),g.pending_followers);
        }
        g.detach();
        if (leaving) {
            g.pending_followers.clear();
            g.respawn = g.step = g.attack = 0;
        } else g.respawn = now + 10000;
    }
    for (int slot = 1; slot <= 3; ++slot) {
        auto& g = guests[slot];
        if (!g.connected) continue;
        if (gates[slot].opening() || u7_fp_talking(slot) || guest_locked(window, host) || g.respawn > now) {
            g.action = 0;
            g.heading = -1;
            if (g.request.serial) {
                g.ack = g.request.serial;
                g.result = -5;
                g.request = {};
            }
            continue;
        }
        auto* ship = mount(0);
        if (!ship) ship = sailing_ship(window, host);
        if (!g.actor || !g.actor->get_chunk()) {
            auto* crew = rider(0);
            if (ship ? (!crew || changing_altitude(ship)) : window->get_moving_barge()!=nullptr) continue;
            const int shapes[] = {0, 462, 463, 464};
            const auto pos = ship ? ship->fp_seat(0)
                : Map_chunk::find_spot(host->get_tile(), 6, shapes[slot], 0, 1);
            if (pos.tx < 0) continue;
            if (!g.actor) {
                g.actor = std::make_shared<Guest_actor>(shapes[slot]);
                auto& a = *g.actor;
                g.identity = g.next_identity;
                if (!g.name.empty()) a.set_npc_name(g.name.c_str());
                a.set_type_flag(Actor::tf_walk);
                a.set_flag(Obj_flags::in_party);
                a.set_alignment(Actor::good);
                a.set_attack_mode(Actor::manual);
                // First visits (including older saves without player stats)
                // start from the Avatar. A returning guest replaces these
                // defaults with their own saved progression below.
                for (int prop : {Actor::strength, Actor::dexterity, Actor::intelligence, Actor::combat, Actor::magic, Actor::exp})
                    a.set_property(prop, host->get_property(prop));
                a.set_property(Actor::health, a.get_property(Actor::strength));
                a.set_property(Actor::mana, a.get_property(Actor::magic));
                a.set_property(Actor::food_level, 24);
                a.move(pos.tx, pos.ty, pos.tz, host->get_map_num());
                u7_fp_restore_guest(slot,&a,g.pending_followers);
                g.respawn = 0;
            } else {
                g.actor->move(pos.tx, pos.ty, pos.tz, host->get_map_num());
            }
            if (ship && crew) {
                crew->riders[slot] = identify(g.actor.get());
                ship->gather();
            }
            g.action = 0;
        }
        auto& a = *g.actor;
        load_guest_area(a.get_map(), a.get_tile());
        if (!g.pending_followers.empty()) rejoin_followers(window,g,host,mount(slot));
        recover_mana(window, &a, g.mana);
        const int action = std::exchange(g.action, 0);
        if (g.request.serial) {
            const auto request = std::exchange(g.request, Guest_request{});
            g.heading = -1;
            if ((request.verb >= Pilot && request.verb <= Park) || request.verb == GiveCompanion)
                g.result = crew_action(window,slot,request);
            else if (request.verb == 20 && vehicle_part(resolve(request.id).get())) {
                auto use = request;
                use.verb = Pilot;
                g.result = crew_action(window,slot,use);
            } else g.result = a.can_act() && !a.in_usecode_control() && !pending.id &&
                (!rider(slot) || request.verb == 22 || request.verb == 23)
                ? guest_interact(window, g, request) : -5;
            g.ack = request.serial;
            // Usecode can yield and change the world.
            return;
        }
        if (rider(slot) || !a.can_act() || a.in_usecode_control()) continue;
        if (action && now >= g.attack && now - g.received < 500) {
            if (action == 3) {
                // Regroup at a host-selected free tile without rerolling
                // health, inventory, status effects or actor identity.
                if (changing_altitude(ship) || (!ship && u7_fp_is_sailor(boarding_sail.lock().get()))
                    || u7_fp_jumping()) continue;
                if (ship) {
                    if (auto* crew = rider(0)) take_seat(window,*crew,slot,true);
                } else {
                    const auto pos = Map_chunk::find_spot(host->get_tile(), 6, a.get_shapenum(), 0, 1);
                    if (pos.tx < 0) continue;
                    auto* old = a.get_chunk();
                    a.move(pos.tx, pos.ty, pos.tz, host->get_map_num());
                    if (old != a.get_chunk()) window->emulate_cache(old, a.get_chunk());
                    load_guest_area(a.get_map(), a.get_tile());
                    regroup_followers(window,&a);
                }
                g.step = g.attack = now + 400;
                g.heading = -1;
                continue;
            }
            auto target = resolve(g.target);
            if (target && target->get_chunk() && target->get_map() == a.get_map()
                && !target->get_owner() && visible(target.get(), &a)
                && std::abs(a.get_lift()-target->get_lift()) < 5) {
                const int weapon = guest_weapon_shape(&a);
                const auto* info = ShapeID::get_info(weapon).get_weapon_info();
                const int distance = a.distance(target.get());
                const bool ranged = info && ranged_attack(info, distance);
                if (action == 1 && enemy(target->as_actor(), &a)
                    && distance <= a.get_effective_range(info)
                    && clear_strike(&a, target.get(), ranged, Tile_coord(-1,-1,-1))) {
                    U7_guest_scope scope(&a);
                    g.facing = a.get_direction(target.get());
                    a.change_frame(a.get_dir_framenum(g.facing, Actor::strike1_frame));
                    g.attack = now + 600;
                    g.step = now + 210;
                    Combat_schedule::attack_target(&a, target.get(), target->get_tile(), weapon, true);
                    return; // A hit can run usecode.
                }
                if (action == 2 && distance <= 2 && target->get_info().is_door() && !is_locked(target.get())
                    && Fast_pathfinder_client::is_grabable(&a, target.get())) {
                    U7_guest_scope scope(&a);
                    g.attack = now + 400;
                    target->activate();
                    return;
                }
            }
        }
        if (now < g.step) continue;
        if (g.heading >= 0 && now - g.received < 500) {
            g.facing = g.heading;
            auto to = a.get_tile().get_neighbor(g.facing);
            // Walk on the world's own collision grid without moving the
            // host's camera or firing Avatar-only plot triggers.
            bool blocked = a.is_blocked(to);
            if (blocked) {
                auto* npc = Party_manager::member_at(&a,to);
                if (npc && std::abs(npc->get_lift()-a.get_lift()) <= 1 && npc->get_party_id() >= 0
                    && npc->get_schedule_type() == Schedule::follow_avatar
                    && window->get_party_man()->follows_avatar(npc,&a) && npc->can_act()) {
                    npc->move_aside(&a,g.facing);
                    blocked = to != a.get_tile() && a.is_blocked(to);
                }
            }
            if (!blocked) {
                // Repeatable passageways (e.g. Despise) move this actor
                // alone. Never call the party teleport or a story script.
                const auto portal = u7_fp_guest_portal(host, a.get_tile(), to);
                if (portal.tx >= 0 && portal.tx < c_num_tiles && portal.ty >= 0 && portal.ty < c_num_tiles) {
                    load_guest_area(a.get_map(), portal);
                    to = Map_chunk::find_spot(portal, 2, a.get_shapenum(), 0, 0, g.facing);
                    if (to.tx < 0) continue;
                }
                auto* old = a.get_chunk();
                a.move(to.tx, to.ty, to.tz, a.get_map_num());
                if (old != a.get_chunk()) window->emulate_cache(old, a.get_chunk());
                g.left = !g.left;
                a.change_frame(a.get_dir_framenum(g.facing,
                    g.left ? Actor::step_left_frame : Actor::step_right_frame));
                if (portal.tx >= 0) regroup_followers(window,&a);
                else a.get_followers();
                g.step = now + (g.running ? 105 : 180);
                continue;
            }
        }
        const int frame = a.get_dir_framenum(g.facing, Actor::standing);
        if (a.get_framenum() != frame) a.change_frame(frame);
    }
}

void append_object(Game_object* obj, int x, int y, bool aboard, bool bulk = false,
        const Tile_coord* origin = nullptr) {
    auto* actor = obj->as_actor();
    const auto& info = obj->get_info();
    const bool resting = sleeping() && dynamic_cast<Main_actor*>(actor);
    const auto frame = resting ? actor->get_dir_framenum(Actor::sleep_frame) : obj->get_framenum();
    const int shape = obj->get_shapenum();
    const bool building = info.get_shape_class() == Shape_info::building;
    const bool movable = !actor && !obj->as_egg() && obj->is_dragable();
    // Sail and draft horse qualities identify the matching party deed.
    const bool quality = shape == 251 || shape == 796
        || shape == 379 || shape == 820 || shape == 797 || shape == 642
        || shape == 295 || shape == 715 || shape == 798 || shape == 799 || shape == 828
        || shape == 845 || shape == 950 || shape == 515 || shape == 870;
    if (bulk && !actor && !aboard && !movable && !quality && !info.is_door()
        && !obj->as_container() && shape != 414 && shape != 330) {
        const auto& handle = handle_for(obj);
        if (!handle.split_hp) {
            // Keep the field order in sync with scene-snapshot.js.
            scene_props.insert(scene_props.end(), {
                static_cast<int>(handle.id), x, y, obj->get_lift(), shape, frame,
                info.get_3d_xtiles(frame), info.get_3d_ytiles(frame), info.get_3d_height(),
                info.is_solid(), info.is_light_source(), building, building && obj->get_lift() >= 5,
                info.is_body_shape(), obj->get_dir_facing(), info.get_shape_class() == Shape_info::human
            });
            append_string(obj->get_name());
            return;
        }
    }
    state += "{\"id\":";
    append_identity(obj);
    if (aboard) field("aboard", 1);
    field("x", x);
    field("y", y);
    field("z", obj->get_lift());
    field("shape", shape);
    field("frame", frame);
    if (quality) field("quality", obj->get_quality());
    if (shape == 330) state += u7_fp_stone_destination(obj);
    append_name(obj->get_name()); // Respects NPC introductions and body identity.
    field("w", info.get_3d_xtiles(frame));
    field("d", info.get_3d_ytiles(frame));
    field("h", info.get_3d_height());
    field("actor", actor != nullptr);
    if (actor) {
        for (int slot = 1; slot <= 3; ++slot) if (actor == guests[slot].actor.get())
            field("guest", slot);
        field("schedule", actor->get_schedule_type());
        if (origin && std::abs(x - origin->tx) <= 18 && std::abs(y - origin->ty) <= 18)
            U7_work_view{actor, *origin}.append();
        if (auto* npc = actor->as_npc(); npc && npc->is_paused_for_talk() && !eye.active && npc->can_act())
            field("talkPause", 1);
        // The two guardians share a monster shape and have no NPC
        // numbers. Use their original identity papers for the speaker
        // camera, including when both brothers are alive again.
        if (obj->get_shapenum() == 1015) {
            if (actor->find_item(797, 243, 4)) field("golemFace", 288);
            else if (actor->find_item(797, 244, 4)) field("golemFace", 289);
        }
        if (actor->get_schedule_type() == Schedule::blacksmith) {
            const auto* tool = actor->get_readied(lhand);
            field("tool", tool ? tool->get_shapenum() : 0);
            const auto* stock = actor->find_item(668, c_any_qual, c_any_framenum);
            field("stock", stock ? stock->get_framenum() + 1 : 0);
        }
        // Mirror Actor::activate. A sleep schedule alone also covers
        // walking to bed and getting up, when a greeting still works.
        const bool asleep = resting || actor->get_flag(Obj_flags::asleep) || (actor->get_schedule_type() == Schedule::sleep
                && (frame & 15) == Actor::sleep_frame);
        if (asleep) field("asleep", 1);
        auto* avatar = Game_window::get_instance()->get_main_actor();
        if (origin && actor == avatar) field("host", 1);
        const bool hostile = enemy(actor, avatar);
        const int reserve = hostile ? combat_reserve(actor) : 0;
        const int hp = actor->get_property(Actor::health) + reserve;
        // Unnamed Wisps can have an opposing alignment even while their
        // schedule sends them away from the party. 0216 forwards them to
        // the same conversation as Xorinia. Only adjust the 3D prompt and
        // travel warnings. Preserve Exult's alignment and combat checks.
        const bool listening_wisp = actor->get_shapenum() == 534
                && (actor->get_schedule_type() == Schedule::shy || actor->get_schedule_type() == Schedule::talk);
        field("hostile", hostile && !listening_wisp);
        const bool downed = hp <= 0 && (downed_person(actor) || (hostile && downed_monster(actor)));
        if (downed) field("downed", 1);
        // Sleep immunity prevents lying down, but Actor::can_act still
        // stops at zero native HP. The reserve remains real damage to deal.
        if (reserve && hp > 0 && actor->is_knocked_out() && !actor->get_flag(Obj_flags::asleep))
            field("incapacitated", 1);
        // Smoke (0301) sets the giant bees to flee without changing
        // alignment. Expose the live mode, including after save/load.
        if (hostile && actor->get_attack_mode() == Actor::flee) field("fleeing", 1);
        // Actor boxes can already be moving toward the next tile. Use the
        // same occupied-tile check as contact for the close-range prompt.
        const bool fighting = Game_window::get_instance()->in_combat();
        if (!classic && !actor->is_in_party() && (downed || (hp > 0 && (asleep || (hostile && fighting))))) {
            const auto contact = u7_fp_bed_contact(actor, avatar->get_tile());
            if (contact.tx >= 0) {
                const auto pos = actor->get_tile();
                field("strikeX", x + Tile_coord::delta(pos.tx, contact.tx));
                field("strikeY", y + Tile_coord::delta(pos.ty, contact.ty));
            }
            const int distance = contact.tx >= 0 ? avatar->distance(contact) : avatar->distance(actor);
            if (fighting && distance <= 5) {
                int shape;
                const bool ranged = ranged_attack(equipped(avatar, shape), distance);
                field("obstructed", !clear_strike(avatar, actor, ranged, contact));
            }
        }
        const bool guest = dynamic_cast<Guest_actor*>(actor) != nullptr;
        if ((origin || actor != avatar) && actor->is_in_party() && (guest || Game_window::get_instance()->in_combat())) {
            int shape = 0;
            const auto* weapon = equipped(actor, shape);
            field("weapon", guest ? guest_weapon_shape(actor) : std::max(0, shape));
            field("ranged", weapon && weapon->get_uses() == Weapon_info::ranged);
            field("shield", shield(actor));
        }
        if (!classic && actor->get_schedule_type() == Schedule::combat) {
            if (const auto* combat = dynamic_cast<const Combat_schedule*>(actor->get_schedule())) {
                if (const int phase = combat->fp_attack_phase()) field("attackPhase", phase);
                auto* target = actor->get_target();
                if (target == avatar && !actor->is_in_party()) {
                    const int delay = combat->fp_melee_delay();
                    if (delay >= 0) field("incomingMs", delay);
                } else if (actor != avatar && actor->is_in_party() && target && target != avatar && target->as_actor()) {
                    const int delay = combat->fp_melee_delay();
                    if (delay >= 0) {
                        field("meleeTarget", identify(target));
                        field("meleeMs", delay);
                    }
                }
            }
        }
        field("hp", hp);
        field("maxHp", actor->get_property(Actor::strength) + reserve);
    }
    field("npc", actor ? actor->get_npc_num() : -1);
    field("party", actor && actor->is_in_party());
    if (actor && actor->is_in_party()) {
        if (u7_fp_follower_hop(actor)) field("hop", 1);
        if (const auto* hat = actor->get_readied(head)) field("headgear", hat->get_shapenum());
        if (origin || actor != Game_window::get_instance()->get_main_actor()) append_outfit(actor);
    } else if (actor && actor->get_npc_num() == 1 && actor->get_shapenum() == 465) {
        // Iolo already wears his travelling leathers during the greeting.
        // His recruitment mid-tremor changes allegiance, not clothing.
        append_outfit(actor);
    }
    field("solid", info.is_solid());
    field("door", info.is_door());
    if (info.is_door() || (!actor && obj->as_container())) {
        field("locked", is_locked(obj));
        if (magic_door(obj)) field("magicLock", 1);
        else if (is_locked(obj) && matching_key(Game_window::get_instance(), obj)) field("matchingKey", 1);
        if (accepts_pick(obj)) field("pickable", 1);
    }
    field("light", info.is_light_source());
    field("building", building);
    field("roof", building && obj->get_lift() >= 5);
    field("body", info.is_body_shape());
    if (info.is_body_shape()) state += u7_fp_body_appearance(obj);
    if (obj->get_shapenum() == 414 && ((frame & 31) == 4 || (frame & 31) == 5))
        field("hasHeart", obj->count_objects(203, c_any_qual, 10) > 0);
    field("facing", obj->get_dir_facing());
    // Original NPC type flags are unreliable on first load (actorio.cc).
    // Use the appearance specified for the shape when it is available.
    const auto* appearance = info.get_npc_paperdoll();
    field("female", actor && (appearance ? appearance->is_npc_female()
        : actor->get_type_flag(Actor::tf_sex)));
    field("human", info.get_shape_class() == Shape_info::human);
    field("movable", movable);
    if (movable) field("quantity", obj->get_quantity());
    field("theft", movable && Theft_status::can_be_theft(
        obj->get_flag(Obj_flags::okay_to_take), cheat.in_hack_mover(),
        Game_window::get_instance()->is_in_dungeon()));
    field("container", !actor && obj->as_container());
    state += '}';
}

// Iterate over the same loaded chunks for both arrays. Use the nearest
// image of each tile at world seams so houses stay together across tile 0.
template<class Visit>
void around(Game_map* map, const Tile_coord& pos, Visit visit) {
    const int first_x = (pos.tx + c_num_tiles - radius) / c_tiles_per_chunk;
    const int first_y = (pos.ty + c_num_tiles - radius) / c_tiles_per_chunk;
    const int last_x = (pos.tx + c_num_tiles + radius) / c_tiles_per_chunk;
    const int last_y = (pos.ty + c_num_tiles + radius) / c_tiles_per_chunk;
    for (int y = first_y; y <= last_y; ++y) {
        for (int x = first_x; x <= last_x; ++x) {
            const int cx = x % c_num_chunks, cy = y % c_num_chunks;
            if (!map->is_chunk_read(cx, cy)) continue;
            auto* chunk = map->get_chunk_unsafe(cx, cy); // Never page in scenery here.
            if (!chunk || !chunk->get_terrain()) continue;
            visit(chunk, x * c_tiles_per_chunk - c_num_tiles,
                y * c_tiles_per_chunk - c_num_tiles);
        }
    }
}

void append_terrain(Game_map* map, const Tile_coord& pos, bool compact) {
    // The live renderer only consumes shape and water. Copy a 22 KB typed
    // array across the WASM boundary instead of serializing 11,025 objects.
    // Detailed snapshots retain the frame number for tools and inspection.
    constexpr int extent = radius * 2 + 1;
    static unsigned short cells[extent * extent];
    if (compact) std::fill_n(cells, extent * extent, 0xffff);
    bool comma = false;
    around(map, pos, [&](Map_chunk* chunk, int ox, int oy) {
        for (int y = 0; y < c_tiles_per_chunk; ++y) {
            if (std::abs(oy + y - pos.ty) > radius) continue;
            for (int x = 0; x < c_tiles_per_chunk; ++x) {
                if (std::abs(ox + x - pos.tx) > radius) continue;
                const auto tile = chunk->get_flat(x, y);
                if (tile.is_invalid()) continue;
                if (compact) {
                    const int at = (oy+y-pos.ty+radius)*extent + ox+x-pos.tx+radius;
                    cells[at] = tile.get_shapenum() | (tile.get_info().is_water() ? 0x8000 : 0);
                    continue;
                }
                if (comma) state += ',';
                comma = true;
                state += "{\"x\":";
                number(ox + x);
                field("y", oy + y);
                field("shape", tile.get_shapenum());
                field("frame", tile.get_framenum());
                field("water", tile.get_info().is_water());
                state += '}';
            }
        }
    });
    if (compact) {
        EM_ASM({
            Module.fpGround = HEAPU16.slice($0 >> 1, ($0 >> 1) + $1);
        }, cells, extent * extent);
    }
}

bool cube_walkway(const Tile_coord& p) {
    return p.tz == 1 && p.tx >= 1836 && p.tx <= 1874 && p.ty >= 2796 && p.ty <= 2847;
}

bool aboard(Barge_object* ship, Game_object* obj) {
    if (!ship) return false;
    if (obj == ship) return true;
    // contains() reflects the last gather. Also check the current position.
    const auto tile = obj->get_tile();
    return ship->get_tile_footprint().has_world_point(tile.tx, tile.ty) && ship->contains(obj);
}

void append_objects(Game_map* map, Actor* avatar, const Tile_coord& pos, bool detailed, Barge_object* ship, bool bulk) {
    bool comma = false;
    // The generator can exchange two bridges in one step. Send just the
    // scripted four-tile spans in the movement sample, including the one
    // that may have appeared behind the player. The full survey still
    // owns the stone walkways, glass partitions and all collision data.
    const bool maze = !detailed && !avatar->get_map_num() && cube_walkway(pos);
    // The House of Games uses scheduled frame changes and settles bets
    // by editing real coin piles on the table. A scenery poll can miss
    // an entire race. Keep these records in the movement snapshot.
    const bool games = !detailed && !avatar->get_map_num() && pos.tz <= 2
        && pos.tx >= 1504 && pos.tx <= 1556 && pos.ty >= 1948 && pos.ty <= 1984;
    around(map, pos, [&](Map_chunk* chunk, int ox, int oy) {
        // Exult has already promoted RLE terrain (trees, walls, etc.) into
        // this same object list alongside IFIX, IREG and living actors.
        Object_iterator next(chunk->get_objects());
        while (auto* obj = next.get_next()) {
            // The Core changes frames while the ritual holds input. Drive
            // its light on the same clock as the onstage actors, without
            // rebuilding every wall and piece of furniture for each frame.
            // Scripted gates and the Ferryman can move between full surveys.
            const int x = ox + obj->get_tx(), y = oy + obj->get_ty();
            const bool span = maze && x >= 1836 && x <= 1874 && y >= 2796 && y <= 2847
                && obj->get_lift() == 0
                && ((obj->get_shapenum() == 368 && obj->get_framenum() == 8)
                    || (obj->get_shapenum() == 369 && obj->get_framenum() == 5));
            const int game_piece = games && x >= 1515 && x <= 1546 && y >= 1954 && y <= 1970
                && obj->get_lift() <= 2 ? obj->get_shapenum() : 0;
            const bool playing = game_piece == 725 || game_piece == 764 || game_piece == 809
                || (game_piece == 644 && obj->get_lift() == 2);
            if (!detailed && !span && !playing && !obj->as_actor() && obj->get_shapenum() != 990
                && obj->get_shapenum() != 155
                && obj->get_shapenum() != 157 && obj->get_shapenum() != 779) {
                // A scheduled actor can open and close a door between
                // scenery surveys. The near view needs its actual pose
                // on the same tick as the actor walking through it.
                if (std::abs(x - pos.tx) > 18 || std::abs(y - pos.ty) > 18) continue;
                // Follow workshop animation and the changing inscription
                // between scenery surveys, even during scripted movement.
                const int shape = obj->get_shapenum();
                // A winch turns while the player is under script control.
                // Observe the paired spans through the entire movement.
                // Keep chart positions current through the last step before disembarking.
                if (shape != 251 && shape != 796 && shape != 950 && shape != 515 && shape != 870
                    && shape != 651 && shape != 261 && shape != 820
                    && shape != 431 && shape != 668 && shape != 719 && shape != 739
                    && shape != 741 && shape != 991 && shape != 995 && !work_item(obj, shape)
                    && !obj->get_info().is_door()) continue;
            }
            if (std::abs(x - pos.tx) > radius || std::abs(y - pos.ty) > radius
                || !visible(obj, avatar)) continue;
            if (comma) state += ',';
            comma = true;
            append_object(obj, x, y, aboard(ship, obj), bulk, &pos);
        }
    });
    if (detailed && avatar == Game_window::get_instance()->get_main_actor()) {
        for (auto it = handles.begin(); it != handles.end();) {
            // A full world refresh does not enumerate items inside bags.
            // Keep handles for these while the object still exists, so an
            // inventory click or drag survives a concurrent scene rebuild.
            if (it->second.seen != generation) {
                const auto obj = it->second.object.lock();
                // The host's survey may be on the other side of Britannia.
                // Keep live scenery handles for all guest views as well.
                if (!obj || (!obj->get_owner() && !in_guest_view(obj.get()))) {
                    it = handles.erase(it);
                    continue;
                }
            }
            ++it;
        }
    }
}

int queue_action(unsigned id, int verb, bool world, int slot = -1) {
    if (!ready || wait_depth || hours_left || gates[0].opening() || u7_fp_talking(0) || !id || pending.id) return 0;
    const auto item = resolve(id);
    if (!item) return 0;
    pending = {item, id, verb, slot, world};
    deferred_tool = {};
    key_result = NoResult;
    take_result = transfer_result = take_excess = 0;
    desired = {};
    return 1;
}

void cancel_pending() {
    if (pending.verb == magic_verb && pending.slot >= 0)
        EM_ASM({ Module.fpCast(-1); });
    if (pending.world && pending.verb == 1) take_result = -static_cast<int>(pending.id);
    if (pending.verb) transfer_result = -5;
    pending = {};
}

// Recheck the actual barrier and speaker when the queued click runs.
// Measure from the bars so the far end of a cell stays within earshot.
bool can_call_through(Game_window* window, Actor* avatar, Game_object* bars, Actor* speaker) {
    const auto gate = bars->get_tile();
    const auto from = avatar->get_tile();
    const auto to = speaker->get_tile();
    const int shape = bars->get_shapenum(), frame = bars->get_framenum();
    const int npc = speaker->get_npc_num();
    // After a surrender Goth can retain a hostile alignment even while
    // sitting at his desk. Only his own cell door permits this exchange.
    if (npc == 117)
        return shape == 376 && frame == 6 && gate == Tile_coord(416, 297, 0)
            && !from.tz && from.tx > 416 && from.tx <= 421 && from.ty >= 293 && from.ty <= 298
            && !to.tz && to.tx > 399 && to.tx < 416 && to.ty >= 289 && to.ty <= 302
            && speaker->get_schedule_type() != Schedule::combat;
    if (enemy(speaker, avatar)) return false;
    if (from.tz == 5 && to.tz == 5 && npc == 69) {
        if (to.tx < 881 || to.tx > 894 || to.ty < 1217 || to.ty > 1230
            || (to.ty < 1226 && to.tx > 885)) return false;
        if (shape == 732 && frame == 6 && gate == Tile_coord(886, 1221, 7))
            return from.tx > 886 && from.tx <= 890 && from.ty >= 1217 && from.ty <= 1222;
        return shape == 270 && frame == 6 && gate == Tile_coord(893, 1225, 5)
            && from.tx >= 889 && from.tx <= 894 && from.ty >= 1222 && from.ty <= 1224;
    }
    if (gate.tz || to.tz) return false;
    if (shape == 376 && frame == 6 && !from.tz && from.tx > gate.tx && from.tx <= gate.tx + 5
        && from.ty >= gate.ty - 4 && from.ty <= gate.ty + 1) {
        return gate.tx == 399 && to.tx >= 385 && to.tx < 399
            && ((gate.ty == 293 && npc == 111 && to.ty >= 289 && to.ty <= 295)
                || (gate.ty == 301 && npc == 112 && to.ty >= 297 && to.ty <= 302));
    }
    if (shape == 270 && frame == 6 && gate.ty == 1759 && !from.tz)
        return ((gate.tx == 1547 && npc == 220) || (gate.tx == 1561 && npc == 240))
            && from.ty >= 1760 && from.ty <= 1762 && to.ty < 1759 && avatar->distance(speaker) <= 14;
    if (bars->distance(speaker) > 10) return false;
    if (shape == 271 || shape == 272) return true;
    return shape == 270 && frame == 6 && gate.tx == 1769 && gate.ty == 2935
        && bars->get_quality() == 249 && npc == 202 && !matching_key(window, bars);
}

// Return true if the normal open action should follow the key script.
bool unlock(Game_window* window, Actor* avatar, Game_object* target) {
    if (target->get_outermost() != avatar && !Fast_pathfinder_client::is_grabable(avatar, target)) {
        key_result = OutOfReach;
        return false;
    }
    // Keep the contents inaccessible until the original usecode changes
    // shape 798 to 799. The player can break the seal without a key.
    if (target->get_shapenum() == 798 && target->get_quality() == 1) return true;
    if (magic_door(target)) {
        key_result = MagicLock;
        return true; // Keep the door's original interaction and speech.
    }
    if (auto* key = matching_key(window, target)) {
        {
            const ScriptSelection selected(window->get_usecode(), target);
            key->activate();
        }
        if (is_locked(target)) { key_result = NoChange; return false; }
        key_result = Opened;
        // A script may already have opened the door, removed the lock,
        // changed maps, started a scene or presented the contents.
        return (target->get_outermost() == avatar ||
                (target->get_chunk() && target->get_map() == avatar->get_map()))
            && !locked(window) && loot.expired()
            && (target->as_container() || target->is_closed_door());
    }
    key_result = MissingKey;
    // Keep the lock's normal usecode (messages, traps, quest checks).
    return true;
}
} // namespace

Actor* u7_fp_guest_actor(int slot) {
    return slot > 0 && slot <= 3 ? guests[slot].actor.get() : nullptr;
}

std::set<int> u7_fp_guest_followers(int slot) {
    const auto& guest = guests[slot];
    auto numbers = guest.pending_followers;
    Actor* group[EXULT_PARTY_MAX];
    const int count = followers(Game_window::get_instance(),guest.actor.get(),group);
    for (int i = 0; i < count; ++i)
        if (!group[i]->is_dead()) numbers.insert(group[i]->get_npc_num());
    return numbers;
}

// A new leader, dismissal or death overrides an earlier assignment even
// if the companion returns to the host before the player reconnects.
void u7_fp_cancel_follower_return(int npc) {
    for (auto& g : guests) g.pending_followers.erase(npc);
    u7_fp_forget_offline_follower(npc);
}

namespace {
// Only the completed boons in 0356 and the king's reward in 0417 count.
// The shrine questions, the talismans and banishing the Dark Core do not.
struct Forge_reward {
    int flag, first, second, minimum;
};
// Order defines bits 0–3 of the guest save's completed rewards.
constexpr Forge_reward forge_rewards[] = {
    {0x318, Actor::intelligence, Actor::magic, 30}, // Truth
    {0x327, Actor::dexterity, Actor::combat, 30},   // Love
    {0x341, Actor::strength, Actor::health, 30},    // Courage
    {0x30d, Actor::strength, Actor::health, 60}     // Lord British
};

void grant_forge_reward(Actor* actor, const Forge_reward& reward, bool restore) {
    const auto [flag, first, second, minimum] = reward;
    if (actor->get_property(first) < minimum) actor->set_property(first, minimum);
    if (actor->get_property(second) >= minimum) return;
    const bool alive = restore && !actor->is_dead() && actor->get_property(Actor::health) > 0;
    if (second == Actor::health && !alive) return;
    actor->set_property(second, minimum);
    if (second == Actor::magic && alive && actor->get_property(Actor::mana) < minimum)
        actor->set_property(Actor::mana, minimum);
}
} // namespace

void u7_fp_capture_guest_stats(Actor* guest, Guest_stats& values) {
    // Use the engine's ten numeric property IDs as field indices. Effective
    // attributes would apply equipment bonuses a second time on rejoining.
    static_assert(Actor::food_level + 2 == Guest_stats{}.size());
    for (int prop = 0; prop <= Actor::food_level; ++prop)
        values[prop] = guest->get_property(prop);
    if (values[Actor::health] <= 0 || guest->is_dead()) {
        // Preserve the usual respawn without discarding earned levels.
        values[Actor::health] = values[Actor::strength];
        values[Actor::mana] = values[Actor::magic];
        values[Actor::food_level] = 24;
    }
    values.back() = 0;
    auto* usecode = Game_window::get_instance()->get_usecode();
    for (size_t i = 0; i < std::size(forge_rewards); ++i)
        if (usecode->get_global_flag(forge_rewards[i].flag)) values.back() |= 1 << i;
}

void u7_fp_restore_guest_stats(Actor* guest, const Guest_stats& values) {
    // A damaged record must leave all the first-visit defaults intact.
    // XP is a full-width field. The other properties fit in one byte.
    if (values[Actor::strength] < 1 || values[Actor::health] < 1
        || values[Actor::combat] > 30 || values[Actor::magic] > 30
        || values[Actor::food_level] > 31 || values.back() < 0
        || values.back() >= (1 << std::size(forge_rewards))) return;
    for (int prop = 0; prop <= Actor::food_level; ++prop)
        if (values[prop] < 0 || values[prop] > (prop == Actor::exp ? 999999 : 255)) return;

    // Setting experience can award training points. Restore the exact
    // unspent balance last so reconnects cannot repeat a level-up bonus.
    for (int prop = 0; prop <= Actor::food_level; ++prop)
        if (prop != Actor::training) guest->set_property(prop, values[prop]);
    guest->set_property(Actor::training, values[Actor::training]);
    // A guest can miss a boon while away. Only new boons may heal them.
    auto* usecode = Game_window::get_instance()->get_usecode();
    for (size_t i = 0; i < std::size(forge_rewards); ++i) {
        const auto& reward = forge_rewards[i];
        if (!(values.back() & (1 << i)) && usecode->get_global_flag(reward.flag))
            grant_forge_reward(guest, reward, true);
    }
}

void u7_fp_share_reward(int flag) {
    for (const auto& reward : forge_rewards) {
        if (reward.flag != flag) continue;
        auto* window = Game_window::get_instance();
        // The original script rewards the acting Avatar. A guest can be that
        // Avatar, so select the permanent host by NPC number, even across maps.
        for (int slot = 0; slot <= 3; ++slot) {
            auto* actor = slot ? u7_fp_guest_actor(slot) : window->get_npc(0);
            if (actor && actor != window->get_main_actor()) grant_forge_reward(actor, reward, true);
        }
        break;
    }
}

// A nearby player may receive a gift, never browse or take from the
// sender's pack. Resolve the current actor handle, not a reusable seat.
Actor* u7_fp_gift_recipient(Actor* sender, unsigned id) {
    if (!sender || !sender->get_chunk()) return nullptr;
    const auto item = resolve(id);
    auto* recipient = item ? dynamic_cast<Main_actor*>(item.get()) : nullptr;
    if (!recipient || recipient == sender || !recipient->get_chunk() || recipient->is_dead()
        || recipient->get_map() != sender->get_map() || sender->distance(recipient) > 4
        || !visible(recipient, sender) || !Fast_pathfinder_client::is_grabable(sender, recipient)) return nullptr;
    if (recipient == Game_window::get_instance()->get_npc(0)) return recipient;
    for (const auto& g : guests)
        if (g.connected && !g.retire && g.actor.get() == recipient) return recipient;
    return nullptr;
}

const std::string& u7_fp_guest_identity(int slot) {
    return guests[slot > 0 && slot <= 3 ? slot : 0].identity;
}

bool u7_fp_guest_online(const std::string& identity) {
    for (const auto& g : guests) if (g.connected && g.next_identity == identity) return true;
    return false;
}

Container_game_object* u7_fp_guest_loot(int slot) {
    auto* actor = u7_fp_guest_actor(slot);
    if (!actor || !actor->get_chunk()) return nullptr;
    auto item = guests[slot].container.lock();
    if (!item || is_locked(item.get()) || item->inside_locked()) return nullptr;
    auto* outer = item->get_outermost();
    if (outer != actor && (outer->as_actor() || !outer->get_chunk()
        || outer->get_map() != actor->get_map() || actor->distance(outer) > 10
        || !Fast_pathfinder_client::is_grabable(actor, outer))) return nullptr;
    return item->as_container();
}

// The original game can resume only the Avatar's vessel. In the saved
// world, furl guest ships and put an unattended carpet near its launch.
// Even on a failed write, restore each live craft before play continues.
bool u7_fp_write_world(Game_window* window, bool checkpoint) {
    struct Parked {
        Barge_object* boat = nullptr;
        Tile_coord anchor{};
        ~Parked() { if (boat) boat->fp_resume(anchor); }
    } parked[4];
    for (int i=0; i<4; ++i) {
        auto& c = fleet[i];
        auto* b = c.boat();
        if (!b || !b->fp_driver()) continue;
        const bool cart = b->fp_driver()->get_shapenum() == 796;
        b->fp_save_rider(c.riders[0] && !cart);
        if (c.riders[0] || cart) continue;
        parked[i].anchor = b->get_tile();
        if (flying_carpet(b)) load_guest_area(b->get_map(),c.origin);
        if (!b->fp_suspend(c.origin)) return false;
        parked[i].boat = b;
    }
    window->write(checkpoint);
    return true;
}

// Called when any player crosses a chunk boundary. The moving player's
// destination is already the first anchor. Include the other viewpoints
// so caching out an area never evicts a remote player's active objects.
void u7_fp_guest_anchors(std::vector<Map_chunk*>& anchors, std::vector<Tile_coord>& players) {
    for (const auto& g : guests) {
        if (!g.actor || !g.actor->get_chunk()) continue;
        players.push_back(g.actor->get_tile());
        auto* chunk = g.actor->get_chunk();
        if (chunk != anchors.front()) anchors.push_back(chunk);
    }
    if (players.size() > 1) {
        auto* host = Game_window::get_instance()->get_main_actor()->get_chunk();
        if (host && host != anchors.front()) anchors.push_back(host);
    }
}

unsigned u7_fp_object_handle(Game_object* item) { return identify(item); }
bool u7_fp_classic_mode() { return classic; }

// Use sleep recovery without putting players in an NPC sleep schedule
// (which would walk to a bed, teleport or start a separate wake timer).
bool u7_fp_group_sleeping(Actor* actor) {
    return sleeping() && dynamic_cast<Main_actor*>(actor);
}

void u7_fp_player_hurt(Actor* actor) {
    if (ready && !classic) handle_for(actor).hurt = Game::get_ticks();
}
bool u7_fp_guided_move() { return !classic && desired.route_origin != 0; }

// Only interrupt ordinary walks. In particular, a Talk schedule is
// already bringing the NPC over to start a conversation on their own.
bool u7_fp_can_pause_for_talk(Actor* actor) {
    if (classic || !ready || actor->get_npc_num() <= 0 || actor->is_in_party()
        || !actor->get_chunk() || !actor->can_act()) return false;
    switch (actor->get_schedule_type()) {
    case Schedule::horiz_pace: case Schedule::vert_pace: case Schedule::patrol:
    case Schedule::loiter: case Schedule::wander: case Schedule::kid_games:
    case Schedule::walk_to_schedule: case Schedule::tend_shop: case Schedule::waiter:
    case Schedule::farm: case Schedule::miner: case Schedule::blacksmith:
    case Schedule::bake: case Schedule::sew: case Schedule::lab: case Schedule::desk_work:
        break;
    default:
        return false;
    }
    auto* window = Game_window::get_instance();
    auto* avatar = window->get_main_actor();
    if (actor->get_map() != avatar->get_map() || std::abs(actor->get_lift() - avatar->get_lift()) >= 5
        || actor->get_tile().square_distance_2d(avatar->get_tile()) > 25) return false;
    // Named speakers include nonhuman characters such as Sherry.
    if (actor->get_usecode() != 0x400 + actor->get_npc_num() || !actor->usecode_exists()
        || !visible(actor, avatar) || enemy(actor, avatar) || actor->get_flag(Obj_flags::charmed)
        || window->is_online() || window->in_combat() || window->get_moving_barge() || locked(window)
        || window->get_usecode()->in_usecode() || actor->in_usecode_control() || Usecode_script::find(actor)
        || (actor->get_action() && actor->get_action()->as_usecode_path())) return false;
    return !Game_object::find_door(actor->get_tile())
        && Fast_pathfinder_client::is_straight_path(avatar, actor);
}

// A sleep schedule can outlast its wake timer. Give a newly unconscious
// sleeper the normal recovery timer, also repairing old combat saves in
// which the schedule stood the NPC up despite non-positive health.
bool u7_fp_settle_knockout(Actor* actor) {
    // Sleep-immune fighters can still have combat HP in reserve.
    if (classic || !knocked_out_person(actor) || combat_reserve(actor)) return false;
    const int frame = actor->get_framenum() & 15;
    if (frame == Actor::standing)
        actor->change_frame(actor->get_dir_framenum(Actor::sleep_frame));
    else if (frame != Actor::sleep_frame)
        return false;
    actor->force_sleep();
    return true;
}

static bool in_generator_range(const Tile_coord& pos) {
    return std::max(std::abs(pos.tx - 2743), std::abs(pos.ty - 879)) <= 10;
}

static bool near_active_generator(Game_window* window, const Tile_coord& pos) {
    // The egg can stop ticking when the party leaves, and Veteran runs
    // without a warning timer. The timer alone can't establish safety.
    return in_generator_range(pos) && !window->get_usecode()->get_global_flag(3);
}

// Only the Tetrahedron's entry defence uses this cadence. Time spent
// reading, in forced movement or loading never counts against the party.
bool u7_fp_generator_fire() {
    auto* window = Game_window::get_instance();
    if (classic || combat_level == 2 || window->is_online() || Game::get_game_type() != BLACK_GATE) {
        generator = {};
        return true;
    }
    const auto pos = window->get_main_actor()->get_tile();
    if (locked(window) || !in_generator_range(pos)) {
        generator = {};
        return false;
    }
    const auto now = Game::get_ticks();
    if (!generator.period) {
        const unsigned warning = combat_level ? 3500 : 5000;
        generator = {now, warning, warning};
        return false;
    }
    const auto delta = std::min(200u, now - generator.last);
    generator.last = now;
    if (generator.remaining > delta) {
        generator.remaining -= delta;
        return false;
    }
    generator.period = generator.remaining = combat_level ? 1100 : 1700;
    return true;
}

// Keep the larger 3D view distance from giving ordinary monsters knowledge
// of a party running through other rooms. They can hear close footfalls and
// follow an existing trail farther than they can acquire a new target.
bool u7_fp_lost_trail(Actor* creature, Actor* target, bool pursuit) {
    if (classic || combat_level == 2 || !target || creature->get_schedule_type() != Schedule::combat)
        return false;
    if (creature->is_in_party()) {
        auto* window = Game_window::get_instance();
        auto* avatar = window->get_main_actor();
        if (!ready || creature == avatar || target == avatar || target->is_in_party()
            || window->is_online() || window->get_usecode()->in_usecode()
            || creature->get_flag(Obj_flags::tournament) || creature->get_flag(Obj_flags::charmed)
            || creature->in_usecode_control() || Usecode_script::find(creature)) return false;
        // A companion can always defend against an adjacent attacker.
        // Measure from the Avatar as well: successive targets mustn't
        // draw the party from one room into the next down a long corridor.
        const int range = creature->distance(target);
        if (range <= 1) return false;
        const int limit = (combat_level ? 12 : 10) + (pursuit ? 2 : 0);
        if (range > limit || avatar->distance(target) > limit) return true;
        // Occupied tiles include other companions. Someone alongside the
        // Avatar can join the same visible fight even behind a front rank.
        if (Fast_pathfinder_client::is_straight_path(creature, target)) return false;
        return creature->distance(avatar) > 5 || !Fast_pathfinder_client::is_straight_path(avatar, target);
    }
    if (!creature->is_monster() || creature->get_npc_num() >= 0
        || creature->get_shapenum() == 230 || creature->get_flag(Obj_flags::tournament)
        || creature->get_flag(Obj_flags::charmed) || creature->in_usecode_control()
        || Usecode_script::find(creature)) return false;
    auto* window = Game_window::get_instance();
    if (window->is_online() || window->in_combat() || window->get_usecode()->in_usecode()
        || (target != window->get_main_actor() && !target->is_in_party())) return false;
    const int range = creature->distance(target);
    const int hearing = (combat_level ? 5 : 4) + (pursuit ? 3 : 0);
    const int sight = (combat_level ? 13 : 10) + (pursuit ? 5 : 0);
    return range > hearing && (range > sight || !Fast_pathfinder_client::is_straight_path(creature, target));
}

// Retry an otherwise blocked party step at the height of a prone body.
// Leave the cache intact so waking, changing maps and switching to the
// overhead game never require rebuilding the monster's collision volume.
bool u7_fp_step_over(Actor* walker, Map_chunk* chunk, Tile_coord& to, int height) {
    if (classic || !ready || to.tz > 1 || !chunk->get_terrain()) return false;
    const auto* cache = chunk->get_cache();
    const int x = to.tx % c_tiles_per_chunk, y = to.ty % c_tiles_per_chunk;
    // Rule out walls, low ceilings and overlapping actors before looking
    // for a monster. Even the tallest eligible creature ends at lift 3.
    if (cache->blocking_count(x, y, 1) != 1 || (height >= 3 && cache->is_tile_occupied(x, y, 3))
        || cache->field_at(Tile_coord(to.tx, to.ty, 0))) return false;
    const auto flat = chunk->get_flat(x, y);
    if (flat.is_invalid() || flat.get_info().is_water() || flat.get_info().is_solid()
        || flat.get_info().is_poisonous()) return false;
    // An anchor can be in the next chunk. Check the whole footprint,
    // including the tiles north and west of the monster's anchor.
    for (auto* m = Monster_actor::get_first_in_world(); m; m = m->get_next_in_world()) {
        if (!m->get_flag(Obj_flags::asleep) || !m->get_chunk() || m->get_lift() != 0 || m->get_map() != walker->get_map()
            || !m->blocks(to) || !downed_monster(m)) continue;
        // A tall monster such as a drake can still be struck while down.
        // Only low, broad bodies qualify for the step-over exception.
        const auto& info = m->get_info();
        const int top = info.get_3d_height(), frame = m->get_framenum();
        if (!info.is_solid() || top <= 1 || top > 3
            || info.get_3d_xtiles(frame) <= 1 || info.get_3d_ytiles(frame) <= 1) continue;
        for (int z = 1; z <= height; ++z)
            if (cache->blocking_count(x, y, z) != (z < top ? 1 : 0)) return false;
        to.tz = 1;
        return true;
    }
    return false;
}

bool u7_fp_avoid_field(Actor* follower, const Tile_coord& to) {
    if (classic || !ready || to.tx < 0 || to.tx >= c_num_tiles || to.ty < 0 || to.ty >= c_num_tiles)
        return false;
    auto* map = follower->get_map();
    const int cx = to.tx / c_tiles_per_chunk, cy = to.ty / c_tiles_per_chunk;
    if (!map || !map->is_chunk_read(cx, cy)) return false;
    auto* chunk = map->get_chunk_unsafe(cx, cy);
    if (!chunk) return false;
    if (chunk->need_cache()->field_at(to)) return true;
    // Formation offsets can put an ally in the swamp beside a dry
    // path. Use the same gear, immunity and support checks as NPC steps.
    // Party_manager can still cross a hazard if there's no safe way out.
    if (to.tz != 0 || !chunk->get_terrain()) return false;
    bool water, poison;
    Actor::get_tile_info(follower, Game_window::get_instance(), chunk,
            to.tx % c_tiles_per_chunk, to.ty % c_tiles_per_chunk, water, poison);
    return poison;
}

bool u7_fp_monster_fade(Actor* creature) {
    auto* window = Game_window::get_instance();
    return ready && !classic && !window->is_online() && creature->is_monster()
        && creature->get_schedule_type() == Schedule::combat
        && enemy(creature, window->get_main_actor());
}

void u7_fp_kill_victory(Actor* actor) {
    if (death_link.actor == actor) death_link.victory = true;
}

void u7_fp_kill_body(Actor* actor, Dead_body* body) {
    if (death_link.actor == actor) death_link.body = identify(body);
}

// Direct combat hits and their projectile blasts pass here. Match both
// actors so scripts or retaliation nested inside attacked() cannot borrow
// the current weapon contact.
void u7_fp_weapon_hit(Game_object* from, Game_object* to, int weapon, int ammo,
        bool ranged, bool explosive) {
    const auto previous = weapon_hit;
    weapon_hit = {from, to, ranged, explosive};
    to->attacked(from, weapon, ammo, explosive);
    weapon_hit = previous;
}

static KillActor kill_actor(Actor* actor, const Tile_coord& origin) {
    const auto tile = actor->get_tile();
    const auto& info = actor->get_info();
    const int frame = actor->get_framenum();
    const auto* appearance = info.get_npc_paperdoll();
    return {identify(actor), origin.tx + Tile_coord::delta(origin.tx, tile.tx),
        origin.ty + Tile_coord::delta(origin.ty, tile.ty), tile.tz,
        actor->get_shapenum(), frame, info.get_3d_xtiles(frame), info.get_3d_ytiles(frame),
        info.get_3d_height(), actor->get_npc_num(), actor->get_dir_facing(),
        appearance ? appearance->is_npc_female() : actor->get_type_flag(Actor::tf_sex),
        info.get_shape_class() == Shape_info::human};
}

// Actor::die can clear targets and end combat before apply_damage
// returns. Snapshot only party members who can reach this very actor.
// Never ready ammo, roll an attack or advance a combat schedule here.
static void collect_assists(KillSnapshot& k, Game_window* window, Actor* attacker,
        Actor* victim, const Tile_coord& origin) {
    if (!window->in_combat()) return;
    auto* avatar = window->get_main_actor();
    Actor* party[EXULT_PARTY_MAX + 1];
    const int count = window->get_party(party, 1);
    for (int i = 0; i < count; ++i) {
        auto* member = party[i];
        if (member == attacker) continue;
        if (member == avatar) {
            // Only the player's latest command can join. Sheathing clears
            // get_target(), even if the old weapon is still recovering.
            if (strike.target.lock().get() != victim ||
                (!strike.queued && member->get_target() != victim)) continue;
        } else if (!member->is_in_party() || member->get_schedule_type() != Schedule::combat
                || member->get_target() != victim || member->get_attack_mode() == Actor::flee
                || !visible(member, avatar) || u7_fp_follower_hop(member)) continue;
        if (!member->get_chunk() || member->get_map() != victim->get_map()
            || member->get_lift() >= window->get_render_skip_lift()
            || std::abs(member->get_lift() - victim->get_lift()) > 1
            || !member->can_act() || !member->can_act_charmed() || member->in_usecode_control()
            || member->get_property(Actor::health) <= 0) continue;
        int shape;
        const auto* info = equipped(member, shape);
        const int guard = shield(member);
        if (!info && !guard) continue;
        if (member == avatar && !strike.queued && shape != strike.shape) continue;
        const auto contact = u7_fp_bed_contact(victim, member->get_tile());
        const int distance = contact.tx >= 0 ? member->distance(contact) : member->distance(victim);
        if (distance > member->get_effective_range(info)) continue;
        const bool ranged = ranged_attack(info, distance);
        if (member == avatar && ranged && !strike.aimed && info->get_uses() != Weapon_info::ranged) continue;
        if (!clear_strike(member, victim, ranged, contact)) continue;
        Game_object* ammo = nullptr;
        if (info && member->get_weapon_ammo(shape, info->get_ammo_consumed(), info->get_projectile(),
                ranged, &ammo) && !ammo) continue;
        const int projectile = ammo && info->get_ammo_consumed() >= 0 ? ammo->get_shapenum() : 0;
        k.assists.push_back({kill_actor(member, origin), outfit_of(member),
            std::max(0, shape), guard, projectile, ranged});
    }
}

// Called after a successful weapon or projectile hit roll. Bracket
// apply_damage itself, before weapon usecode runs. A tournament script,
// immunity, failed damage roll or mere knockout cannot confirm a kill.
int u7_fp_player_damage(Actor* attacker, Actor* actor, int weapon, int strength,
        int points, int type, int bias, int* xp) {
    const auto damage = [&] { return actor->apply_damage(attacker, strength, points, type, bias, xp); };
    auto* window = Game_window::get_instance();
    auto* avatar = window->get_main_actor();
    if (!ready || classic || weapon_hit.from != attacker || weapon_hit.to != actor || window->is_online()
        || !enemy(actor, avatar) || !actor->get_chunk() || actor->get_map() != avatar->get_map()
        || !attacker->get_chunk() || attacker->get_map() != avatar->get_map())
        return damage();
    const auto revision = world_revision;
    const auto origin = avatar->get_tile();
    KillSnapshot k{};
    k.killer = kill_actor(attacker, origin);
    k.victim = kill_actor(actor, origin);
    k.outfit = outfit_of(attacker);
    k.weapon = std::max(0, weapon);
    k.shield = shield(attacker);
    k.ranged = weapon_hit.ranged;
    k.explosive = weapon_hit.explosive;
    k.map = actor->get_map_num();
    k.hp = actor->get_property(Actor::health) + combat_reserve(actor);
    k.asleep = actor->get_flag(Obj_flags::asleep);
    k.downed = k.hp <= 0 && (downed_person(actor) || downed_monster(actor));
    collect_assists(k, window, attacker, actor, origin);
    const DeathLink previous = death_link;
    death_link = {actor};
    const int hits = damage();
    if (!ready || revision != world_revision) return hits;
    k.body = death_link.body;
    k.victory = death_link.victory;
    death_link = previous;
    // A blast can kill several actors in one tick. Only publish the one
    // that triggered victory, even if a fleeing enemy dies after it.
    if (hits > 0 && actor->is_dead() && (!k.explosive || k.victory)) {
        k.serial = player_kill.serial + 1;
        k.at = Game::get_ticks();
        player_kill = std::move(k);
    }
    return hits;
}

// Identify the exact model the new container replaces, even if several
// monsters fall on the same tile. The link lasts only for this survey area.
void u7_fp_fallen_body(Actor* actor, Dead_body* body) {
    const auto it = handles.find(actor);
    if (it == handles.end() || it->second.object.expired()) return;
    const auto actor_id = it->second.id;
    auto& remains = handle_for(body);
    remains.fallen_actor = actor_id;
    last_fallen_body = remains.id;
}

bool u7_fp_manual_combat(Actor* actor) {
    return !classic && actor && actor == Game_window::get_instance()->get_main_actor()
        && actor->can_act_charmed();
}

void u7_fp_sheathe(Actor* avatar) {
    if (classic) return;
    // Keep recovery after contact, but discard unused swings and queued
    // commands before the next tick can put the party back in combat.
    if (strike.queued || strike.winding) strike = {};
    strike.target.reset();
    guard_dir = -1;
    defence.lower();
    if (u7_fp_manual_combat(avatar)) avatar->set_target(nullptr);
}

bool u7_fp_direct_hit(Game_object* from, Game_object* to) {
    return manual_target && manual_target == to && from == Game_window::get_instance()->get_main_actor();
}

// Have the nearest able witness run into the line of attack. At point
// blank range there is no intervening tile, so cover the child's flank.
// Use normal collision and pathfinding, never swap or teleport actors.
static void shield_child(Actor* avatar, Actor* child, Actor** witnesses, int count) {
    const int facing = avatar->get_direction(child);
    const auto here = avatar->get_tile();
    for (int turn : {0, 1, 7}) {
        auto spot = here.get_neighbor((facing + turn) % 8);
        if (child->blocks(spot)) continue;
        Actor* nearest = nullptr;
        for (int i = 0; i < count; ++i) {
            auto* ally = witnesses[i];
            if (ally == child || !ally->get_chunk() || ally->get_map() != avatar->get_map()
                || !ally->can_act() || ally->in_usecode_control()) continue;
            if (ally->blocks(spot)) return;
            if (ally->distance(spot) > 8 || (nearest && ally->distance(spot) >= nearest->distance(spot))) continue;
            auto to = spot;
            if (!ally->is_blocked(to) && to.tz == here.tz) nearest = ally;
        }
        if (nearest && nearest->walk_path_to_tile(spot, 100, 0, 0, 1)) return;
    }
}

void u7_fp_defend_child(Actor* avatar, Actor* child, bool aimed_spell) {
    if (classic || !ready || (!aimed_spell && !strike.force) || Game::get_game_type() != BLACK_GATE
        || child == avatar || child->is_dead() || enemy(child, avatar)) return;
    // The weapon picker excludes companions. A hostile spell can still be
    // aimed directly at Spark while he is travelling with the Avatar.
    if (child->is_in_party() && Combat_schedule::is_enemy(
            avatar->get_effective_alignment(), child->get_effective_alignment())) return;
    // Match the children and nursery models in people-wardrobe.js.
    const int shape = child->get_shapenum();
    if (shape != 471 && shape != 472 && shape != 489 && shape != 965 && shape != 864) return;
    auto* window = Game_window::get_instance();
    Actor* witnesses[EXULT_PARTY_MAX];
    const int count = window->get_party(witnesses, 0);
    if (!count) return;
    // Snapshot first. Removal compacts the roster and a fresh combat
    // schedule must not inherit the party's target or its queued swings.
    for (int i = 0; i < count; ++i) {
        auto* ally = witnesses[i];
        window->get_party_man()->remove_from_party(ally);
        ally->set_flag(Obj_flags::defended_child);
        ally->set_alignment(Actor::neutral);
        ally->set_attack_mode(Actor::berserk);
    }
    avatar->set_target(nullptr);
    for (int i = 0; i < count; ++i) {
        auto* ally = witnesses[i];
        ally->set_target(avatar);
        ally->set_schedule_type(Schedule::combat);
        EM_ASM({
            Module.fpBark($0 ? '!defend-toddler' : '!defend-child', $1, $2);
        }, shape == 864, ally->get_npc_num(), ally->get_shapenum());
    }
    shield_child(avatar, child, witnesses, count);
}

void u7_fp_resisted(Actor* from, Actor* to, bool immune, int type) {
    if (!u7_fp_direct_hit(from, to)) return;
    strike.resisted = immune ? -7 : -8;
    strike.resisted_type = type;
}
bool u7_fp_power_hit(Game_object* from, Game_object* to) {
    return (strike.heavy || strike.counter) && u7_fp_direct_hit(from, to);
}
bool u7_fp_counter_hit(Game_object* from, Game_object* to) {
    return strike.counter && u7_fp_direct_hit(from, to);
}

// On Story and Adventurer, dividing a slime divides its remaining
// health. A heavy blow or parry counter prevents that split outright.
// Negative means use the original full-health clone on Veteran/classic.
int u7_fp_slime_split(Actor* from, Actor* to, int remaining) {
    if (classic || combat_level == 2 || Game_window::get_instance()->is_online()
        || (from != Game_window::get_instance()->get_main_actor() && !from->is_in_party())) return -1;
    if (remaining < 4 || u7_fp_power_hit(from, to)) return 0;
    return remaining / 2;
}

// Count the actual share only after cloning succeeded. An unseen
// parent has no prior HUD reading and needs no new object handle.
void u7_fp_slime_transfer(Actor* parent, int hp) {
    const auto it = handles.find(parent);
    if (it != handles.end() && !it->second.object.expired()) it->second.split_hp += hp;
}

// Called only at contact for a telegraphed, in-range NPC melee attack.
// One guard edge can deflect one opponent. Holding continues to block.
bool u7_fp_parry(Actor* from, Actor* to) {
    const auto now = Game::get_ticks();
    if (!defence.timed || now - defence.raised > Defence::window
        || !covers(from, to) || !enemy(from, to) || !visible(from, to)
        || !Fast_pathfinder_client::is_straight_path(from, to)) return false;
    defence.timed = false;
    defence.foe = from->weak_from_this();
    defence.last = now;
    ++defence.serial;
    ++block_serial;
    return true;
}

// Scale a weapon roll before the original armour, immunity, difficulty
// and experience calculations. Never modify scripted damage.
void u7_fp_blow(Actor* from, Actor* to, int& strength, int& points, bool physical) {
    const bool manual = u7_fp_direct_hit(from, to);
    if (physical && manual) {
        const int bonus = combat_level == 0 ? 5 : combat_level == 1 ? 3 : 0;
        if (u7_fp_power_hit(from, to)) {
            points += (points + 1) / 2;
            strength += strength / 4;
        }
        points = std::min(126, points + bonus);
    }
    // On Adventurer a single roll from the Black Sword (25 points,
    // magic damage) can otherwise kill all three brothers (24 HP).
    // Leave room for a response. A charged hit or counter breaks
    // through more of the scales. Other modes and spell scripts retain
    // their original rolls. This does not change the actor or save.
    if (ready && !classic && combat_level == 1 && to->get_npc_num() == 149
            && to->get_shapenum() == 381 && (manual || (physical && from && from->is_in_party()))
            && Game::get_game_type() == BLACK_GATE && !Game_window::get_instance()->is_online()) {
        const int limit = !manual ? 6 : u7_fp_counter_hit(from, to) ? 16 : u7_fp_power_hit(from, to) ? 13 : 9;
        const int total = strength / 3 + points;
        if (total > limit) {
            strength = strength * limit / total;
            points = std::min(points, limit - strength / 3);
        }
        return;
    }
    if (physical && manual) return;
    // Only scale ordinary hostile blows to the party in the 3D game.
    // Keep scripted damage, hazards, fixed damage and friendly fire intact.
    if (!classic && from && !from->is_in_party() && combat_level < 2) {
        auto* avatar = Game_window::get_instance()->get_main_actor();
        if ((to == avatar || to->is_in_party()) && enemy(from, avatar)) {
            // Limit the size of a single high roll, especially for a new
            // party facing several enemies at once. Exult rolls strength/3
            // plus the item bonus, then resolves protection and immunity.
            const int max_roll = std::max(2, to->get_property(Actor::strength) / (combat_level ? 3 : 8));
            const int total = strength / 3 + points;
            const int scale = std::min(combat_level ? 76 : 55, 100 * max_roll / std::max(total, 1));
            strength = (strength * scale + 50) / 100;
            points = std::clamp((points * scale + 50) / 100, 1, std::max(1, max_roll - strength / 3));
        }
    }
    if (!physical || !covers(from, to)) return;
    int shape;
    const int percent = shield(to) ? 30 : equipped(to, shape) ? 50 : 70;
    strength = (strength * percent + 50) / 100;
    points = std::max(1, (points * percent + 50) / 100);
    ++block_serial;
}

// Followers cannot choose their own timing when crossing repeated wall
// volleys. Bound the weapon roll, leaving the hit and armour rolls intact.
int u7_fp_arrow_trap(Actor* target, int points) {
    auto* window = Game_window::get_instance();
    if (classic || !ready || combat_level == 2 || window->is_online()
        || target == window->get_main_actor() || !target->is_in_party()) return points;
    const int cap = std::max(1, target->get_property(Actor::strength) / (combat_level ? 6 : 10));
    return std::min(points, cap);
}

// The floor launchers in the raised maze fire down narrow paths in both
// directions. Give the player time to turn or jump after a real launch
// is scheduled. Fire fields, spells and other missile eggs are separate.
unsigned u7_fp_cube_windup(Game_object* launcher) {
    auto* window = Game_window::get_instance();
    if (!ready || classic || combat_level == 2 || window->is_online()
        || Game::get_game_type() != BLACK_GATE || !launcher || !launcher->is_egg()
        || !launcher->get_chunk() || launcher->get_map_num() != 0) return 0;
    if (!cube_walkway(launcher->get_tile())) return 0;
    return combat_level ? 850 : 1250;
}

int u7_fp_cube_roll(Game_object* launcher, Actor* target, int points) {
    if (!u7_fp_cube_windup(launcher) || target != Game_window::get_instance()->get_main_actor()) return points;
    return std::min(points, combat_level ? 8 : 5);
}

unsigned u7_fp_impairment(Actor* from, Actor* to, int status) {
    auto* window = Game_window::get_instance();
    if (classic || !ready || combat_level == 2 || window->is_online() || !from || from == to
        || from->is_in_party() || from == window->get_main_actor()
        || (to != window->get_main_actor() && !to->is_in_party()) || to->in_usecode_control()
        || to->get_schedule_type() == Schedule::sleep) return 0;
    if (status == Obj_flags::asleep) return combat_level ? 2600 : 1500;
    return combat_level ? 3600 : 2000;
}

// Keep a running total so extra map and inventory reads cannot consume
// a tick before the route sees it. Handles reset with the loaded world.
void u7_fp_poison_loss(Actor* actor, int lost) {
    handle_for(actor).poison_loss += lost;
}

void u7_fp_fire_hit(Actor* from, Actor* avatar) {
    if (classic || !from->get_chunk() || from->get_map() != avatar->get_map()
        || !enemy(from, avatar)) return;
    fire_direction = avatar->get_direction(from);
    fire_time = Game::get_ticks();
}

// Only a hostile Death Bolt aimed at the Avatar can be guarded. A shot
// at a companion, an area effect or a scripted health change is untouched.
bool u7_fp_wardable(Game_object* from, Game_object* to) {
    auto* window = Game_window::get_instance();
    return ready && !classic && combat_level < 2 && !window->is_online() && from
        && Game::get_game_type() == BLACK_GATE && to == window->get_main_actor()
        && enemy(from->as_actor(), window->get_main_actor());
}

bool u7_fp_deflect_bolt(Game_object* from, Game_object* to) {
    if (!u7_fp_wardable(from, to) || !covers(from->as_actor(), to->as_actor())) return false;
    ++block_serial;
    return true;
}

// BG 0689 (shape 397) sets the victim to 1 HP, then deals another 50.
// Keep it a single dangerous hit on the two assisted difficulties.
int u7_fp_lich_damage(Actor* actor, int damage) {
    auto* window = Game_window::get_instance();
    if (!actor || !ready || classic || combat_level == 2 || window->is_online()
        || (actor != window->get_main_actor() && !actor->is_in_party())) return damage;
    if (damage != 50) return 0;
    const int maximum = actor->get_property(Actor::strength);
    return std::max(1, (maximum * (combat_level ? 2 : 1) + 4) / 5);
}

// A two-tile fire field can hit on every step *and* on animation ticks.
// Pace repeated burns per traveller, independent of the number of fields
// underfoot. Leave spells, dragon breath, campfires and usecode alone.
int u7_fp_field_burn(Actor* actor, int damage) {
    auto* window = Game_window::get_instance();
    if (classic || combat_level == 2 || window->is_online()) return damage;
    if (actor == window->get_main_actor()) {
        if (u7_fp_over_field()) return 0;
    } else if (!actor->is_in_party()) return damage;
    const auto now = Game::get_ticks();
    auto [it, first] = last_burn.try_emplace(actor->get_npc_num(), now);
    if (!first && now - it->second < (combat_level ? 900u : 1500u)) return 0;
    it->second = now;
    return std::min(damage, combat_level ? 2 : 1);
}

// Give each party member time to react to a group piling on. Count only
// damage that actually got past armour. A block doesn't buy invulnerability.
bool u7_fp_followup(Actor* from, Actor* to) {
    if (classic || combat_level == 2 || !from || from->is_in_party()) return false;
    auto* avatar = Game_window::get_instance()->get_main_actor();
    if ((to != avatar && !to->is_in_party()) || !enemy(from, avatar)) return false;
    const auto now = Game::get_ticks();
    auto [it, first] = last_wound.try_emplace(to->get_npc_num(), now);
    if (!first && now - it->second < (combat_level ? 440u : 950u)) return true;
    it->second = now;
    return false;
}

// Keep the original selection of the book. B can find one nested in a
// companion's bag, and a world double-click can open a loose book.
bool u7_fp_open_spellbook(Spellbook_object* book) {
    if (!ready || classic || wait_depth || gumps_open(Game_window::get_instance())) return false;
    if (const int slot = u7_fp_guest_owner()) {
        guests[slot].book = book->weak_from_this();
        return true;
    }
    open_book = book->weak_from_this();
    desired = {};
    return true;
}

// display_area is a fixed view. Its own click loop pauses the simulation.
// Keep the actual Avatar, followers and their current map untouched.
bool u7_fp_begin_vision(int x, int y) {
    if (!ready || classic || eye.active) return false;
    Tile_coord tile(x, y, 0);
    tile.fixme();
    eye = {true, tile, 0, true};
    desired = walking = {};
    return true;
}

// Wizard Eye has its own timed SDL event loop. Shift the native viewport
// and its loaded map chunks without issuing a step for the Avatar.
bool u7_fp_begin_eye() {
    if (!ready || classic) return false;
    eye = {true, Game_window::get_instance()->get_main_actor()->get_tile()};
    desired = walking = {};
    return true;
}
void u7_fp_eye_tick(unsigned long now) {
    if (!eye.active || !desired.active() || now < eye.next) return;
    auto* window = Game_window::get_instance();
    if (desired.dx > 0) window->view_right();
    if (desired.dx < 0) window->view_left();
    if (desired.dy > 0) window->view_down();
    if (desired.dy < 0) window->view_up();
    eye.pos.tx = (eye.pos.tx + desired.dx + c_num_tiles) % c_num_tiles;
    eye.pos.ty = (eye.pos.ty + desired.dy + c_num_tiles) % c_num_tiles;
    eye.next = now + (desired.dx && desired.dy ? 99 : 70);
}
void u7_fp_end_eye() {
    eye = {};
    walking = desired = {};
}

void u7_fp_activate_on(Game_object* item, Game_object* target) {
    auto* machine = Game_window::get_instance()->get_usecode();
    machine->init_conversation();
    const ScriptSelection selected(machine, target);
    item->activate();
}

// 029C asks for a destination only after walking to the workpiece
// and picking it up. Bind the original object, never a replacement.
static bool workshop_pair(Game_object* item, Game_object* station) {
    if (item->get_shapenum() != 668 || item->get_framenum() < 8 || item->get_framenum() > 15
        || station->get_lift() != 0) return false;
    const auto p = station->get_tile();
    return (station->get_shapenum() == 739 && p.tx == 2186 && p.ty == 1528)
        || (station->get_shapenum() == 991 && p.tx == 2189 && p.ty == 1521)
        || (station->get_shapenum() == 741 && p.tx == 2196 && p.ty == 1521);
}

static bool delayed_pair(Actor* avatar, Game_object* tool, Game_object* target) {
    if (workshop_pair(tool, target)) return true;
    // 032a asks for a target in a later event, after the inventory
    // activation has returned. Keep only this bucket and pile of flour.
    if (tool->get_shapenum() == 810 && tool->get_framenum() == 1)
        return target->get_shapenum() == 658 && target->get_framenum() == 0;
    if (tool->get_shapenum() == 810 && tool->get_framenum() == 2)
        return target->get_shapenum() == 331;
    return tool->get_shapenum() == 760 && tool->get_framenum() == 12
        && avatar->get_readied(lhand) == tool && target->get_shapenum() == 848
        && target->get_framenum() == 3 && Game_window::get_instance()->get_usecode()->get_global_flag(0x333);
}

Game_object* u7_fp_delayed_target(Game_object* caller, int function) {
    const auto tool = deferred_tool.tool.lock();
    if (!tool || !caller) return nullptr;
    auto* avatar = Game_window::get_instance()->get_main_actor();
    const bool workshop = tool->get_shapenum() == 668;
    if (workshop && function != 0x29c) return nullptr;
    if (caller != tool.get() && !(workshop && caller == avatar)) return nullptr;
    const auto action = std::exchange(deferred_tool, DeferredTool{});
    if (classic || Game::get_ticks() - action.started > (workshop ? 12000u : 5000u)) return nullptr;
    const auto target = action.target.lock();
    if (!target || !avatar || tool->get_outermost() != avatar || tool->inside_locked()
        || target->get_owner() || !target->get_chunk() || target->get_map() != avatar->get_map()
        || avatar->distance(target.get()) > (workshop ? 10 : 6) || !visible(target.get(), avatar)
        || !delayed_pair(avatar, tool.get(), target.get())) return nullptr;
    return target.get();
}

static bool nearby_companion(Actor* avatar, Actor* member, Barge_object* ship, int roof) {
    // The Golden Ankh's outer seats are eleven tiles apart.
    return member->is_in_party() && !member->is_dead() && member->get_chunk()
        && member->get_map() == avatar->get_map() && visible(member,avatar)
        && member->get_lift() < roof && (avatar->distance(member) <= 10 || aboard(ship,member));
}

// Inventory and the event loop use the same roster. Rebuild it for each
// action, since an actor may have left the party since the last snapshot.
std::vector<std::pair<unsigned, Actor*>> u7_fp_party(Game_window* window) {
    auto* avatar = window ? window->get_main_actor() : nullptr;
    if (!avatar || !avatar->get_chunk() || avatar->is_dead()) return {};
    std::vector<std::pair<unsigned, Actor*>> result{{0, avatar}};
    if (u7_fp_guest_owner()) return result;
    Actor* party[EXULT_PARTY_MAX];
    const int count = window->get_party(party, 0);
    auto* ship = sailing_ship(window, avatar);
    for (int i = 0; i < count; ++i) {
        auto* member = party[i];
        if (!nearby_companion(avatar,member,ship,window->get_render_skip_lift())) continue;
        result.emplace_back(identify(member), member);
    }
    return result;
}

// Count spendable coins, including nested bags, in Avatar-first order. The
// preview counts the entire balance even when a bet can only use 100 coins.
// At confirmation remember exactly which piles will fund the one table pile.
static int wager_funds(Game_window* window, const Tile_coord& dest, int amount,
                       std::vector<WagerSource>& sources) {
    int total = 0;
    bool has_gold = false;
    Game_object_shared unused;
    for (auto [carrier, actor] : u7_fp_party(window)) {
        Game_object_vector coins;
        actor->get_objects(coins, 644, c_any_qual, c_any_framenum);
        for (auto* coin : coins) {
            if (coin->inside_locked() || !coin->get_flag(Obj_flags::okay_to_take)
                || coin->get_info().has_usecode_events()) continue;
            has_gold = true;
            if (u7_fp_place_transfer(coin, dest, false, false, unused, 0) != 1) continue;
            const int quantity = coin->get_quantity();
            if (total < amount) sources.push_back({identify(coin), carrier, quantity});
            total += quantity;
        }
    }
    return has_gold && !total ? -5 : total;
}

static int place_wager(Game_window* window, const Action& action) {
    auto* avatar = window->get_main_actor();
    if (classic || avatar->get_map_num() != action.map || window->in_combat()) return -5;
    const auto& dest = action.destination;
    std::vector<WagerSource> live;
    if (wager_funds(window, dest, action.place_amount, live) < action.place_amount
        || live.size() != action.wager.size()) return -5;
    Game_object_shared_vector coins;
    for (size_t i = 0; i < live.size(); ++i) {
        const auto& old = action.wager[i];
        if (live[i].id != old.id || live[i].carrier != old.carrier
            || live[i].quantity != old.quantity) return -1;
        auto coin = resolve(old.id);
        if (!coin) return -1;
        coins.push_back(coin);
    }
    // Keep the original object and placement behavior for a single purse.
    if (coins.size() == 1) {
        Game_object_shared unused;
        return u7_fp_place_transfer(coins.front().get(), dest, false, true, unused,
                                    live.front().quantity == 1 ? 0 : action.place_amount);
    }

    // Multiple drops would collide with each other. Place a single pile
    // before consuming anything. Ordinary gold has no unreadied scripts,
    // so the debits below complete together before the first egg fires.
    auto pile = window->get_map()->create_ireg_object(644, 0);
    if (pile->modify_quantity(action.place_amount - 1) != 0) return -1;
    pile->set_flag(Obj_flags::okay_to_take);
    if (coins.front()->get_flag(Obj_flags::is_temporary)) pile->set_flag(Obj_flags::is_temporary);
    pile->move(dest);
    if (!pile->get_chunk()) return -5;
    int left = action.place_amount;
    for (const auto& coin : coins) {
        const int debit = std::min(left, coin->get_quantity());
        coin->modify_quantity(-debit);
        left -= debit;
    }
    pile->get_chunk()->activate_eggs(pile.get(), dest.tx, dest.ty, dest.tz, dest.tx, dest.ty);
    window->set_all_dirty();
    return 1;
}

// Use the inventory roster, in Avatar-first order. A cast consumes a
// single unit in place, so no equipment or stack ever has to move.
int u7_fp_reagent(Actor* caster, int frame, bool consume) {
    auto* window = Game_window::get_instance();
    if (classic || !ready || !window || caster != window->get_main_actor()) {
        if (consume) return !caster->remove_quantity(1, 842, c_any_qual, frame);
        return caster->count_objects(842, c_any_qual, frame);
    }
    int count = 0;
    for (const auto& member : u7_fp_party(window)) {
        Game_object_vector supplies;
        member.second->get_objects(supplies, 842, c_any_qual, frame);
        for (auto* item : supplies) {
            if (item->inside_locked()) continue;
            if (consume) {
                item->modify_quantity(-1);
                return 1;
            }
            count += item->get_quantity();
        }
    }
    return count;
}

// A companion can fall behind. Keep their position in the roster stable,
// but only offer inventory and click targets within the usual reach.
static void append_health(Actor* actor) {
    field("hp", actor->get_property(Actor::health));
    field("maxHp", actor->get_property(Actor::strength));
    if (const int loss = handle_for(actor).poison_loss) field("poisonLoss", loss);
}

static void append_party(Game_window* window, Actor* guest = nullptr, Barge_object* vessel = nullptr, int roof = 31) {
    Actor* party[EXULT_PARTY_MAX + 1];
    party[0] = guest ? guest : window->get_main_actor();
    const int count = 1 + followers(window,party[0],party+1);
    if (!guest) {
        roof = window->get_render_skip_lift();
        vessel = sailing_ship(window,party[0]);
    }
    state += ",\"companions\":[";
    for (int i = 0; i < count; ++i) {
        auto* actor = party[i];
        if (i) state += ',';
        state += "{\"id\":";
        number(i ? identify(actor) : 0);
        append_name(actor->get_npc_name());
        const bool near_party = !party[0]->is_dead() && (!i || nearby_companion(party[0],actor,vessel,roof));
        field("near", near_party);
        if (i && u7_fp_cooperative() && transfer_near(party[0],actor)) field("transferNear",1);
        if (!near_party && i && actor->get_chunk() && actor->get_map() == party[0]->get_map()) {
            const auto from = party[0]->get_tile(), to = actor->get_tile();
            const int dx = Tile_coord::delta(from.tx, to.tx), dy = Tile_coord::delta(from.ty, to.ty);
            field("dx", dx);
            field("dy", dy);
            field("dz", to.tz - from.tz);
            // Party shortcuts bypass the crosshair. Check the path without
            // extending the nearby roster used for food and inventory.
            if (!classic && actor->is_in_party() && !actor->is_dead() && visible(actor, party[0])
                && actor->get_lift() < roof
                && dx * dx + dy * dy <= max_spell_range * max_spell_range
                && Fast_pathfinder_client::is_straight_path(party[0], actor))
                field("spellReach", 1);
        }
        append_health(actor);
        if (const auto* hat = actor->get_readied(head)) field("headgear", hat->get_shapenum());
        if (needs_food(actor)) field("food", actor->get_property(Actor::food_level));
        if (actor->get_flag(Obj_flags::poisoned)) field("poisoned", 1);
        if (actor->get_flag(Obj_flags::paralyzed)) field("paralyzed", 1);
        if (actor->get_flag(Obj_flags::asleep)) field("asleep", 1);
        if (actor->get_flag(Obj_flags::paralyzed) || actor->get_flag(Obj_flags::asleep)) {
            if (const int ms = actor->need_timers()->fp_recovery_ms()) field("recoveryMs", ms);
        }
        if (actor->get_flag(Obj_flags::charmed)) field("charmed", 1);
        state += '}';
    }
    state += ']';
}

// A distant guest can be in a different dungeon or outside the Avatar's
// loaded neighbourhood. Check the actual player's map, including unseen
// enemies and hazards on the tile where they would sleep.
static int sleep_danger(Actor* player) {
    if (!player || !player->get_chunk() || player->is_dead()
        || player->get_property(Actor::health) <= 0) return 8;
    if (player->get_flag(Obj_flags::poisoned)) return 4;
    if (!player->can_act() || player->get_flag(Obj_flags::charmed)
        || player->get_flag(Obj_flags::freeze) || player->in_usecode_control()) return 5;
    const auto here = player->get_tile();
    // Include trap and projectile damage even after the attacker leaves.
    const unsigned hurt = handle_for(player).hurt;
    if ((hurt && Game::get_ticks() - hurt < 4000u) || u7_fp_avoid_field(player, here)
        || (!player->get_map_num() && near_active_generator(Game_window::get_instance(), here))) return 9;
    bool danger = false;
    around(player->get_map(), here, [&](Map_chunk* chunk, int x, int y) {
        if (danger || x > here.tx + 16 || y > here.ty + 16
            || x + c_tiles_per_chunk <= here.tx - 16 || y + c_tiles_per_chunk <= here.ty - 16) return;
        Object_iterator next(chunk->get_objects());
        while (auto* obj = next.get_next()) {
            auto* foe = obj->as_actor();
            if (!foe || foe == player || foe->is_in_party() || foe->is_dead()
                || std::abs(foe->get_lift() - here.tz) >= 5 || here.distance_2d(foe->get_tile()) > 16) continue;
            if ((enemy(foe, player) || foe->get_target() == player)
                && foe->get_property(Actor::health) + combat_reserve(foe) > 0) {
                danger = true;
                return;
            }
        }
    });
    return danger ? 3 : 0;
}

static int wait_blocker(Game_window* window, Actor* avatar, bool shared = false) {
    if (opening_gate()) return 1;
    for (const auto& c : fleet) if (c.boat()) return 1;
    if (shared && u7_fp_talking(-1)) return 10;
    if (!avatar || !avatar->get_chunk() || locked(window) || !can_fight(window)
        || window->is_online() || window->is_time_stopped() || pending.id
        || avatar->get_flag(Obj_flags::freeze)) return 1;
    if (window->in_combat()) return 2;
    if (window->is_hostile_nearby()) return 3;
    Actor_vector nearby;
    avatar->find_nearby_actors(nearby, c_any_shapenum, 16);
    for (auto* actor : nearby)
        if (enemy(actor, avatar) && actor->get_property(Actor::health) + combat_reserve(actor) > 0
            && std::abs(actor->get_lift() - avatar->get_lift()) < 5) return 3;
    Actor* party[EXULT_PARTY_MAX + 4];
    int count = window->get_party(party, 1);
    if (shared) {
        if (strike.queued || strike.winding || strike.remaining()) return 2;
        if (const int danger = sleep_danger(avatar)) return danger;
        for (int slot = 1; slot <= 3; ++slot) {
            const auto& g = guests[slot];
            if (!g.connected) continue;
            if (g.retire || g.respawn > Game::get_ticks()) return 8;
            if (const int danger = sleep_danger(g.actor.get())) return danger;
            if ((g.actor->get_framenum() & 15) == Actor::strike1_frame && g.attack > Game::get_ticks()) return 2;
            party[count++] = g.actor.get();
            count += followers(window,g.actor.get(),party+count);
        }
    }
    int hunger = 0;
    for (int i = 0; i < count; ++i) {
        auto* member = party[i];
        if (member->get_flag(Obj_flags::poisoned)) return 4;
        if (member->get_flag(Obj_flags::charmed) || member->get_flag(Obj_flags::paralyzed)) return 5;
        if (needs_food(member)) {
            const int food = member->get_property(Actor::food_level);
            if (food <= 9) hunger = std::max(hunger, food <= 0 ? 7 : 6);
        }
    }
    return hunger;
}

static int start_rest(Game_window* window, int hours, bool shared) {
    if (hours == -1) { hours_left = wait_reason = 0; return 0; }
    if (hours < 0 || hours > 12 || hours_left) return 1;
    const int blocked = wait_blocker(window, window->get_main_actor(), shared);
    // Only a short wait can begin hungry. Never advance starvation.
    if (!hours || (blocked && (blocked != 6 || hours > 3))) return blocked;
    waiting_hungry = blocked == 6;
    desired = {};
    if (shared) {
        if (walking.active()) window->stop_actor();
        walking = {};
        for (auto& g : guests) {
            g.heading = -1;
            g.action = 0;
            g.container.reset();
            g.book.reset();
        }
    }
    shared_sleep = shared;
    hours_left = hours;
    next_hour = Game::get_ticks() + (shared ? 470 : 0);
    wait_reason = 0;
    return 0;
}

// The normal nap script changes only the active Avatar's schedule and
// advances time directly. In co-op route beds and unfurled bedrolls to
// the same checked rest as the party panel.
static bool shared_bed(Game_object* item) {
    if (!u7_fp_cooperative() || classic || item->as_actor()) return false;
    const int shape = item->get_shapenum();
    return shape == 696 || shape == 1011 || shape == 312 || shape == 363;
}

static int bed_blocker(Actor* player, Game_object* item) {
    if (!item || !shared_bed(item) || item->get_owner() || !item->get_chunk()
        || item->get_map() != player->get_map() || player->distance(item) > 10
        || !Fast_pathfinder_client::is_grabable(player, item)) return 11;
    return Sleep_schedule::is_bed_occupied(item, player) ? 12 : 0;
}

bool u7_fp_open_container(Game_object* item) {
    if (classic || !ready || !item || item->as_actor() || !item->as_container()
        || item->inside_locked() || is_locked(item)) return false;
    auto* actor = item->get_outermost()->as_actor();
    if (actor && actor != Game_window::get_instance()->get_main_actor()) return false;
    if (const int slot = u7_fp_guest_owner()) {
        guests[slot].container = item->weak_from_this();
        return true;
    }
    loot = item->weak_from_this();
    desired = {};
    return true;
}

Game_object* u7_fp_loot() {
    if (const int slot = u7_fp_guest_owner()) return u7_fp_guest_loot(slot);
    const auto item = loot.lock();
    if (!item || is_locked(item.get()) || item->inside_locked()) return nullptr;
    auto* root = item->get_outermost();
    if (root->as_actor() && root != Game_window::get_instance()->get_main_actor()) return nullptr;
    return root->get_chunk() ? item.get() : nullptr;
}

// The 3D picker offers only Virtue Stones carried by the Avatar. Use
// the same rule when opening the book, selecting and committing a cast.
constexpr int mark_spell = 34, recall_spell = 36;

static bool stone_spell(int spell) {
    return spell == mark_spell || spell == recall_spell;
}

static bool usable_stone(Actor* avatar, int spell, Game_object* item) {
    if (!item || item->get_shapenum() != 330 || item->get_outermost() != avatar
            || item->inside_locked()) return false;
    auto* stone = item->as_virtstone();
    return stone && (spell == mark_spell || has_destination(stone));
}

static bool needs_stone(Actor* avatar, int spell) {
    if (!stone_spell(spell)) return false;
    Game_object_vector stones;
    avatar->get_objects(stones, 330, c_any_qual, c_any_framenum);
    for (auto* item : stones)
        if (usable_stone(avatar, spell, item)) return false;
    return true;
}

// Black Gate's set_to_attack spells use these weapon shapes. Check the
// same range as combat before do_spell spends mana and reagents. Spells
// that act directly on the selection can use the full aiming distance.
static int spell_range(int spell) {
    int weapon;
    switch (spell) {
    case 2:  weapon = 540; break; // Douse
    case 6:  weapon = 280; break; // Ignite
    case 18: weapon = 856; break; // Fire Blast
    case 22: weapon = 443; break; // Telekinesis
    case 24: weapon = 281; break; // Curse
    case 28: weapon = 408; break; // Paralyze
    case 30: weapon = 424; break; // Poison
    case 31: weapon = 72;  break; // Sleep
    case 33: weapon = 807; break; // Lightning
    case 40: weapon = 80;  break; // Charm
    case 43: weapon = 78;  break; // Explosion
    case 57: weapon = 527; break; // Death Bolt
    case 58: weapon = 621; break; // Delayed Blast
    case 60: weapon = 399; break; // Energy Mist
    case 65: weapon = 639; break; // Death Vortex
    case 70: weapon = 287; break; // Swordstrike
    default: return max_spell_range;
    }
    const auto* info = ShapeID::get_info(weapon).get_weapon_info();
    return info ? info->get_range() : 10;
}

// Scope the extra reach to this usecode prompt, including wands used
// directly in the world. Rudyom's script attacks blackrock with weapon
// 704. Its separate Black Gate branch relies on nearby barrier checks.
bool u7_fp_click_on_item(int function, int& x, int& y) {
    TargetReach reach;
    if (!classic && Game::get_game_type() == BLACK_GATE) {
        if (function >= BaseSpellsUsecode && function < BaseSpellsUsecode + 72) {
            reach.spell = function - BaseSpellsUsecode;
            reach.range = spell_range(reach.spell);
        } else if (function == 771) {
            if (const auto* blast = ShapeID::get_info(704).get_weapon_info())
                reach.blackrock = blast->get_range();
        } else if (function == 629 || function == 630) {
            if (const auto* wand = ShapeID::get_info(function).get_weapon_info())
                reach.range = wand->get_range();
        }
    }
    const auto previous = std::exchange(target_reach, reach);
    const bool picked = Get_click(x, y, Mouse::greenselect, nullptr, true);
    target_reach = previous;
    return picked;
}

// Called from Get_click, once per suspended script frame. The coordinates
// also let legacy callers that only accept a screen point work as before.
// Return -1 for Escape, 0 to keep waiting, or 1 for a confirmed target.
int u7_fp_poll_target(int& x, int& y) {
    if (!selection.pending) return 0;
    selection.pending = false;
    if (selection.cancelled) return -1;
    auto* window = Game_window::get_instance();
    if (selection.ground) {
        x = (selection.tile.tx - window->get_scrolltx()) * c_tilesize;
        y = (selection.tile.ty - window->get_scrollty()) * c_tilesize;
    } else if (auto item = selection.object.lock()) {
        window->get_shape_location(item->get_outermost(), x, y);
        selection.tile = item->get_outermost()->get_tile();
    } else return 0;
    selection.resolved = true;
    return 1;
}

bool u7_fp_selected_target(Game_object*& item, Tile_coord& tile) {
    if (!selection.resolved) return false;
    tile = selection.tile;
    item = selection.object.lock().get();
    selection = {};
    return true;
}

// A manual spell already asked for this click before spending supplies.
// Only its own script may take it, including a ground tile with no object.
bool u7_fp_spell_target(int function, Game_object*& item, Tile_coord& tile) {
    return selection.spell_function == function && u7_fp_selected_target(item, tile);
}

// Black Gate's potion function (0x154) can waste a bottle even when
// click_on_item returns nothing. Aim first. On confirmation, feed that
// one click to the original script, including its theft and waste checks.
static void aim_potion(Game_window* window, const Game_object_shared& potion) {
    int x = 0, y = 0;
    if (!Get_click(x, y, Mouse::greenselect, nullptr, true)) return;
    auto pick = std::exchange(selection, Selection{});
    if (!pick.resolved || classic || potion->inside_locked()
            || potion->get_outermost() != window->get_main_actor() || !window->main_actor_can_act()) return;
    if (pick.ground) {
        const ScriptSelection selected(window->get_usecode(), pick.tile);
        potion->activate();
    } else if (auto recipient = pick.object.lock()) {
        const ScriptSelection selected(window->get_usecode(), recipient.get());
        potion->activate();
    }
}

// All 72 Black Gate spells call the same usecode check (0906). It
// fizzles under sparkle weather, after Exult has charged the caster.
static bool magic_suppressed() {
    return Game_window::get_instance()->get_effects()->get_weather() == 3;
}

// Use the same casting rules for hosts and guests. Get the target before
// do_spell spends the caster's mana and consumes reagents.
static int cast_spell(Actor* avatar, Spellbook_object* book, int spell) {
    if (magic_suppressed() || needs_stone(avatar, spell) || !book->can_do_spell(avatar, spell)) {
        EM_ASM({ Module.fpCast(-1); });
        return -13;
    }
    if (EM_ASM_INT({ return Module.fpAimSpell($0); }, spell) || stone_spell(spell)) {
        const int function = BaseSpellsUsecode + spell;
        int x = 0, y = 0;
        if (!u7_fp_click_on_item(function, x, y) || !selection.resolved
                || (stone_spell(spell) && !usable_stone(avatar, spell, selection.object.lock().get()))) {
            selection = {};
            return 0;
        }
        selection.spell_function = function;
    }
    EM_ASM({ Module.fpCast($0); }, spell);
    book->do_spell(avatar, spell, true);
    selection = {};
    return 1;
}

namespace {
// Only the room owner resolves object handles. Never trust a guest's idea
// of where an object is, who owns it or whether its container is still open.
int guest_interact(Game_window* window, Guest& g, const Guest_request& r) {
    auto* actor = g.actor.get();
    // Resolve the whole party under the host's identity. The guest
    // requests a duration, never a list of players or a safety verdict.
    if (r.verb == 28) {
        if (r.arg < 1 || r.arg > 12) return -5;
        if (r.id) {
            if (const int error = bed_blocker(actor, resolve(r.id).get())) return -20 - error;
        }
        const int error = start_rest(window, r.arg, true);
        return error ? -20 - error : 1;
    }
    U7_guest_scope scope(actor);
    const int slot = u7_fp_guest_owner();
    if (!slot || window->get_main_actor() != actor || !window->main_actor_can_act()) return -5;
    if (r.verb == 22 || r.verb == 23) {
        g.container.reset();
        return 1;
    }
    if (r.verb == 26) {
        auto* book = actor->find_item(761, c_any_qual, c_any_framenum);
        if (!book || book->inside_locked() || !book->as_spellbook()) return -12;
        return u7_fp_open_spellbook(book->as_spellbook()) ? 1 : -5;
    }
    const auto item = resolve(r.id);
    if (!item || item->inside_locked() || dynamic_cast<Main_actor*>(item.get()) || item->as_egg()) return -1;
    auto* chest = u7_fp_guest_loot(slot);
    if (r.verb == take_offline_verb) return u7_fp_offline_transfer(actor,item.get(),r.arg);
    if ((r.verb >= 1 && r.verb <= 6) || r.verb == 8) {
        if (r.verb == 4 && (r.arg < -2 || r.arg > 18)) return -4;
        if (r.verb == 6 && (r.arg < 0 || r.arg > 7)) return -5;
        return u7_fp_transfer(r.verb, item.get(), chest, r.arg);
    }
    const bool mine = item->get_outermost() == actor;
    if (r.verb == 27) {
        auto* book = item->as_spellbook();
        if (!book || g.book.lock() != item) return -1;
        g.book.reset();
        if (!mine && (item->get_owner() || !item->get_chunk() || item->get_map() != actor->get_map()
            || actor->distance(item.get()) > 10 || !Fast_pathfinder_client::is_grabable(actor, item.get()))) return -5;
        const auto valid = [book](int n){return n == -1 || (n >= 0 && n < 72 && book->has_spell(n));};
        if (!valid(r.arg) || !valid(r.x)) return -13;
        book->fp_bookmark(r.arg);
        return r.x < 0 ? 1 : cast_spell(actor, book, r.x);
    }
    if (r.verb == 7) {
        if (item->get_shapenum() == 641 || (!mine && !u7_fp_is_shared_quest_item(item.get()) && (!chest ||
            !u7_fp_can_read_scroll(actor, item.get(), chest)))) return -1;
        g.container.reset();
        window->get_usecode()->init_conversation();
        if (item->get_shapenum() == 340) aim_potion(window, item);
        else if (item->get_shapenum() == 377) {
            const ScriptSelection selected(window->get_usecode(), actor);
            item->activate();
        } else if (!is_locked(item.get()) || unlock(window, actor, item.get())) item->activate();
        return 1;
    }
    if (r.verb == 24 || r.verb == 25) {
        const bool world = r.verb == 25;
        const int shape = item->get_shapenum();
        const bool offering = (shape == 981 || shape == 726 || shape == 955) && u7_fp_is_shared_quest_item(item.get());
        if (world ? item->get_owner() != nullptr : !mine && !offering) return -1;
        if (r.x < -c_num_tiles || r.x >= 2*c_num_tiles || r.y < -c_num_tiles ||
            r.y >= 2*c_num_tiles || r.z < 0 || r.z > 255) return -5;
        Tile_coord dest(r.x,r.y,r.z);
        dest.fixme();
        Game_object_shared pedestal;
        const int amount = r.arg == 1 ? 1 : 0;
        const int check = u7_fp_place_transfer(item.get(), dest, world, false, pedestal, amount);
        if (check != 1) return check;
        return u7_fp_place_transfer(item.get(), dest, world, true, pedestal, amount);
    }
    if (item->get_owner() || !item->get_chunk() || item->get_map() != actor->get_map()
        || actor->distance(item.get()) > 10 || !visible(item.get(), actor)
        || item->get_lift() >= window->get_render_skip_lift()) return -5;
    g.container.reset();
    if (r.verb == 21) return u7_fp_transfer(1, item.get(), nullptr, -1);
    if (!item->as_actor() && !Fast_pathfinder_client::is_grabable(actor, item.get())) return -5;
    if (r.verb == 12) {
        Game_object* pick = nullptr;
        if (!accepts_pick(item.get()) || !carried_picks(actor, &pick)) return -9;
        window->get_usecode()->init_conversation();
        const ScriptSelection selected(window->get_usecode(), item.get());
        pick->activate();
        return is_locked(item.get()) ? -10 : 1;
    }
    if (r.verb != 20) return -1;
    // Resolve a guest's pedestal interaction against the one real prism.
    if (item->get_shapenum() == 577 && item->get_framenum() < 3) {
        if (auto* prism = u7_fp_shared_find(981,c_any_qual,item->get_framenum())) {
            auto destination = item->get_tile();
            destination.tz += 2;
            Game_object_shared support;
            const int check = u7_fp_place_transfer(prism,destination,false,false,support,0);
            if (check != 1 || support != item) return check == 1 ? -1 : check;
            return u7_fp_place_transfer(prism,destination,false,true,support,0);
        }
    }
    if (shared_bed(item.get())) {
        const int error = bed_blocker(actor, item.get());
        return error ? -20 - error : 3;
    }
    if (const int result = u7_fp_begin_talk(slot, actor, item.get())) return result;
    window->get_usecode()->init_conversation();
    const auto previous = key_result;
    const bool activate = !is_locked(item.get()) || unlock(window, actor, item.get());
    key_result = previous;
    if (activate) item->activate();
    return 1;
}
} // namespace

// Keep a record of the dialogue heard on this adventure. Scripted scenes
// can run before the first rendered frame or before a full object snapshot.
// The world, the host and each guest may have a different open transcript.
static bool transcripts[5]{};
static bool& transcribing() { return transcripts[1 + u7_fp_talk_context()]; }
void u7_fp_statement(int face, const char* msg) {
    auto* window = Game_window::get_instance();
    auto* avatar = window ? window->get_main_actor() : nullptr;
    if (!avatar || !msg || !*msg) return;
    const auto pos = avatar->get_tile();
    auto* clock = window->get_clock();
    // Use the display name permitted at this stage of the introduction.
    // Some special faces have no corresponding actor.
    auto* npc = window->get_npc(face);
    const std::string name = npc && npc->get_chunk() && npc->distance(avatar) < 52
        ? npc->get_name() : "";
    EM_ASM({
        Module.fpStatement?.($0, UTF8ToString($1), UTF8ToString($2),
            $3, $4, $5, $6, $7, $8, $9);
    }, face, name.c_str(), msg, clock->get_day(), clock->get_hour(), clock->get_minute(),
        pos.tx, pos.ty, avatar->get_map_num(), int(window->is_in_dungeon() != 0));
    transcribing() = true;
}

void u7_fp_end_conversation() {
    if (!transcribing()) return;
    transcribing() = false;
    EM_ASM({ Module.fpConversationEnded?.(); });
}

extern "C" {
EMSCRIPTEN_KEEPALIVE int u7_fp_flag(int id) {
    if (!ready || id < 0 || id > c_last_gflag) return 0;
    return Game_window::get_instance()->get_usecode()->get_global_flag(id);
}

EMSCRIPTEN_KEEPALIVE int u7_fp_elapsed_hours(int index) {
    if (!ready || index < 0) return -1;
    auto* window = Game_window::get_instance();
    const int start = window->get_usecode()->fp_timer_start(index);
    return start < 0 ? -1 : static_cast<int>(window->get_clock()->get_total_hours()) - start;
}

// An unavailable compass destination can also mean someone is invisible
// or on another map. Only actual deaths settle the bets in Jhelom.
EMSCRIPTEN_KEEPALIVE int u7_fp_dead(int id) {
    if (!ready || id <= 0) return 0;
    auto* actor = Game_window::get_instance()->get_npc(id);
    return actor && actor->is_dead();
}

// Compass destinations use the current schedule, even for someone who
// moved while the party was away. Do not load chunks or move any actor.
EMSCRIPTEN_KEEPALIVE int u7_fp_guide(int id) {
    if (!ready || id <= 0) return -1;
    auto* window = Game_window::get_instance();
    auto* actor = window->get_npc(id);
    if (!actor || !actor->get_chunk() || actor->is_dead() || actor->get_map_num() != 0
        || !visible(actor, window->get_main_actor())) return -1;
    const auto pos = actor->get_tile();
    if (pos.tx < 0 || pos.ty < 0 || pos.tx >= c_num_tiles || pos.ty >= c_num_tiles) return -1;
    return pos.tx + pos.ty * 4096;
}

// The conversations leave the two friends wandering in different
// buildings, and the prisoners' only daily destination is their cell.
// Change just one existing shift once the corresponding exchange has
// actually been heard. Let Exult handle paths, arrival and persistence.
EMSCRIPTEN_KEEPALIVE void u7_fp_visit(int id) {
    if (!ready || classic || eye.active || hours_left || Game::get_game_type() != BLACK_GATE) return;
    auto* window = Game_window::get_instance();
    if (locked(window) || window->in_combat()) return;
    auto* uc = window->get_usecode();
    const bool prisoner = id == 220 || id == 240;
    int shift, x, y, duty;
    if (id == 132 && uc->get_global_flag(0x1cd)) {
        // Share the evening meal with Constance.
        shift = 6; x = 2138; y = 2247; duty = Schedule::eat;
    } else if (id == 226 && uc->get_global_flag(0x2a6)) {
        // Stay at the tavern for Mole's 9 pm visit.
        shift = 7; x = 1606; y = 1825; duty = Schedule::eat_at_inn;
    } else if (prisoner && uc->get_global_flag(id == 220 ? 0x2e2 : 0x2e1)) {
        shift = 0; x = id == 220 ? 1541 : 1563; y = 1771; duty = Schedule::loiter;
    } else return;
    auto* actor = window->get_npc(id);
    if (!actor || !actor->get_chunk() || actor->get_map_num() || actor->is_dead()
        || actor->is_in_party() || actor->in_usecode_control()
        || actor->get_flag(Obj_flags::charmed) || actor->get_schedule_type() == Schedule::combat) return;
    Schedule_change* list = nullptr;
    int count = 0;
    actor->get_schedules(list, count);
    const Tile_coord dest(x, y, 0);
    for (int i = 0; i < count; ++i) {
        if (list[i].get_time() != shift) continue;
        if (list[i].get_pos() == dest && list[i].get_type() == duty) return;
        if (prisoner) {
            // Unlocking the door alone sets the flag. The bars still
            // need to be open before he can set out.
            if (actor->distance(window->get_main_actor()) > 40 || !actor->can_act()) return;
            const auto gate = Tile_coord(id == 220 ? 1546 : 1560, 1759, 0);
            if (auto* door = Game_object::find_door(gate); door && door->is_closed_door()) return;
        }
        actor->set_schedule_time_location(shift, x, y);
        actor->set_schedule_time_type(shift, duty);
        if (prisoner || window->get_clock()->get_hour() / 3 == shift)
            actor->set_schedule_and_loc(duty, dest, 0);
        return;
    }
}

// Surface guidance can examine the next stretch of road. Query the same
// collision cache as a walking step without moving the actor, paging in an
// unexplored chunk, triggering an egg or opening a door. Positive results
// include the support height so a bridge can cross otherwise blocked water.
EMSCRIPTEN_KEEPALIVE int u7_fp_footing(int x, int y, int lift) {
    if (!ready || x < 0 || y < 0 || x >= c_num_tiles || y >= c_num_tiles
        || lift < 0 || lift > 31) return -1;
    auto* window = Game_window::get_instance();
    auto* avatar = window->get_main_actor();
    if (!avatar || !avatar->get_chunk() || avatar->get_map_num() != 0) return -1;
    const auto pos = avatar->get_tile();
    if (std::abs(pos.tx - x) > radius || std::abs(pos.ty - y) > radius) return -1;
    auto* map = avatar->get_map();
    const int cx = x / c_tiles_per_chunk, cy = y / c_tiles_per_chunk;
    if (!map->is_chunk_read(cx, cy)) return -1;
    auto* chunk = map->get_chunk_unsafe(cx, cy);
    if (!chunk || !chunk->get_terrain()) return -1;
    Tile_coord next(x, y, lift);
    if (avatar->is_blocked(next)) {
        auto* door = Game_object::find_door(Tile_coord(x, y, lift));
        if (door && door->is_closed_door() && !is_locked(door)) return -2;
        return -1;
    }
    if (!classic && chunk->need_cache()->field_at(next)) return -1;
    if (next.tz == 0) {
        const int tx = x % c_tiles_per_chunk, ty = y % c_tiles_per_chunk;
        if (chunk->get_flat(tx, ty).is_invalid()) return -1;
        bool water, poison;
        Actor::get_tile_info(nullptr, window, chunk, tx, ty, water, poison);
        if (poison) return -1;
    }
    return next.tz;
}

// The pilot's ground view and the clearing search need the same tile data.
// 0 clear, 1 water, 2 obstruction or unknown, 3 poison. Never load a chunk
// for the overlay. The original landing script still rechecks the barge.
static char landing_tile(Game_map* map, int x, int y, int lift) {
    if (x < 0 || y < 0 || x >= c_num_tiles || y >= c_num_tiles) return '2';
    const int cx = x / c_tiles_per_chunk, cy = y / c_tiles_per_chunk;
    if (!map->is_chunk_read(cx, cy)) return '2';
    auto* chunk = map->get_chunk_unsafe(cx, cy);
    const int u = x % c_tiles_per_chunk, v = y % c_tiles_per_chunk;
    if (!chunk || !chunk->get_terrain() || chunk->get_flat(u, v).is_invalid()) return '2';
    const auto& flat = chunk->get_flat(u, v).get_info();
    if (flat.is_water()) return '1';
    if (chunk->get_highest_blocked(lift, u, v) != -1) return '2';
    return flat.is_poisonous() ? '3' : '0';
}

// The normal probe stops below the deck so it won't hit the carpet
// itself. Include the roofs it can now fly over in both landing views.
static std::string landing_area(Game_map* map, Barge_object* ship, const TileRect& area, bool wrap) {
    std::string ground(area.w * area.h, '2');
    const int lift = ship->get_lift();
    for (int j = 0; j < area.h; ++j) {
        for (int i = 0; i < area.w; ++i) {
            const int x = area.x + i, y = area.y + j;
            ground[j * area.w + i] = landing_tile(map, wrap ? x % c_num_tiles : x,
                                                  wrap ? y % c_num_tiles : y, lift);
        }
    }
    for (const auto& roof : ship->fp_castle_roofs(area)) {
        for (int j = roof.y; j < roof.y + roof.h; ++j)
            std::fill_n(ground.begin() + (j - area.y) * area.w + (roof.x - area.x), roof.w, '2');
    }
    return ground;
}

// Score possible stops for the flying carpet. Read only the local surface.
// x,y are the desired coordinates of the Avatar's seat. The carpet's
// southeast corner is offset from that seat and moves whenever it turns.
// Build a summed area table once on approach, so each candidate tests the
// entire rotated footprint in constant time. The landing script still owns
// the decision to descend and checks again for moving obstructions.
EMSCRIPTEN_KEEPALIVE int u7_fp_landing(int x, int y) {
    if (!ready || x < 0 || y < 0 || x >= c_num_tiles || y >= c_num_tiles) return -1;
    auto* window = Game_window::get_instance();
    auto* avatar = window->get_main_actor();
    if (!avatar || !avatar->get_chunk() || avatar->get_map_num() != 0) return -1;
    auto* ship = sailing_ship(window, avatar);
    if (!flying_carpet(ship) || changing_altitude(ship)
        || ship->get_lift() <= 0) return -1;
    const auto pos = avatar->get_tile();
    const auto anchor = ship->get_tile();
    const int w = ship->get_xtiles(), h = ship->get_ytiles();
    const int right = Tile_coord::delta(pos.tx, anchor.tx);
    const int bottom = Tile_coord::delta(pos.ty, anchor.ty);
    if (right < 0 || right >= w || bottom < 0 || bottom >= h) return -1;
    auto* map = avatar->get_map();
    constexpr int width = 2 * radius + 1, stride = width + 1;
    const int left = pos.tx - radius, top = pos.ty - radius;
    const auto ground = landing_area(map, ship, TileRect(left, top, width, width), false);
    std::vector<int> table(stride * stride);
    for (int j = 0; j < width; ++j) {
        int row = 0;
        for (int i = 0; i < width; ++i) {
            row += ground[j * width + i] != '0';
            const int k = (j + 1) * stride + i + 1;
            table[k] = table[k - stride] + row;
        }
    }
    int best = -1, score = -1;
    for (int j = h; j <= width; ++j) {
        for (int i = w; i <= width; ++i) {
            const int k = j * stride + i;
            if (table[k] - table[k - w] - table[k - h * stride] + table[k - h * stride - w]) continue;
            const int a = left + i - 1 - right, b = top + j - 1 - bottom;
            const int dx = x - a, dy = y - b;
            // Avoid steering to a clearing on a distant shore. Break ties
            // by preferring the shorter flight from the current position.
            if (dx * dx + dy * dy > 36 * 36) continue;
            const int cost = (dx * dx + dy * dy) * 128 + std::abs(pos.tx - a) + std::abs(pos.ty - b);
            if (best < 0 || cost < score) {
                best = a + b * 4096;
                score = cost;
            }
        }
    }
    return best;
}

// Recurring journal checks need no item art or serialized inventories.
// Use the same whole-party count as the original quest scripts.
EMSCRIPTEN_KEEPALIVE int u7_fp_party_count(int shape, int frame, int quality) {
    if (!ready || shape < 0) return 0;
    Actor* party[EXULT_PARTY_MAX + 1];
    const int count = Game_window::get_instance()->get_party(party, 1);
    int total = 0;
    for (int i = 0; i < count; ++i)
        total += party[i]->count_objects(shape, quality < 0 ? c_any_qual : quality,
                frame < 0 ? c_any_framenum : frame);
    for (const auto& item : u7_fp_shared_quest_items()) {
        if (item->get_shapenum() != shape || (quality >= 0 && item->get_quality() != quality)
            || (frame >= 0 && (item->get_framenum() & 31) != frame)) continue;
        if (std::find(party,party+count,item->get_outermost()) == party+count)
            total += item->get_quantity();
    }
    return total;
}
EMSCRIPTEN_KEEPALIVE int u7_fp_party_has(int shape, int frame, int quality) {
    return u7_fp_party_count(shape, frame, quality) > 0;
}
// The stable trigger indicates proximity. A player can walk past the
// evidence or ask the mayor about it before picking anything up.
EMSCRIPTEN_KEEPALIVE int u7_fp_stable_key() {
    return u7_fp_party_has(641, -1, 253);
}

static void append_sky(Game_window* window) {
    auto* clock = window->get_clock();
    field("day", clock->get_day());
    field("hour", clock->get_hour());
    field("minute", clock->get_minute());
    field("weather", window->get_effects()->get_weather());
    field("lightning", lightning_serial);
    field("fog", clock->get_weather_fog() > 0);
    field("overcast", clock->get_weather_overcast() > 0);
}

static const char* append_view(Game_map* map, Actor* viewer, const Tile_coord& pos,
        int detailed, Barge_object* ship, bool bulk) {
    append_gates();
    state += ",\"terrain\":[";
    if (detailed) append_terrain(map, pos, detailed == 2);
    state += "],\"objects\":[";
    if (bulk) scene_props.clear();
    append_objects(map, viewer, pos, detailed, ship, bulk);
    state += "]}";
    if (bulk) {
        EM_ASM({
            Module.fpSceneProps = HEAP32.subarray($0 >> 2, ($0 >> 2) + $1);
        }, scene_props.data(), scene_props.size());
    }
    return state.c_str();
}

static void append_ship(Game_window* window, Actor* avatar, Game_map* map, const Tile_coord& pos,
        Barge_object* ship, bool boarding, bool flying, bool steering) {
    const auto anchor = ship->get_tile();
    state += ",\"ship\":{\"id\":";
    number(identify(ship));
    const auto* c = crew_of(ship);
    auto* controls = c ? ship->fp_driver() : ship->fp_controls();
    if (c) {field("pilot", c->pilot);field("cart", controls->get_shapenum()==796);}
    field("sail", identify(controls));
    field("z", anchor.tz);
    if (controls->get_shapenum() == 840) {
        field("carpet", 1);
        field("descending", !c && window->get_moving_barge() != ship);
        field("landable", !boarding && ship->okay_to_land());
        if (!boarding && flying) {
            state += ",\"ground\":\"";
            state += landing_area(map, ship, ship->get_tile_footprint(), true);
            state += '"';
        }
    }
    field("x", pos.tx + Tile_coord::delta(pos.tx, anchor.tx));
    field("y", pos.ty + Tile_coord::delta(pos.ty, anchor.ty));
    field("w", ship->get_xtiles());
    field("d", ship->get_ytiles());
    field("dir", ship->fp_heading());
    field("blocked", c ? c->blocked : steering && helm.blocked);
    state += ",\"captain\":";
    append_object(avatar, pos.tx, pos.ty, true);
    state += '}';
}

static const char* read_state(int detailed, bool bulk) {
    auto* window = Game_window::get_instance();
    auto* avatar = window ? window->get_main_actor() : nullptr;
    // Setup can enter the opening conversation before Handle_events starts.
    if ((!ready && !wait_depth) || !avatar || !avatar->get_chunk()) {
        return wait_depth ? "{\"ready\":0,\"dialog\":1}" : "{\"ready\":0,\"dialog\":0}";
    }
    auto* map = eye.vision ? window->get_map() : avatar->get_map();
    const auto pos = eye.active ? eye.pos : avatar->get_tile();
    // The captain and ship handles belong to this snapshot too.
    if (detailed) ++generation;
    state = "{\"ready\":1";
    field("x", pos.tx);
    field("y", pos.ty);
    field("z", pos.tz);
    field("map", map->get_num());
    field("revision", world_revision);
    append_kill(map->get_num());
    if (last_fallen_body) field("lastFallenBody", last_fallen_body);
    field("difficulty", combat_level);
    if (generator.period && !eye.active && !locked(window)
        && near_active_generator(window, pos)) {
        field("generatorCharge", 100 - generator.remaining * 100 / generator.period);
    }
    if (fire_direction >= 0 && Game::get_ticks() - fire_time < 1550u)
        field("fireFrom", fire_direction);
    else fire_direction = -1;
    field("radius", radius);
    field("workItems", 1);
    append_health(avatar);
    field("level", avatar->get_level());
    // The resurrection script restores hit points before it releases the
    // dead flag. Ordinary sleep and temporary knockout have no such flag.
    if (avatar->is_dead()) field("dead", 1);
    if (sleeping() || avatar->get_flag(Obj_flags::asleep)) field("asleep", 1);
    field("mana", avatar->get_property(Actor::mana));
    field("maxMana", avatar->get_property(Actor::magic));
    if (recovery.interval && recovery.mana == avatar->get_property(Actor::mana)) {
        field("manaPeriod", recovery.interval);
        field("manaProgress", recovery.elapsed);
    }
    append_party(window);
    field("waitHours", hours_left);
    field("waitReason", wait_reason);
    if (window->is_special_light()) field("magicLight", 1);
    if (avatar->get_light_source() > 0) field("torch", 1);
    if (eye.active) field("wizardEye", 1);
    if (eye.vision) field("vision", 1);
    if (pending.verb == magic_verb) field("spellPending", 1);
    if (const auto book = open_book.lock()) field("spellbook", identify(book.get()));
    append_sky(window);
    field("combat", window->in_combat());
    int shape;
    const auto* info = equipped(avatar, shape);
    field("weapon", std::max(0, shape));
    field("shield", shield(avatar));
    append_outfit(avatar);
    for (int slot : {lfinger, rfinger}) {
        const auto* item = avatar->get_readied(slot);
        if (item && item->get_shapenum() == 759 && item->get_framenum() == 1) {
            field("etherealRing", 1);
            break;
        }
    }
    field("ranged", info && info->get_uses() == Weapon_info::ranged);
    if (info && (info->get_uses() == Weapon_info::poor_thrown || info->get_uses() == Weapon_info::good_thrown))
        field("throwBeyond", info->get_range());
    field("reach", avatar->get_effective_range(info));
    field("swing", swing_serial);
    field("strike", strike.result);
    if (strike.result == -7) field("resistedType", strike.resisted_type);
    field("attackDuration", strike.duration);
    field("impactMs", strike.impact);
    field("attackMs", strike.remaining());
    field("heavy", strike.heavy);
    field("guard", guarding());
    field("blocks", block_serial);
    field("parries", defence.serial);
    field("parryWindow", Defence::window);
    if (strike.counter) field("counter", 1);
    if (const int remaining = defence.left()) {
        const auto foe = defence.foe.lock();
        if (foe && enemy(foe->as_actor(), avatar) && visible(foe.get(), avatar)) {
            field("counterMs", remaining);
            field("counterTarget", identify(foe.get()));
        }
    }
    if (walking.run && walking.active() && sprint_danger) field("sprintDanger", 1);
    if (walking.run && walking.active() && sprint_limited) field("sprintLimited", 1);
    if (window->in_combat()) append_opponent(avatar, window->get_render_skip_lift());
    // On restore the original renderer samples the cave below a flying
    // party. Keep the 3D camera outdoors for this surface vehicle only.
    auto* ship = eye.active ? nullptr : mount(0);
    if (!eye.active && !ship) ship = sailing_ship(window, avatar);
    append_players(window, ship);
    const bool flying = flying_carpet(ship) && !avatar->get_map_num();
    field("inside", !eye.vision && !flying && window->is_main_actor_inside());
    field("dungeon", !eye.vision && !flying && window->is_in_dungeon() != 0);
    field("skipLift", eye.vision ? 4 : flying ? 255 : window->get_render_skip_lift());
    field("gump", gumps_open(window));
    field("dialog", wait_depth != 0 || u7_fp_talking(0));
    if (target_reach.range != 10) field("targetRange", target_reach.range);
    if (target_reach.blackrock) field("blackrockRange", target_reach.blackrock);
    // The native boarding script lets each party member walk to a seat.
    // Its temporary captain is not part of a save until the ship is active.
    const bool boarding = changing_altitude(ship) || (!ship && u7_fp_is_sailor(boarding_sail.lock().get()));
    if (boarding) field("boarding", 1);
    field("locked", gates[0].opening() || sleeping() || u7_fp_talking(0) || locked(window) || boarding || eye.active);
    const bool steering = ship && helm.vessel.lock().get() == ship;
    field("moving", window->is_moving() || (steering && desired.active() && !helm.blocked));
    if (ship) {
        append_ship(window, avatar, map, pos, ship, boarding, flying, steering);
    } else if (!eye.active) {
        state += ",\"hero\":";
        append_object(avatar, pos.tx, pos.ty, true);
    }
    state += u7_fp_jump_state();
    field("take", take_result);
    if (take_result < 0 && transfer_result == -2) field("takeExcess", take_excess);
    field("keyResult", key_result);
    field("transfer", transfer_result);
    auto* container = u7_fp_loot();
    field("loot", container ? identify(container) : 0);
    if (!classic && gumps_open(window)) state += u7_fp_panels(window);
    return append_view(map, avatar, pos, detailed, ship, bulk);
}

EMSCRIPTEN_KEEPALIVE const char* u7_fp_state(int detailed) {
    U7_guest_scope host(u7_fp_guest_owner() ? Game_window::get_instance()->get_npc(0) : nullptr);
    return read_state(detailed, false);
}

EMSCRIPTEN_KEEPALIVE void u7_fp_guest_name(int slot, const char* name, const char* identity) {
    if (slot < 1 || slot > 3 || !name || !identity) return;
    auto& g = guests[slot];
    g.name = std::string(name).substr(0, 24);
    g.next_identity = std::string(identity).substr(0, 32);
    if ((g.actor || g.respawn) && g.identity != g.next_identity) g.retire = true;
}

// Commands may arrive inside an Asyncify yield. Only queue the request
// here. The next simulation tick rechecks ownership and reach.
EMSCRIPTEN_KEEPALIVE int u7_fp_guest_request(int slot, int serial, int verb, unsigned id,
        int arg, int x, int y, int z) {
    if (slot < 1 || slot > 3 || serial < 1 || wait_depth || !ready || u7_fp_guest_owner()) return 0;
    auto& g = guests[slot];
    if (!g.connected || g.retire || !g.actor || !g.actor->get_chunk() || g.request.serial || g.ack == serial) return 0;
    g.request = {serial, verb, id, arg, x, y, z};
    return 1;
}

static int queue_gate(int slot, int target, unsigned expected) {
    if (!ready || slot < 0 || slot > 3 || slot == target || !expected) return -1;
    if (gates[slot].opening() || wait_depth || u7_fp_guest_owner()) return -2;
    auto* window = Game_window::get_instance();
    auto* actor = player_at(window, slot);
    if (const int error = gate_blocker(window, slot, actor, target, expected)) return error;
    gates[slot] = {target, 1, actor->get_map_num(), ++gate_serial, identify(actor),
        expected, Game::get_ticks(), actor->get_tile()};
    return 1;
}

EMSCRIPTEN_KEEPALIVE int u7_fp_travel_to(int slot, int target, unsigned expected) {
    return target < 0 || target > 3 ? -1 : queue_gate(slot,target,expected);
}

EMSCRIPTEN_KEEPALIVE int u7_fp_vehicle_gate(int slot, unsigned expected) {
    return queue_gate(slot,vehicle_destination,expected);
}

EMSCRIPTEN_KEEPALIVE int u7_fp_crew(int serial, int verb, unsigned id, int arg, int expected) {
    if (!ready || serial <= 0 || verb < Pilot || (verb > Park && verb != GiveCompanion) || !id || helm_command.serial
        || !u7_fp_cooperative() || wait_depth || u7_fp_guest_owner()) return 0;
    helm_command = {serial,verb,id,arg,expected};
    return 1;
}

EMSCRIPTEN_KEEPALIVE void u7_fp_guest(int slot, int connected, int heading, int sprint, int action, unsigned target) {
    if (slot < 1 || slot > 3) return;
    auto& g = guests[slot];
    if (!connected && (g.actor || g.respawn)) g.retire = true;
    g.connected = connected != 0;
    g.heading = heading >= 0 && heading < 8 ? heading : -1;
    g.running = sprint != 0;
    g.maneuver = !action && target == 1;
    if (action || !connected) {
        g.action = action;
        g.target = target;
    }
    g.received = Game::get_ticks();
}

// The view consumes this borrowed array synchronously before its next
// engine call. The normal state API retains its JSON for tools and saves.
EMSCRIPTEN_KEEPALIVE const char* u7_fp_scene() {
    U7_guest_scope host(u7_fp_guest_owner() ? Game_window::get_instance()->get_npc(0) : nullptr);
    return read_state(2, true);
}

// A separate read-only camera for each guest. Do not select the Avatar,
// scroll the 2D renderer or change the host's current roof or dungeon.
// Detail 0 updates actors, 1 includes inspectable terrain, and 2 fills
// the same compact arrays as u7_fp_scene.
EMSCRIPTEN_KEEPALIVE const char* u7_fp_guest_state(int slot, int detailed) {
    auto* window = Game_window::get_instance();
    U7_guest_scope host_view(u7_fp_guest_owner() ? window->get_npc(0) : nullptr);
    auto* host = window ? window->get_main_actor() : nullptr;
    auto* guest = slot >= 1 && slot <= 3 && guests[slot].connected && !guests[slot].retire ? guests[slot].actor.get() : nullptr;
    if (!ready || !host || !host->get_chunk() || !guest || !guest->get_chunk())
        return "{\"ready\":0}";
    auto* chunk = guest->get_chunk();
    const auto pos = guest->get_tile();
    const int tx = guest->get_tx(), ty = guest->get_ty();
    auto* ship = mount(slot);
    const bool flying = flying_carpet(ship);
    const int roof = flying ? 255 : chunk->is_roof(tx, ty, pos.tz);
    state = "{\"ready\":1";
    field("x", pos.tx);
    field("y", pos.ty);
    field("z", pos.tz);
    field("map", guest->get_map_num());
    field("revision", world_revision);
    field("radius", radius);
    field("workItems", 1);
    append_sky(window);
    field("inside", roof < 31);
    field("dungeon", chunk->has_dungeon() && chunk->is_dungeon(tx, ty));
    field("skipLift", roof);
    field("locked", gates[slot].opening() || u7_fp_talking(slot) || guest_locked(window, host) || !guest->can_act() || guest->in_usecode_control());
    field("waitHours", hours_left);
    field("waitReason", wait_reason);
    if (sleeping() || guest->get_flag(Obj_flags::asleep)) field("asleep", 1);
    if (needs_food(guest)) field("food", guest->get_property(Actor::food_level));
    if (guest->get_flag(Obj_flags::poisoned)) field("poisoned", 1);
    if (guest->get_flag(Obj_flags::charmed)) field("charmed", 1);
    if (guest->get_flag(Obj_flags::paralyzed)) field("paralyzed", 1);
    field("moving", (guest->get_framenum() & 15) == Actor::step_left_frame
        || (guest->get_framenum() & 15) == Actor::step_right_frame);
    field("combat", (guest->get_framenum() & 15) == Actor::strike1_frame);
    field("weapon", guest_weapon_shape(guest));
    field("shield", shield(guest));
    int shape = 0;
    const auto* info = equipped(guest, shape);
    field("reach", guest->get_effective_range(info));
    field("ranged", info && info->get_uses() == Weapon_info::ranged);
    field("sextant", guest->find_item(650, c_any_qual, c_any_framenum) != nullptr);
    if (!guest->get_map_num() && pos.distance_2d(Tile_coord(2216,1514,2)) <= 15) {
        state += ",\"ritualItems\":[";
        bool first = true;
        for (const auto& item : u7_fp_shared_quest_items()) {
            const int shape = item->get_shapenum(), frame = item->get_framenum();
            if (shape != 726 && !(shape == 955 && frame >= 8 && frame <= 10)) continue;
            if (!first) state += ',';
            first = false;
            state += "{\"id\":";
            number(identify(item.get()));
            field("shape",shape);
            field("frame",frame);
            state += '}';
        }
        state += ']';
    }
    field("mana", guest->get_property(Actor::mana));
    field("maxMana", guest->get_property(Actor::magic));
    if (const auto book = guests[slot].book.lock()) field("spellbook", identify(book.get()));
    field("ack", guests[slot].ack);
    field("result", guests[slot].result);
    auto* chest = u7_fp_guest_loot(slot);
    field("loot", chest ? identify(chest) : 0);
    append_health(guest);
    append_party(window,guest,ship,roof);
    append_outfit(guest);
    state += ",\"hero\":";
    append_object(guest, pos.tx, pos.ty, false);
    if (ship) append_ship(window, guest, guest->get_map(), pos, ship, false, flying, false);
    return append_view(guest->get_map(), guest, pos, detailed, ship, detailed == 2);
}

// The short isometric arrow requests a careful step (-1). Existing
// keyboard, route and helm commands still use 0 for walk and 1 for run.
EMSCRIPTEN_KEEPALIVE void u7_fp_move(int dx, int dy, int pace, int maneuver, int route_origin, double sail_stride) {
    if (!ready || wait_depth || hours_left || gates[0].opening()) return;
    desired = {std::clamp(dx, -1, 1), std::clamp(dy, -1, 1), pace > 0, pace < 0, maneuver != 0, route_origin, sail_stride};
}

EMSCRIPTEN_KEEPALIVE void u7_fp_difficulty(int level) {
    if (level != combat_level) {
        generator = {};
        last_wound.clear();
        last_burn.clear();
        recovery = {};
    }
    combat_level = std::clamp(level, 0, 2);
}

EMSCRIPTEN_KEEPALIVE int u7_fp_attack(unsigned id, int heavy, int force, int aimed = 0, int heading = -1) {
    auto* window = Game_window::get_instance();
    if (!window || !ready || hours_left || gates[0].opening() || pending.id || strike.queued || strike.winding || strike.remaining()
        || locked(window) || !can_fight(window)) return 0;
    strike = {};
    strike.id = id;
    if (id) strike.target = resolve(id);
    strike.heavy = heavy != 0;
    strike.force = force != 0;
    strike.aimed = aimed != 0;
    strike.heading = heading;
    // The opening belongs to this attacker only. A swing into thin air
    // consumes it as well. Ranged attacks cannot bank a melee bonus.
    if (!heavy && id && defence.left() && defence.foe.lock() == strike.target.lock()) {
        int shape;
        const auto* info = equipped(window->get_main_actor(), shape);
        strike.counter = !info || info->get_uses() != Weapon_info::ranged;
    }
    defence.foe.reset();
    strike.queued = true;
    return 1;
}

EMSCRIPTEN_KEEPALIVE void u7_fp_guard(int held, int facing) {
    auto* window = Game_window::get_instance();
    const int before = guard_dir;
    guard_dir = held && facing >= 0 && facing < 8 && window && ready && window->in_combat() && !locked(window)
        && can_fight(window) ? facing : -1;
    if (guard_dir < 0) defence.timed = false;
    else if (before < 0) {
        const auto now = Game::get_ticks();
        defence.timed = guarding() && (!defence.started || now - defence.raised >= Defence::recovery);
        if (defence.timed) {
            defence.started = true;
            defence.raised = now;
        }
    }
}

EMSCRIPTEN_KEEPALIVE int u7_fp_use(unsigned id, unsigned gate_speaker = 0) {
    if (!queue_action(id, 0, true)) return 0;
    pending.gate_speaker = gate_speaker;
    return 1;
}

// Smithy must pass npc_nearby when the final reel or runner stops.
// The two stations are farther apart than Hound_schedule's 20-tile
// reach. Let an on-duty attendant walk across the room before play.
EMSCRIPTEN_KEEPALIVE int u7_fp_attendant(int call) {
    if (!ready || classic || Game::get_game_type() != BLACK_GATE) return 0;
    auto* window = Game_window::get_instance();
    auto* avatar = window->get_main_actor();
    auto* smithy = window->get_npc(232);
    if (!avatar || !smithy || !smithy->get_chunk() || avatar->get_map_num()
        || smithy->get_map_num() || window->in_combat() || window->is_in_dungeon()
        || !smithy->can_act() || !avatar->can_act()) return 0;
    const auto pos = avatar->get_tile(), from = smithy->get_tile();
    const auto within = [](const Tile_coord& p) {
        // A previous spin can leave him at the roulette wheel in the
        // eastern wing. The rooms south of the western bar are private.
        return p.tx >= 1504 && p.tx < 1552 && p.ty >= 1952 && p.tz <= 2
            && p.ty < (p.tx >= 1537 ? 1984 : 1967);
    };
    if (!within(pos) || !within(from)) return 0;
    if (window->get_win_tile_rect().has_world_point(from.tx, from.ty)) return 1;
    const auto duty = smithy->get_schedule_type();
    if (duty != Schedule::stand && duty != Schedule::hound) return 0;
    if (smithy->is_moving()) return 3;
    if (!call) return 2;
    if (window->get_usecode()->in_usecode() || window->is_online()) return 0;
    return smithy->walk_path_to_tile(pos, window->get_std_delay(), 0, 3) ? 3 : -1;
}

EMSCRIPTEN_KEEPALIVE int u7_fp_pick_count() {
    return ready ? carried_picks(Game_window::get_instance()->get_main_actor()) : 0;
}

EMSCRIPTEN_KEEPALIVE int u7_fp_pick_lock(unsigned id) {
    if (classic || !queue_action(id, pick_verb, true)) return 0;
    return 1;
}

// Match Game_window::activate_item, including the order of the party's bags.
static Spellbook_object* carried_book() {
    if (!ready) return nullptr;
    Actor* party[EXULT_PARTY_MAX + 1]; // Include the Avatar.
    const int n = Game_window::get_instance()->get_party(party, 1);
    for (int i = 0; i < n; ++i) {
        if (auto* obj = party[i]->find_item(761, c_any_qual, c_any_framenum))
            return obj->as_spellbook();
    }
    return nullptr;
}

EMSCRIPTEN_KEEPALIVE int u7_fp_has_book() { return carried_book() != nullptr; }

// A read-only preparation check. Request -1 for the actual bookmarked
// spell, or a specific spell the Avatar has been told to bring.
EMSCRIPTEN_KEEPALIVE const char* u7_fp_spell_status(int requested) {
    if (!ready || classic || requested < -1 || requested >= 72) return "null";
    auto* avatar = Game_window::get_instance()->get_main_actor();
    auto* book = carried_book();
    const int mark = book ? book->fp_bookmark() : -1;
    const int spell = requested == -1 ? mark : requested;
    state = "{\"book\":";
    number(book != nullptr);
    field("mark", mark);
    field("mana", avatar->get_property(Actor::mana));
    field("level", avatar->get_level());
    if (spell >= 0 && spell < 72) {
        field("id", spell);
        field("cost", cheat.in_wizard_mode() ? 0 : spell / 8);
        field("learned", book && (book->has_spell(spell) || cheat.in_wizard_mode()));
        const bool suppressed = magic_suppressed();
        field("suppressed", suppressed);
        const bool missing = needs_stone(avatar, spell);
        if (missing) field("needsStone", 1);
        field("ready", !missing && !suppressed && book && book->can_do_spell(avatar, spell));
        field("unlimited", book && (book->has_ring(avatar) || cheat.in_wizard_mode()));
        field("mask", book ? book->fp_reagents(spell) : Spellbook_object::fp_bg_reagents(spell));
        state += ",\"reagents\":[";
        for (int i = 0; i < 8; ++i) {
            if (i) state += ',';
            number(u7_fp_reagent(avatar, i, false));
        }
        state += ']';
    }
    state += '}';
    return state.c_str();
}

static bool shortcut_ready(Game_window* window) {
    return window && ready && !locked(window) && can_fight(window) && !hours_left &&
        !strike.queued && !strike.winding && !strike.remaining() && guard_dir < 0;
}

// Check only when a snapshot is due and again on the actual write tick.
// A queued save should yield to a new action, enemy or party emergency.
EMSCRIPTEN_KEEPALIVE int u7_fp_checkpoint_safe() {
    if (u7_fp_talking(-1)) return 0;
    auto* window = Game_window::get_instance();
    auto* avatar = window ? window->get_main_actor() : nullptr;
    if (!avatar || !avatar->get_chunk() || !shortcut_ready(window) || !window->main_actor_can_act()
            || desired.active() || window->is_moving() || near_active_generator(window, avatar->get_tile())
            || (fire_direction >= 0 && Game::get_ticks() - fire_time < 4000u)) return 0;
    const int blocked = wait_blocker(window, avatar);
    if (blocked && blocked != 6) return 0;
    Actor* party[EXULT_PARTY_MAX + 1];
    const int count = window->get_party(party, 1);
    for (int i = 0; i < count; ++i) {
        const auto* member = party[i];
        if (member->is_dead() || member->get_property(Actor::health) <= 0
                || member->get_flag(Obj_flags::asleep)) return 0;
    }
    return count > 0 && avatar->get_property(Actor::health) * 3 >= avatar->get_property(Actor::strength);
}

static int queue_spell(int spell, bool bookmarked) {
    auto* window = Game_window::get_instance();
    auto* book = carried_book();
    if (!book || spell < 0 || spell >= 72 || (bookmarked && book->fp_bookmark() != spell)
        || !shortcut_ready(window)) return 0;
    auto* avatar = window->get_main_actor();
    if (magic_suppressed() || needs_stone(avatar, spell) || !book->can_do_spell(avatar, spell)
            || !queue_action(identify(book), magic_verb, false, spell)) return 0;
    pending.shortcut = true;
    pending.carrier = book->get_outermost()->weak_from_this();
    pending.map = avatar->get_map_num();
    return 1;
}

EMSCRIPTEN_KEEPALIVE int u7_fp_quick_cast(int spell) { return queue_spell(spell, true); }

EMSCRIPTEN_KEEPALIVE int u7_fp_cast_favorite(int spell) { return queue_spell(spell, false); }

EMSCRIPTEN_KEEPALIVE int u7_fp_quick_item(int verb, unsigned id) {
    auto* window = Game_window::get_instance();
    if (!shortcut_ready(window)) return 0;
    const auto item = resolve(id);
    auto* avatar = window->get_main_actor();
    if (!item || item->get_outermost() != avatar || item->inside_locked()
        || item->as_container() || item->get_shapenum() == 641) return 0;
    if (verb == 4 || verb == 5) {
        if (u7_fp_gear_slot(item.get()) < 0) return 0;
    } else if (verb != 7 && verb != feed_verb) return 0;
    const auto motion = desired;
    if (!queue_action(id, verb, false, verb == 4 ? -2 : verb == feed_verb ? 0 : -1)) return 0;
    pending.shortcut = true;
    pending.carrier = avatar->weak_from_this();
    pending.map = avatar->get_map_num();
    if (verb == 4 || verb == 5) desired = motion;
    return 1;
}

// Same action queue and ownership checks as an inventory shortcut. Keep
// the selected object for the script's first target request on the game tick.
EMSCRIPTEN_KEEPALIVE int u7_fp_use_tool(unsigned id, unsigned on) {
    const auto item = resolve(id), station = resolve(on);
    if (!on || !item || !station) return 0;
    if (!item->get_owner() && workshop_pair(item.get(), station.get())) {
        auto* window = Game_window::get_instance();
        if (!shortcut_ready(window) || !item->get_chunk() || !queue_action(id, 7, true)) return 0;
        pending.map = window->get_main_actor()->get_map_num();
        pending.source = item->get_tile();
    } else if (!u7_fp_quick_item(7, id)) return 0;
    pending.tool_target = on;
    return 1;
}

// Query only while the book is open. No second table of costs or list of
// learned spells in the UI. The caster is always the Avatar for this panel.
EMSCRIPTEN_KEEPALIVE const char* u7_fp_grimoire(unsigned id) {
    const int slot = u7_fp_guest_owner();
    const auto owner = (slot ? guests[slot].book : open_book).lock();
    auto* book = owner ? owner->as_spellbook() : nullptr;
    if (!book || !ready || classic || identify(book) != id) return "null";
    auto* actor = Game_window::get_instance()->get_main_actor();
    state = "{\"id\":";
    number(id);
    field("mark", book->fp_bookmark());
    field("level", actor->get_level());
    field("mana", actor->get_property(Actor::mana));
    field("maxMana", actor->get_property(Actor::magic));
    field("unlimited", book->has_ring(actor) || cheat.in_wizard_mode());
    const bool suppressed = magic_suppressed();
    field("suppressed", suppressed);
    state += ",\"reagents\":[";
    for (int i = 0; i < 8; ++i) {
        if (i) state += ',';
        number(u7_fp_reagent(actor, i, false));
    }
    state += "],\"spells\":[";
    bool comma = false;
    for (int i = 0; i < 72; ++i) {
        if (!book->has_spell(i) && !cheat.in_wizard_mode()) continue;
        if (comma) state += ',';
        comma = true;
        state += "{\"id\":";
        number(i);
        field("cost", cheat.in_wizard_mode() ? 0 : i / 8);
        field("mask", book->fp_reagents(i));
        const bool missing = needs_stone(actor, i);
        if (missing) field("needsStone", 1);
        field("ready", !missing && !suppressed && book->can_do_spell(actor, i));
        state += '}';
    }
    state += "]}";
    return state.c_str();
}

EMSCRIPTEN_KEEPALIVE const char* u7_fp_guest_grimoire(int slot, unsigned id) {
    if (!u7_fp_guest_actor(slot)) return "null";
    U7_guest_scope scope(u7_fp_guest_actor(slot));
    return u7_fp_guest_owner() == slot ? u7_fp_grimoire(id) : "null";
}

EMSCRIPTEN_KEEPALIVE int u7_fp_finish_book(unsigned id, int mark, int spell) {
    const auto owner = open_book.lock();
    auto* book = owner ? owner->as_spellbook() : nullptr;
    if (!ready || classic || !book || identify(book) != id) return 0;
    const auto valid = [book](int n) {
        return n == -1 || (n >= 0 && n < 72 && (book->has_spell(n) || cheat.in_wizard_mode()));
    };
    if (!valid(mark) || !valid(spell)) return 0;
    auto* avatar = Game_window::get_instance()->get_main_actor();
    if (spell >= 0 && (magic_suppressed() || needs_stone(avatar, spell)
            || !book->can_do_spell(avatar, spell))) return 0;
    if (spell >= 0 || book->fp_bookmark() != mark) {
        if (!queue_action(id, magic_verb, false, spell)) return 0;
        pending.bookmark = mark;
        pending.carrier = book->get_outermost()->weak_from_this();
        pending.map = avatar->get_map_num();
    }
    open_book.reset();
    return 1;
}

EMSCRIPTEN_KEEPALIVE void u7_fp_dismiss_book() { open_book.reset(); }

EMSCRIPTEN_KEEPALIVE int u7_fp_take(unsigned id) {
    return queue_action(id, 1, true);
}

EMSCRIPTEN_KEEPALIVE int u7_fp_take_offline(unsigned id, int pack) {
    return pack > 0 && queue_action(id,take_offline_verb,false,pack);
}

EMSCRIPTEN_KEEPALIVE int u7_fp_item(int verb, unsigned id, int slot) {
    if (!((verb >= 1 && verb <= 8) || verb == 13) || !queue_action(id, verb, false, slot)) return 0;
    if (verb == 7) pending.carrier = loot;
    else if (auto source = loot.lock()) pending.loot_id = identify(source.get());
    return 1;
}

EMSCRIPTEN_KEEPALIVE int u7_fp_feed(unsigned id, unsigned who) {
    if (!queue_action(id, feed_verb, false, who)) return 0;
    pending.carrier = resolve(id)->get_outermost()->weak_from_this();
    return 1;
}

EMSCRIPTEN_KEEPALIVE int u7_fp_wait_hours(int hours, unsigned bed = 0) {
    auto* window = Game_window::get_instance();
    if (!window || !ready || u7_fp_guest_owner()) return 1;
    if (bed && hours > 0) {
        if (const int error = bed_blocker(window->get_main_actor(), resolve(bed).get())) return error;
    }
    bool shared = u7_fp_cooperative();
    for (const auto& g : guests) shared = shared || g.connected;
    return start_rest(window, hours, shared);
}

// A zero amount only quotes the balance for the aimed table. Confirming
// queues one action for the game thread, just like inventory placement.
EMSCRIPTEN_KEEPALIVE int u7_fp_wager(int x, int y, int amount, int expected) {
    if (amount < 0 || amount > 100 || x < 0 || x >= c_num_tiles || y < 0 || y >= c_num_tiles) return -1;
    auto* window = Game_window::get_instance();
    auto* avatar = window ? window->get_main_actor() : nullptr;
    if (!avatar || !avatar->get_chunk() || avatar->get_map_num() != 0 || window->in_combat()
        || pending.id || classic || locked(window)) return -5;
    const Tile_coord dest(x, y, 2);
    std::vector<WagerSource> sources;
    const int total = wager_funds(window, dest, amount, sources);
    if (!amount) return total;
    if (total != expected || total < amount || sources.empty()) return -1;
    if (!queue_action(sources.front().id, wager_verb, false)) return -5;
    pending.wager = std::move(sources);
    pending.place_amount = amount;
    pending.destination = dest;
    pending.map = avatar->get_map_num();
    return 1;
}

EMSCRIPTEN_KEEPALIVE int u7_fp_place(unsigned id, int x, int y, int z, int world, int commit, int amount) {
    // Validate before narrowing to Tile_coord's shorts. The renderer can
    // report the adjacent copy of a tile when looking over a world seam.
    if (!id || x < -c_num_tiles || x >= 2*c_num_tiles || y < -c_num_tiles || y >= 2*c_num_tiles
        || z < 0 || z > 255 || (world != 0 && world != 1) || (commit != 0 && commit != 1)) return -1;
    auto* window = Game_window::get_instance();
    auto* avatar = window ? window->get_main_actor() : nullptr;
    if (!avatar || !avatar->get_chunk() || pending.id || classic || locked(window)) return -5;
    const auto item = resolve(id);
    if (!item) return -1;
    Tile_coord destination(x,y,z);
    destination.fixme();
    Game_object_shared pedestal;
    const int result = u7_fp_place_transfer(item.get(), destination, world, false, pedestal, amount);
    if (!commit || result != 1) return result;
    if (!queue_action(id, place_verb, world)) return -5;
    if (pedestal) pending.pedestal = identify(pedestal.get());
    pending.destination = destination;
    pending.place_amount = amount;
    pending.source_shape = item->get_shapenum();
    pending.source_quantity = item->get_quantity();
    pending.map = avatar->get_map_num();
    if (world) pending.source = item->get_tile();
    else pending.carrier = item->get_outermost()->weak_from_this();
    return 1;
}

EMSCRIPTEN_KEEPALIVE void u7_fp_close_loot() { loot.reset(); }
EMSCRIPTEN_KEEPALIVE void u7_fp_classic(int enabled) {
    u7_fp_jump_clear();
    recovery = {};
    last_burn.clear();
    if (classic && !enabled) resume_control = true;
    classic = enabled != 0;
    deferred_tool = {};
    disengage();
    if (auto* window = Game_window::get_instance()) window->set_all_dirty();
}

// Bind Escape to the current selection. Queuing a simulated SDL key
// can leave it in the queue when the script yields to another prompt.
EMSCRIPTEN_KEEPALIVE void u7_fp_cancel_target() {
    if (!wait_depth || classic || selection.pending) return;
    selection = {};
    selection.pending = selection.cancelled = true;
}

EMSCRIPTEN_KEEPALIVE int u7_fp_target(unsigned id, int dx, int dy) {
    if (!wait_depth || classic || selection.pending) return 0;
    auto* avatar = Game_window::get_instance()->get_main_actor();
    if (!avatar || std::abs(dx) > target_reach.range || std::abs(dy) > target_reach.range) return 0;
    selection = {};
    if (stone_spell(target_reach.spell)) {
        const auto item = resolve(id);
        if (!usable_stone(avatar, target_reach.spell, item.get())) return 0;
        selection.object = item;
    } else if (id) {
        const auto item = resolve(id);
        if (!item || item->inside_locked()) return 0;
        const int range = item->get_shapenum() == 914 && target_reach.blackrock
            ? target_reach.blackrock : target_reach.range;
        if (item->get_outermost() != avatar && (item->get_owner() || !item->get_chunk()
            || item->get_map() != avatar->get_map() || avatar->distance(item.get()) > range
            || !visible(item.get(), avatar))) return 0;
        selection.object = item;
    } else if (dx || dy) {
        selection.ground = true;
        selection.tile = avatar->get_tile() + Tile_coord(dx, dy, 0);
        selection.tile.fixme();
    } else selection.object = avatar->weak_from_this();
    selection.pending = true;
    return 1;
}
} // extern "C"

// Reserve the nearest patch of clear ground beside the rug before the
// original script checks seats. A dog's anchor can be off the rug while
// the rest of its two-by-two footprint still blocks a passenger.
bool u7_fp_prepare_carpet(Barge_object* barge) {
    if (!flying_carpet(barge)) return false;
    auto* window = Game_window::get_instance();
    if (classic || Game::get_game_type() != BLACK_GATE || barge->get_lift()
        || window->get_moving_barge() || window->in_combat()) return true;
    const auto deck = barge->get_tile_footprint();
    Actor_vector dogs;
    barge->find_nearby_actors(dogs, 496, std::max(deck.w, deck.h));
    for (auto* dog : dogs) {
        const auto foot = dog->get_footprint();
        if (dog->get_lift() > 1 || !deck.intersects(foot) || dog->is_in_party()
            || !dog->can_act() || dog->in_usecode_control() || Usecode_script::find(dog)
            || (dog->get_action() && dog->get_action()->as_usecode_path())
            || dog->get_flag(Obj_flags::polymorph) || dog->get_schedule_type() == Schedule::combat
            || enemy(dog, window->get_main_actor())) continue;
        const auto from = dog->get_tile();
        const int height = dog->get_info().get_3d_height();
        auto clear = [&](int x, int y) {
            int lift;
            if (Map_chunk::is_blocked(height, 0, x, y, foot.w, foot.h, lift, MOVE_WALK, 0, 0)) return false;
            for (int j = y; j < y + foot.h; ++j)
                for (int i = x; i < x + foot.w; ++i)
                    if (landing_tile(dog->get_map(), i, j, height) != '0'
                        || u7_fp_avoid_field(dog, Tile_coord(i, j, 0))) return false;
            return true;
        };
        Tile_coord best(-1, -1, 0);
        for (int y = deck.y - foot.h; y <= deck.y + deck.h; ++y) {
            for (int x = deck.x - foot.w; x <= deck.x + deck.w; ++x) {
                if (deck.intersects(TileRect(x, y, foot.w, foot.h))) continue;
                const Tile_coord to(x + foot.w - 1, y + foot.h - 1, 0);
                if (best.tx >= 0 && from.square_distance_2d(to) >= from.square_distance_2d(best)) continue;
                if (clear(x, y)) best = to;
            }
        }
        if (best.tx < 0) continue;
        // Drop the old walk, then resume the dog's own schedule after boarding.
        dog->stop();
        dog->set_action(nullptr);
        dog->move(best.tx, best.ty, best.tz);
        dog->start(window->get_std_delay(), 3000);
    }
    return true;
}

// Match the shop scripts' whole-party order (Avatar first), including
// nested bags. Do not quote coins in locked containers that the original
// remove_party_items cannot actually take.
static int shop_funds(Game_object_vector& coins, int& avatar_gold) {
    coins.clear();
    Actor* party[EXULT_PARTY_MAX + 1];
    const int count = Game_window::get_instance()->get_party(party, 1);
    int total = 0;
    avatar_gold = 0;
    for (int i = 0; i < count; ++i) {
        Game_object_vector purse;
        party[i]->get_objects(purse, 644, c_any_qual, c_any_framenum);
        for (auto* coin : purse) {
            if (coin->inside_locked()) continue;
            coins.push_back(coin);
            total += coin->get_quantity();
        }
        if (!i) avatar_gold = total;
    }
    return total;
}

static void pay_shop(const Game_object_vector& coins, int left) {
    for (auto* coin : coins) {
        const int debit = std::min(left, coin->get_quantity());
        coin->modify_quantity(-debit);
        left -= debit;
        if (!left) break;
    }
}

// Use the same suspended conversation as a normal reply. Only the
// engine thread can spend gold and deliver items after the wait ends.
static bool shop_reply(Conversation* conv) {
    int x, y;
    char key;
    return Get_click(x, y, Mouse::hand, &key, false, conv, true);
}

void u7_fp_spell_shop(Conversation* conv, const int* prices) {
    auto* book = carried_book();
    int avatar_gold;
    Game_object_vector coins;
    const int gold = shop_funds(coins, avatar_gold);
    EM_ASM({
        Module.fpSpellShop = ({offers: [], gold: $0, avatarGold: $1, hasBook: !!$2});
    }, gold, avatar_gold, int(book != nullptr));
    for (int id = 8; id < 72; ++id) {
        if (!prices[id]) continue;
        EM_ASM({
            Module.fpSpellShop.offers.push({id: $0, price: $1, owned: !!$2});
        }, id, prices[id], int(book && book->has_spell(id)));
    }

    const bool confirmed = shop_reply(conv);
    int ids[32];
    const int count = EM_ASM_INT({
        const order = Module.fpSpellShop.order;
        Module.fpSpellShop = null;
        if (!Array.isArray(order) || order.length > 32) return 0;
        for (const id of order) if (!Number.isInteger(id) || id < 8 || id >= 72) return 0;
        HEAP32.set(order, $0 >> 2);
        return order.length;
    }, ids);
    if (!confirmed || !count) return;

    // Recheck the entire order against the original catalog and the live
    // book before making any change. No yields between validation and sale.
    const auto purchase = [&]() {
        if (!book || book != carried_book()) return 0;
        int total = 0;
        bool selected[72] = {};
        for (int i = 0; i < count; ++i) {
            const int id = ids[i];
            if (!prices[id] || selected[id] || book->has_spell(id)) return 0;
            selected[id] = true;
            total += prices[id];
        }
        if (shop_funds(coins, avatar_gold) < total) return 0;
        pay_shop(coins, total);
        for (int i = 0; i < count; ++i) book->add_spell(ids[i]);
        return total;
    };
    const int paid = purchase();
    EM_ASM({ Module.fpSpellPurchase?.($0, $1); }, count, paid);
}

// Like add_party_items, fill the Avatar's stacks and bags before passing
// the remainder to companions. A full party can accept part of a stack,
// so remember each original pile, including its owner and location.
static bool deliver_reagents(const int* quantities, bool temporary) {
    Actor* party[EXULT_PARTY_MAX + 1];
    const int count = Game_window::get_instance()->get_party(party, 1);
    const auto piles = [&]() {
        Game_object_vector items;
        for (int i = 0; i < count; ++i)
            party[i]->get_objects(items, 842, c_any_qual, c_any_framenum);
        return items;
    };
    std::unordered_map<Game_object*, int> before;
    for (auto* item : piles()) before[item] = item->get_quantity();
    for (int frame = 0; frame < 8; ++frame) {
        int left = quantities[frame];
        for (int i = 0; i < count && left; ++i)
            left = party[i]->add_quantity(left, 842, c_any_qual, frame, false, temporary);
        if (left) {
            // Remove new piles and undo only the increases to existing
            // ones. An ordinary party-wide removal could take older stock.
            for (auto* item : piles()) {
                const int added = item->get_quantity() - before[item];
                if (added > 0) item->modify_quantity(-added);
            }
            return false;
        }
    }
    return true;
}

bool u7_fp_reagent_shop(Conversation* conv, const int* prices, int limit, bool temporary, bool haggle) {
    int avatar_gold;
    Game_object_vector coins;
    const int gold = shop_funds(coins, avatar_gold);
    EM_ASM({
        Module.fpReagentShop = ({offers: [], gold: $0, avatarGold: $1, canHaggle: !!$2});
    }, gold, avatar_gold, int(haggle));
    for (int frame = 0; frame < 8; ++frame) {
        if (!prices[frame]) continue;
        EM_ASM({
            Module.fpReagentShop.offers.push({frame: $0, price: $1, owned: $2, max: $3});
        }, frame, prices[frame], u7_fp_party_count(842, frame, -1), limit);
    }

    const bool confirmed = shop_reply(conv);
    int quantities[8] = {};
    const int units = EM_ASM_INT({
        const order = Module.fpReagentShop.order;
        Module.fpReagentShop = null;
        if (order === 'haggle') return -1;
        if (!Array.isArray(order) || order.length > 8) return 0;
        const amounts = Array(8).fill(0);
        let count = 0;
        for (const row of order) {
            if (!row || !Number.isInteger(row.frame) || row.frame < 0 || row.frame >= 8 ||
                amounts[row.frame] || !Number.isInteger(row.quantity) ||
                row.quantity < 1 || row.quantity > $1) return 0;
            amounts[row.frame] = row.quantity;
            count += row.quantity;
        }
        HEAP32.set(amounts, $0 >> 2);
        return count;
    }, quantities, limit);
    if (!confirmed || !units) return true;
    if (units < 0) return !haggle; // False runs the original bargaining script.

    // Prices come exclusively from the installed function. Don't debit a
    // coin until every requested unit has been successfully placed.
    const auto purchase = [&]() {
        int total = 0;
        for (int frame = 0; frame < 8; ++frame) {
            if (quantities[frame] && !prices[frame]) return 0;
            total += quantities[frame] * prices[frame];
        }
        if (shop_funds(coins, avatar_gold) < total) return 0;
        if (!deliver_reagents(quantities, temporary)) return -1;
        pay_shop(coins, total);
        return total;
    };
    const int paid = purchase();
    EM_ASM({ Module.fpReagentPurchase?.($0, $1); }, units, paid);
    return true;
}

// The orange potion (0154) sets Penumbra's current activity to 7, but
// her only timetable entry is the original enchanted sleep. Otherwise
// the next hourly schedule update undoes the potion, even during travel.
void u7_fp_penumbra_schedule(Actor* mage) {
    if (Game::get_game_type() != BLACK_GATE || !mage || mage->get_npc_num() != 150 || mage->is_dead()) return;
    Schedule_change* entries = nullptr;
    int count = 0;
    mage->get_schedules(entries, count);
    if (count != 1 || entries[0].get_time() != 0 || entries[0].get_type() != Schedule::sleep) return;
    mage->set_schedule_time_type(0, Schedule::tend_shop);
    if (mage->get_schedule_type() == Schedule::sleep || mage->get_schedule_type() == Schedule::walk_to_schedule)
        mage->set_schedule_type(Schedule::tend_shop);
}

void u7_fp_lightning() { ++lightning_serial; }

void u7_fp_ready() {
    // Early co-op saves can have a completed guest trial without the
    // corresponding bonus on NPC 0. New arrivals copy this actor's stats.
    // Never refill current health or mana on reload.
    auto* window = Game_window::get_instance();
    if (!ready && Game::get_game_type() == BLACK_GATE) {
        if (auto* host = window->get_npc(0)) {
            for (const auto& reward : forge_rewards)
                if (window->get_usecode()->get_global_flag(reward.flag)) grant_forge_reward(host, reward, false);
        }
    }
    // Repair older saves only with evidence of the original awakening.
    // 0496 sets 1f8 on first contact. The active schedule also covers a
    // quicksave made between using the potion and speaking for the first time.
    if (auto* mage = window->get_npc(150); mage && (mage->get_schedule_type() == Schedule::tend_shop
            || window->get_usecode()->get_global_flag(0x1f8)))
        u7_fp_penumbra_schedule(mage);
    if (!ready) ++world_revision;
    ready = true;
}

void u7_fp_clear() {
    u7_fp_clear_talks();
    for (auto& c : fleet) c = {};
    indexed_vehicles = false;
    for (auto& m : moorings) m.id = 0;
    helm_command = {};
    helm_serial = 0;
    for (auto& gate : gates) gate = {};
    u7_fp_clear_guest_items();
    for (auto& g : guests) {
        g.detach();
        g = {};
    }
    lightning_serial = 0;
    generator = {};
    recovery = {};
    sprint_limited = sprint_danger = false;
    hours_left = wait_reason = 0;
    shared_sleep = false;
    for (auto& recording : transcripts) recording = false;
    u7_fp_jump_clear();
    strike = {};
    resume_control = false;
    manual_target = nullptr;
    weapon_hit = {};
    guard_dir = -1;
    swing_serial = block_serial = 0;
    defence = {};
    last_wound.clear();
    last_burn.clear();
    fire_direction = -1;
    helm = {};
    boarding_sail.reset();
    descending.reset();
    open_book.reset();
    eye = {};
    ready = false;
    wait_depth = 0;
    target_reach = {};
    desired = walking = {};
    pending = {};
    take_result = transfer_result = take_excess = 0;
    loot.reset();
    selection = {};
    key_result = NoResult;
    click_target = nullptr;
    deferred_tool = {};
    handles.clear();
    last_fallen_body = 0;
    player_kill = {};
    death_link = {};
}

void u7_fp_wait(bool waiting, bool conversation) {
    if (waiting) {
        generator = {};
        u7_fp_jump_clear();
        disengage();
    }
    wait_depth = waiting ? wait_depth + 1 : std::max(0, wait_depth - 1);
    // Only a conversation that took control suspends the interval between
    // burns on a grate. The Guardian's passing remarks leave movement live.
    if (!waiting && !wait_depth && conversation && ready && !classic && combat_level != 2
        && !last_burn.empty() && Game::get_game_type() == BLACK_GATE) {
        auto* window = Game_window::get_instance();
        auto* avatar = window->get_main_actor();
        if (avatar && !window->is_online() && !avatar->get_map_num() && cube_walkway(avatar->get_tile())) {
            const auto burn = last_burn.find(avatar->get_npc_num());
            if (burn != last_burn.end()) burn->second = Game::get_ticks();
        }
    }
    desired = {};
    if (waiting) selection = {};
    cancel_pending();
}

// Consumed where a world double-click normally picks an object by pixel.
// Gumps, path checks, combat and activation all remain in Game_window.
Game_object* u7_fp_take_target() {
    return std::exchange(click_target, nullptr);
}

// Game_window already tries both adjacent headings. If all three are
// blocked on a sustained approach, let one idle companion clear a tile.
// Combat schedules deliberately reject normal move_aside (it can swap
// actors or force another move). Only take a checked, cardinal NPC step.
static bool make_combat_room(Game_window* window, Main_actor* avatar) {
    if (classic || !desired.maneuver || !walking.maneuver || !window->in_combat()
        || desired.dx != walking.dx || desired.dy != walking.dy || window->is_moving()
        || !window->main_actor_can_act() || !u7_fp_manual_combat(avatar)) return false;
    const Tile_coord start = avatar->get_tile();
    const int dir = Get_direction(-desired.dy, desired.dx);
    const int fan[] = {dir, (dir + 1) % 8, (dir + 7) % 8};
    for (int h : fan) {
        const auto p = start.get_neighbor(h);
        if (u7_fp_footing(p.tx, p.ty, start.tz) >= 0) return false;
    }
    Actor* party[EXULT_PARTY_MAX];
    const int count = window->get_party(party, 0);
    for (int h : fan) {
        const auto p = start.get_neighbor(h);
        for (int i = 0; i < count; ++i) {
            auto* ally = party[i];
            if (ally->get_tile() != p || ally->get_map() != avatar->get_map()
                || ally->get_schedule_type() != Schedule::combat || !ally->can_act()
                || ally->in_usecode_control() || ally->get_flag(Obj_flags::charmed)
                || ally->is_moving() || ally->get_action()
                || (ally->get_framenum() & 15) > Actor::ready_frame) continue;
            for (int turn : {2, 6, 1, 7, 0}) {
                const int side = (h + turn) % 8;
                if (side % 2) continue;
                auto to = p.get_neighbor(side);
                if (u7_fp_footing(to.tx, to.ty, p.tz) != p.tz
                    || ally->is_blocked(to) || to.tz != p.tz) continue;
                return ally->step(to, ally->get_dir_framenum(side, Actor::standing));
            }
        }
    }
    return false;
}

// Remember only an object the player just moved. A world search would give
// away the notebook before its discovery or reveal an unopened container.
static void note_forest_item(Game_window* window, Game_object* item) {
    if (!item || (item->is_invalid() && !item->get_owner())) return;
    auto* outside = item->get_outermost();
    if (!outside || !outside->get_chunk() || outside->as_actor()) return;
    const auto pos = outside->get_tile();
    auto note = [&](int shape, int quality, int frame) {
        const bool direct = item->get_shapenum() == shape
                && (quality == c_any_qual || item->get_quality() == quality)
                && (frame == c_any_framenum || (item->get_framenum() & 31) == frame);
        if (!direct && (!item->as_container() || !item->count_objects(shape, quality, frame))) return;
        EM_ASM({
            Module.fpLeftItem?.($0, $1, $2, $3, $4, $5, $6, $7, $8);
        }, shape, pos.tx, pos.ty, pos.tz, outside->get_map_num(),
            int(window->is_in_dungeon() != 0), int(!direct || outside != item), quality, frame);
    };
    note(797, 3, c_any_framenum); // Silverleaf contract
    note(797, 10, c_any_framenum); // Folded note in Terfin
    note(797, 11, c_any_framenum); // Owen's ship plans
    note(730, c_any_qual, 2); // Riky, distinct from the other children
    note(286, c_any_qual, c_any_framenum); // Kliftin's honor flag
    note(636, c_any_qual, c_any_framenum); // Serpentine dagger
    // Other red stone amulets exist. Start remembering drops when
    // Blorn hands his over and stop after the miner accepts one.
    auto* usecode = window->get_usecode();
    if (usecode->get_global_flag(0x259) && !usecode->get_global_flag(0x25f)
        && !usecode->get_global_flag(0x261))
        note(815, c_any_qual, 4); // Red-flecked stone chips
    if (usecode->get_global_flag(0x281) && !usecode->get_global_flag(0x2df))
        note(955, c_any_qual, 3);
    if (usecode->get_global_flag(0x17f) && !usecode->get_global_flag(0x1cd))
        note(955, c_any_qual, 2); // Henry's locket shares the amulet shape
    if (usecode->get_global_flag(0x20e) && !usecode->get_global_flag(0x20d)
        && !usecode->get_global_flag(0x20c))
        note(749, c_any_qual, 30); // The liqueur entrusted to the party
    note(693, c_any_qual, 1);     // Trellek's whistle
    note(642, 2, c_any_framenum); // Alagner's notebook
}

void u7_fp_world_click(Game_object* target) {
    click_target = target;
    Game_window::get_instance()->double_clicked(-1, -1);
    click_target = nullptr;
}

void u7_fp_tick() {
    if (!ready || u7_fp_guest_owner()) return;
    auto* window = Game_window::get_instance();
    auto* avatar = window ? window->get_main_actor() : nullptr;
    if (!avatar || !avatar->get_chunk()) return;
    u7_fp_talk_tick(0, false);
    crew_tick(window);
    guest_tick(window, avatar);
    if (!ready || window->get_main_actor() != avatar || !avatar->get_chunk()) return;
    if (gate_tick(window)) return;
    // Ambrosia's surface fields reach 31 tiles. The general 120-tile
    // weather cutoff carries a continuous field through both magic
    // doors, even after a save and restore. In the caverns use the
    // actual trigger radius. Scripted weather has no egg and stays.
    if (!classic && avatar->get_map_num() == 0 && window->is_in_dungeon() && magic_suppressed()) {
        const auto pos = avatar->get_tile();
        if (pos.tx >= 2660 && pos.tx < 2864 && pos.ty >= 128 && pos.ty < 416)
            window->get_effects()->remove_weather_effects(32);
    }
    recover_mana(window, avatar, recovery);
    if (hours_left) {
        const auto now = Game::get_ticks();
        if (shared_sleep || locked(window) || window->in_combat() || now >= next_hour) {
            wait_reason = wait_blocker(window, avatar, shared_sleep);
            if (waiting_hungry && wait_reason == 6) wait_reason = 0;
            if (wait_reason) hours_left = 0;
            else if (now < next_hour) return;
            else {
                if (walking.active()) window->stop_actor();
                desired = walking = {};
                // increment() already handles midnight, light and schedules.
                // Like Game_clock::handle_event, mend before spending food.
                window->mend_npcs();
                Actor* party[EXULT_PARTY_MAX + 1];
                const int count = window->get_party(party, 1);
                for (int i = 0; i < count; ++i) party[i]->use_food();
                if (shared_sleep) {
                    // Guests are neither NPCs nor members of Exult's saved party.
                    for (auto& g : guests) if (g.connected && g.actor) {
                        g.actor->mend_wounds(true);
                        g.actor->use_food();
                        const int members = followers(window,g.actor.get(),party);
                        for (int i = 0; i < members; ++i) party[i]->use_food();
                    }
                }
                --hours_left;
                next_hour = now + 470;
                window->get_clock()->increment(60);
                return;
            }
        } else return;
    }
    if (resume_control && !classic) {
        resume_control = false;
        // A classic pursuit can already be executing before now_what()
        // would be called again. Never stop a story-controlled path.
        auto* action = avatar->get_action();
        if (action && avatar->get_schedule_type() == Schedule::combat && u7_fp_manual_combat(avatar)
            && !avatar->in_usecode_control() && !action->as_usecode_path()) {
            avatar->stop();
            avatar->set_action(nullptr);
        }
    }
    auto* ship = classic ? nullptr : mount(0);
    if (!classic && !ship) ship = sailing_ship(window, avatar);
    if (changing_altitude(ship)) {
        desired = walking = {};
        cancel_pending();
        return;
    }
    if (u7_fp_file_tick(window, !classic && !u7_fp_talking(-1) && !pending.id && !locked(window) &&
            loot.expired() && open_book.expired() && !eye.active)) return;
    if (gates[0].opening() || u7_fp_talking(0) || locked(window)) {
        disengage();
        u7_fp_jump_clear();
        if (walking.active() && !avatar->in_usecode_control()) window->stop_actor();
        walking = desired = {};
        cancel_pending();
        return;
    }
    if (u7_fp_jump_tick(window)) {
        disengage();
        walking = desired = {};
        cancel_pending();
        return;
    }
    // A delayed frame must not repeat a checked step in a cave, on a
    // gangplank or on the carpet's final approach to a landing site.
    if (u7_fp_guided_move()) {
        const auto tile = avatar->get_tile();
        if ((ship && !flying_carpet(ship)) || tile.tx + 4096 * tile.ty + 1 != desired.route_origin) desired = {};
    }
    if (walking.active() && !desired.active()) window->stop_actor();
    // Only Veteran reduces running speed in danger, regardless of time spent running.
    const bool danger = !ship && !classic && desired.active()
        && (window->in_combat() || window->is_hostile_nearby());
    const bool limited = danger && desired.run && combat_level == 2;
    const bool speed_changed = limited != sprint_limited || danger != sprint_danger;
    sprint_limited = limited;
    sprint_danger = danger;
    if (ship) {
        if (!rider(0)) sail(window, ship);
    } else if (desired.active() && (speed_changed || !window->is_moving() || window->get_step_tile_delta() == 1
        // A straight walk keeps its starting lift for every collision check.
        // Re-aim from each new level before the next scheduled step on a slope.
        || (!classic && avatar->get_dest().tz != avatar->get_lift())
        || desired.dx != walking.dx || desired.dy != walking.dy || desired.run != walking.run
        || desired.slow != walking.slow || desired.route_origin != walking.route_origin)) {
        if (make_combat_room(window, avatar)) return; // The step can activate an egg.
        int x, y;
        window->get_shape_location(avatar, x, y);
        const int factor = desired.slow ? Mouse::slow_speed_factor : danger && (!desired.run || limited)
            ? (desired.run ? Mouse::medium_speed_factor : Mouse::medium_combat_speed_factor)
            : (desired.run ? Mouse::fast_speed_factor : Mouse::medium_speed_factor);
        window->start_actor(x + desired.dx * 48, y + desired.dy * 48,
            200 * window->get_std_delay() / factor);
    }
    walking = desired;
    if (strike.winding || strike.queued || guard_dir >= 0) {
        strike_tick(window, avatar);
        if (window->get_main_actor() != avatar || !ready || locked(window)) return;
    }
    const auto action = std::exchange(pending, Action{});
    if (!action.id) return;
    auto target = action.object.lock();
    if (u7_fp_cooperative() && action.world && !action.verb && vehicle_part(target.get())) {
        const auto* c = rider(0);
        helm_result = crew_action(window,0,{0,c?Park:Pilot,c?identify(ship):action.id});
        ++helm_serial;
        return;
    }
    if (action.shortcut && (!target || target != resolve(action.id) || action.map != avatar->get_map_num()
            || !shortcut_ready(window) || target->get_outermost() != action.carrier.lock().get()
            || (action.verb == magic_verb ? target.get() != carried_book() : target->get_outermost() != avatar))) {
        if (action.verb == magic_verb) EM_ASM({ Module.fpCast(-1); });
        else transfer_result = -5;
        return;
    }
    if (action.verb == magic_verb) {
        auto* book = target ? target->as_spellbook() : nullptr;
        if (classic || !book || action.map != avatar->get_map_num() || target != resolve(action.id)
            || target->get_outermost() != action.carrier.lock().get()
            || !window->main_actor_can_act()) {
            if (action.slot >= 0) EM_ASM({ Module.fpCast(-1); });
            return;
        }
        if (!action.shortcut) book->fp_bookmark(action.bookmark);
        if (action.slot < 0) return;
        cast_spell(avatar, book, action.slot);
        return;
    }
    if (ship && action.world && !action.verb && target && window->get_moving_barge() == ship
        && target.get() == ship->fp_controls() && window->main_actor_can_act()) {
        // The seated Avatar may be more than a normal interaction's reach
        // from the rigging. Let the actual sail script furl it and stand down.
        ship->stop();
        desired = walking = {};
        helm = {};
        boarding_sail.reset();
        if (target->get_shapenum() == 840) descending = ship->weak_from_this();
        window->get_usecode()->init_conversation();
        target->activate();
        return;
    }
    if (action.verb == wager_verb) {
        transfer_result = place_wager(window, action);
        return;
    }
    if (action.verb == place_verb) {
        // A save/load, map change, pickup or party handoff can occur at
        // a yield. Never silently retarget a queued placement.
        auto pedestal = action.pedestal ? resolve(action.pedestal) : Game_object_shared{};
        if (classic || !target || target != resolve(action.id) || (action.pedestal && !pedestal)
            || action.map != avatar->get_map_num()
            || target->get_shapenum() != action.source_shape || target->get_quantity() != action.source_quantity
            || (action.world ? (!target->get_chunk() || target->get_tile() != action.source)
                             : target->get_outermost() != action.carrier.lock().get())) {
            transfer_result = -1;
        } else {
            transfer_result = u7_fp_place_transfer(target.get(), action.destination, action.world, true,
                                                    pedestal, action.place_amount);
            if (transfer_result == 1) note_forest_item(window, target.get());
        }
        return;
    }
    if (action.world && action.tool_target) {
        transfer_result = -5;
        const auto on = resolve(action.tool_target);
        if (!target || target != resolve(action.id) || !on || !shortcut_ready(window) || window->in_combat()
            || action.map != avatar->get_map_num() || target->get_tile() != action.source
            || !workshop_pair(target.get(), on.get())) return;
        for (const auto& item : {target, on}) {
            if (item->get_owner() || !item->get_chunk() || item->get_map() != avatar->get_map()
                || !visible(item.get(), avatar) || item->get_lift() >= window->get_render_skip_lift()
                || avatar->distance(item.get()) > 10) return;
        }
        deferred_tool = {target, on, Game::get_ticks()};
        window->get_usecode()->init_conversation();
        target->activate();
        if (!pending.id) transfer_result = 1;
        return;
    }
    if (!action.world) {
        if (action.verb == take_offline_verb) {
            transfer_result = u7_fp_offline_transfer(avatar,target.get(),action.slot);
            return;
        }
        if (action.verb == feed_verb) {
            transfer_result = -1;
            if (!target || target->inside_locked()
                || target->get_outermost() != action.carrier.lock().get() || !window->main_actor_can_act()) return;
            // Reagent usecode 34a permits feeding garlic (frame 4) via 813.
            // Other reagents must never be used as meals.
            if (target->get_shapenum() != 377 &&
                !(target->get_shapenum() == 842 && (target->get_framenum() & 31) == 4)) return;
            Actor* recipient = nullptr;
            bool carried = false;
            for (const auto& [id, member] : u7_fp_party(window)) {
                if (id == unsigned(action.slot)) recipient = member;
                if (member == target->get_outermost()) carried = true;
            }
            if (!recipient || !carried || !needs_food(recipient)) return;
            window->get_usecode()->init_conversation();
            ScriptSelection selected(window->get_usecode(), recipient);
            target->activate();
            transfer_result = 1;
        } else if (action.verb == 7) {
            if (!target || target->inside_locked()
                || !window->main_actor_can_act() || target->get_shapenum() == 641) {
                transfer_result = -1;
                return;
            }
            if (const auto source = action.carrier.lock(); source && !action.shortcut) {
                if (classic || action.tool_target || !u7_fp_can_read_scroll(avatar, target.get(), source.get())) {
                    transfer_result = -5;
                    return;
                }
            } else if (target->get_outermost() != avatar && !u7_fp_is_shared_quest_item(target.get())) {
                // 02b5 plays the actual whistle in place. The original gift
                // can land in a companion's bag when the Avatar is full.
                // Recheck reach on the game thread, just as for reagents.
                transfer_result = -1;
                if (classic || action.tool_target || target->get_shapenum() != 693
                    || (target->get_framenum() & 31) != 1) return;
                const auto nearby = u7_fp_party(window);
                if (std::none_of(nearby.begin(), nearby.end(), [&](const auto& member) {
                        return member.second == target->get_outermost();
                    })) return;
            }
            if (action.tool_target) {
                const auto on = resolve(action.tool_target);
                transfer_result = -5;
                if (!on || on->get_owner() || !on->get_chunk() || on->get_map() != avatar->get_map()
                    || !visible(on.get(), avatar) || on->get_lift() >= window->get_render_skip_lift()
                    || avatar->distance(on.get()) > (workshop_pair(target.get(), on.get()) ? 10 : 6)
                    || window->in_combat()) return;
                const bool mine = target->get_shapenum() == 624 && target.get() == avatar->get_readied(lhand)
                    && on->get_shapenum() == 932 && (on->get_framenum() == 2 || on->get_framenum() == 3);
                if (delayed_pair(avatar, target.get(), on.get())) {
                    deferred_tool = {target, on, Game::get_ticks()};
                    window->get_usecode()->init_conversation();
                    target->activate();
                } else if (mine) u7_fp_activate_on(target.get(), on.get());
                else return;
                if (!pending.id) transfer_result = 1;
                return;
            }
            window->get_usecode()->init_conversation();
            if (!classic && target->get_shapenum() == 340 && Game::get_game_type() == BLACK_GATE)
                aim_potion(window, target);
            else if (!is_locked(target.get()) || unlock(window, avatar, target.get())) target->activate();
            // A cancelled targeting script can yield again while closing.
            // A new command already waiting owns the next transfer result.
            if (!pending.id) transfer_result = 1;
        } else {
            // Give and Drop also work on carried items. A queued search
            // action must never fall back to a pack or a different chest.
            auto container = loot.lock();
            if ((container ? identify(container.get()) : 0) != action.loot_id
                || (container && container.get() != u7_fp_loot())) {
                transfer_result = -1;
                return;
            }
            transfer_result = target ? u7_fp_transfer(action.verb, target.get(), container.get(), action.slot) : -1;
            if (transfer_result == 1 && (action.verb == 3 || action.verb == 6))
                note_forest_item(window, target.get());
        }
        return;
    }
    if (!target || target->get_owner() || !target->get_chunk() || target->get_map() != avatar->get_map()
        || !visible(target.get(), avatar) || target->get_lift() >= window->get_render_skip_lift()
        || avatar->distance(target.get()) > 10) {
        if (action.verb == 1) {
            take_result = -static_cast<int>(action.id);
            transfer_result = -5;
        }
        key_result = OutOfReach;
        return;
    }
    if (action.verb == pick_verb) {
        if (classic || window->in_combat() || !window->main_actor_can_act()
            || !accepts_pick(target.get()) || !Fast_pathfinder_client::is_grabable(avatar, target.get())) {
            key_result = OutOfReach;
            return;
        }
        Game_object* pick = nullptr;
        if (!carried_picks(avatar, &pick)) { key_result = NoPicks; return; }
        window->get_usecode()->init_conversation();
        const ScriptSelection selected(window->get_usecode(), target.get());
        pick->activate(); // Original skill roll, trap, breakage and speech.
        key_result = is_locked(target.get()) ? FailedPick : Opened;
        return;
    }
    if (action.verb == 1) {
        transfer_result = u7_fp_transfer(1, target.get(), nullptr, -1);
        // Report the actual shortfall in tenths of a stone, including
        // contents and stacked items. The transfer restored the loose item.
        if (transfer_result == -2)
            take_excess = avatar->get_weight() + target->get_weight() - avatar->get_max_weight() * 10;
        take_result = static_cast<int>(action.id) * (transfer_result > 0 ? 1 : -1);
        return;
    }
    // The player can reach the bars while the speaker is still several
    // tiles inside. Recheck both ends before delivering the double-click.
    if (action.gate_speaker) {
        const auto speaker = resolve(action.gate_speaker);
        auto* actor = speaker ? speaker->as_actor() : nullptr;
        if (classic || window->in_combat() || Game::get_game_type() != BLACK_GATE
            || avatar->get_map_num()
            || !actor || !actor->get_chunk() || actor->get_map() != target->get_map()
            || !actor->can_act() || !visible(actor, avatar)
            || !can_call_through(window, avatar, target.get(), actor)) return;
        target = speaker;
    }
    if (!classic && window->in_combat() && combat_object(target.get())) {
        u7_fp_attack(action.id, 0, !target->as_actor());
        return;
    }
    if (shared_bed(target.get())) {
        const int error = bed_blocker(avatar, target.get());
        EM_ASM({ Module.fpBed?.($0, $1); }, action.id, error);
        return;
    }
    if (is_locked(target.get()) && !window->in_combat() && window->main_actor_can_act()
        && !unlock(window, avatar, target.get())) return;
    // No pixel hit testing here: the WebGL ray selected this exact object.
    // Use coordinates outside persistent UI, then drop the override even
    // when the window ignores the click.
    if (target->get_shapenum() == 251 && (target->get_framenum() & 4))
        boarding_sail = target;
    const int result = u7_fp_begin_talk(0, avatar, target.get());
    if (!result) u7_fp_world_click(target.get());
    else if (result < 0) EM_ASM({ Module.fpTalkBusy?.(); });
}
