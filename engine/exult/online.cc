#ifdef HAVE_CONFIG_H
#include <config.h>
#endif
#include "online.h"
#include "Gump_manager.h"
#include "actors.h"
#include "drag.h"
#include "gamewin.h"
#include "gameclk.h"
#include "party.h"
#include "schedule.h"
#include "chunks.h"
#include "fnames.h"
#include "utils.h"
#include "exceptions.h"
#include <fstream>
#include <limits>
#include <set>
#ifdef U7_FIRST_PERSON
#include <emscripten/emscripten.h>
#endif

Main_actor* Game_window::get_online_avatar(int slot) const {
    if (slot < 0 || slot >= 4) return nullptr;
    const int number = online_npcs[slot];
    return number >= 0 && number < static_cast<int>(npcs.size())
        ? dynamic_cast<Main_actor*>(npcs[number].get()) : nullptr;
}
int Game_window::get_online_slot(const Actor* actor) const {
    if (!actor) return -1;
    for (int slot = 0; slot < 4; ++slot)
        if (get_online_avatar(slot) == actor) return slot;
    return -1;
}
int Game_window::get_online_barge_slot(const Barge_object* barge) const {
    if (!barge) return -1;
    if (moving_barge == barge) return get_online_slot(main_actor);
    for (int slot = 0; slot < 4; ++slot)
        if (get_online_avatar(slot) && online_states[slot].barge == barge)
            return slot;
    return -1;
}
bool Game_window::online_is_connected(int slot) const {
    return slot >= 0 && slot < 4 && online_connected[slot] && get_online_avatar(slot);
}
bool Game_window::enable_online(bool enabled) {
    if (!main_actor || main_actor->is_pos_invalid()) return false;
    online_enabled = enabled;
    if (!enabled) {
        for (int slot = 1; slot < 4; ++slot) remove_online_avatar(slot);
        select_online_avatar(0);
    }
    return true;
}
int Game_window::online_context_for(const Actor* actor) const {
    int slot = get_online_slot(actor);
    if (slot >= 0) return slot;
    if (!actor || !online_enabled) return -1;
    if (actor->is_in_party()) return get_online_slot(party_man->leader_for(actor));
    int nearest = -1, distance = std::numeric_limits<int>::max();
    for (int candidate = 0; candidate < 4; ++candidate) {
        auto* avatar = get_online_avatar(candidate);
        if (!online_is_connected(candidate) || avatar->get_map() != actor->get_map()) continue;
        const int gap = avatar->distance(actor);
        if (gap < distance) { nearest = candidate; distance = gap; }
    }
    return nearest;
}
void Game_window::select_online_avatar(int slot) {
    auto* avatar = get_online_avatar(slot);
    if (!avatar || avatar->is_pos_invalid()) return;
    if (avatar == main_actor) {
        // A teleport can change the actor's map during an existing scope.
        if (get_map() != avatar->get_map()) {
            set_map(avatar->get_map_num());
            camera_actor = avatar;
            center_view(avatar->get_tile());
        }
        return;
    }
    const int previous = get_online_slot(main_actor);
    switch_online_actor(avatar, previous >= 0 ? &online_states[previous] : nullptr, online_states[slot]);
}
void Game_window::switch_online_actor(Main_actor* avatar, Online_player_state* previous, Online_player_state& next) {
    if (previous) {
        auto& state = *previous;
        state.camera = camera_actor;
        state.barge = moving_barge;
        state.dragging = dragging;
        dragging = nullptr;
        state.combat = combat;
        state.ambient_light = ambient_light;
        state.infravision = infravision_active;
        state.special_light = special_light;
        state.theft_warnings = theft_warnings;
        state.theft_cx = theft_cx;
        state.theft_cy = theft_cy;
        state.initialized = true;
    }
    auto& state = next;
    main_actor = avatar;
    camera_actor = state.camera && !state.camera->is_pos_invalid()
        && state.camera->get_map() == avatar->get_map() ? state.camera : avatar;
    // The map singleton belongs to the executing actor, not the host's camera.
    set_map(avatar->get_map_num());
    moving_barge = state.barge;
    if (previous) {
        // Exactly one owner for each drag: the live field or its parked slot.
        dragging = state.dragging;
        state.dragging = nullptr;
    }
    combat = state.combat;
    ambient_light = state.ambient_light;
    infravision_active = state.infravision;
    special_light = state.special_light;
    theft_warnings = state.theft_warnings;
    theft_cx = state.theft_cx;
    theft_cy = state.theft_cy;
    state.initialized = true;
    // The view follows the context: on-screen tests, roofs and dungeon state
    // belong to this player. The palette does not change here. Every NPC
    // event near another player switches context, and a palette reset on
    // each one showed the previous player's lighting and presented the
    // screen twice. u7_online_frames applies each view's palette instead.
    center_view(camera_actor->get_tile());
}

#ifdef U7_FIRST_PERSON
namespace {
    int guest_owner = 0;
    // Session players are never registered in npc.dat or online.dat.
    // Reusing a slot with a new actor must not inherit the old actor's
    // personal light, theft warnings, camera or vehicle.
    struct Temporary_view {
        Game_object_weak owner;
        Online_player_state state;
    };
    std::array<Temporary_view, 4> views;
}

extern "C" EMSCRIPTEN_KEEPALIVE int u7_fp_guest_owner() {
    return guest_owner;
}

U7_guest_scope::U7_guest_scope(Actor* actor) {
    auto* window = Game_window::get_instance();
    auto* avatar = dynamic_cast<Main_actor*>(actor);
    if (!window || !window->main_actor || !avatar || !avatar->get_chunk() || window->main_actor == avatar) return;
    int slot = 0;
    if (window->get_npc(0) != avatar) {
        for (slot = 1; slot < 4 && u7_fp_guest_actor(slot) != avatar; ++slot) {}
        if (slot == 4) return;
    }
    previous = window->main_actor;
    prior_slot = guest_owner;
    auto& target = views[slot];
    if (target.owner.lock().get() != avatar) {
        target.state = {};
        target.owner = avatar->weak_from_this();
    }
    guest_owner = slot;
    views[prior_slot].owner = previous->weak_from_this();
    window->switch_online_actor(avatar, &views[prior_slot].state, target.state);
}

U7_guest_scope::~U7_guest_scope() {
    if (!previous) return;
    auto* window = Game_window::get_instance();
    auto& outgoing = views[guest_owner].state;
    guest_owner = prior_slot;
    // A world reset during an interaction invalidates the old view.
    if (!window || views[prior_slot].owner.lock().get() != previous || !previous->get_chunk()) return;
    window->switch_online_actor(previous, &outgoing, views[prior_slot].state);
}
#endif

bool Game_window::add_online_avatar(int slot, const std::string& name) {
    if (!online_enabled || slot < 1 || slot > 3) return false;
    auto* avatar = get_online_avatar(slot);
    if (!avatar) {
        auto* host = get_online_avatar(0);
        if (!host || host->is_pos_invalid() || host->is_dead()) return false;
        const int previous = get_online_slot(main_actor);
        select_online_avatar(0);
        const auto spot = Map_chunk::find_spot(host->get_tile(), 8,
            host->get_shapenum(), host->get_framenum(), 1);
        if (spot.tx < 0) { select_online_avatar(previous); return false; }
        // USECODE reserves -356 for the initiating Avatar and -357..-359.
        // Guest NPC references must never alias those interpreter sentinels.
        while (npcs.size() >= 356 && npcs.size() < 360) {
            auto reserved = std::make_shared<Npc_actor>("Reserved", 0, npcs.size());
            reserved->set_schedule_type(Schedule::wait);
            reserved->set_unused(true);
            npcs.push_back(reserved);
        }
        const int number = static_cast<int>(npcs.size());
        auto newcomer = std::make_shared<Main_actor>(name, host->get_shapenum(), number);
        avatar = newcomer.get();
        npcs.push_back(newcomer);
        bodies.resize(npcs.size());
        online_npcs[slot] = number;
        // New players receive their own baseline stats; no quest items or
        // inventory are duplicated from another Avatar.
        for (int property : {Actor::strength, Actor::dexterity, Actor::intelligence,
             Actor::combat, Actor::magic, Actor::exp, Actor::training})
            avatar->set_property(property, host->get_property(property));
        avatar->set_property(Actor::health, avatar->get_property(Actor::strength));
        avatar->set_property(Actor::mana, avatar->get_property(Actor::magic));
        avatar->set_property(Actor::food_level, 24);
        avatar->set_skin_color(host->get_skin_color());
        avatar->set_alignment(Actor::good);
        avatar->set_schedule_type(Schedule::wait);
        avatar->move(spot.tx, spot.ty, spot.tz, host->get_map_num());
        select_online_avatar(previous);
        // The new actor was invalid before its first move, so its scope could
        // not select it. Recompute the current camera's roof after that move.
        if (camera_actor && !camera_actor->is_pos_invalid())
            center_view(camera_actor->get_tile());
    }
    if (!name.empty()) avatar->set_npc_name(name.substr(0, 32).c_str());
    // New Main_actor objects bypass Actor::read, which normally supplies this
    // mobility flag. Without it collision rejects every ordinary ground tile.
    // Also repair a retained guest created before this initialization existed.
    avatar->set_type_flag(Actor::tf_walk);
    avatar->set_flag(Obj_flags::in_party);
    avatar->set_flag_recursively(Obj_flags::okay_to_take);
    online_connected[slot] = true;
    return true;
}
void Game_window::remove_online_avatar(int slot) {
    if (slot < 1 || slot > 3) return;
    online_connected[slot] = false;
    // Whatever the player was holding goes back where it came from, and the
    // windows only they could see close with them.
    cancel_online_drag(slot);
    gump_man->close_player_gumps(slot);
    if (auto* avatar = get_online_avatar(slot)) {
        avatar->stop();
        avatar->set_schedule_type(Schedule::wait);
    }
    // Followers retain their leader and wait with the disconnected Avatar.
    // Rejoining this slot returns the existing character and possessions.
}
void Game_window::clear_online_state() {
    // Removing equipped objects while maps are being destroyed can invoke
    // readied callbacks. Their actor scopes must not recenter/reload a map.
    online_enabled = false;
    online_npcs = {{0, -1, -1, -1}};
    // Held objects belong to the world being torn down.
    for (auto& state : online_states) delete state.dragging;
    online_states = {};
    party_man->clear_online_state();
}
void Game_window::set_online_session(bool active) {
    if (online_session == active) return;
    online_session = active;
    if (!active) online_world_paused = false;
    // Inventories stop pausing the world while a room is open (and pause it
    // again afterwards, as solo play expects).
    gump_man->refresh_gump_pauses();
    if (!active && main_actor) clock->reset_palette();
}
bool Game_window::online_member_absent(const Actor* actor) const {
    if (!online_enabled || !actor) return false;
    int slot = get_online_slot(actor);
    if (slot < 0 && actor->is_in_party()) slot = get_online_slot(party_man->leader_for(actor));
    return slot > 0 && !online_is_connected(slot);
}
Dragging_info*& Game_window::online_drag(int slot) {
    // The selected player's drag is live; everyone else's is parked.
    if (slot < 0 || slot >= 4 || slot == get_online_slot(main_actor)) return dragging;
    return online_states[slot].dragging;
}
void Game_window::cancel_online_drag(int slot) {
    if (slot < 0 || slot >= 4) return;
    Dragging_info*& held = online_drag(slot);
    Dragging_info* drag = held;
    if (!drag) return;
    held = nullptr;    // Detached first: putting it back can run usecode.
    Main_actor* holder = get_online_avatar(slot);
    const Tile_coord fallback = holder && !holder->is_pos_invalid()
        ? holder->get_tile() : Tile_coord(-1, -1, -1);
    {
        Online_actor_scope scope(holder);
        drag->cancel(fallback);
    }
    delete drag;
}
void Game_window::cancel_drags_from(const Gump* gump) {
    if (!gump) return;
    for (int slot = 0; slot < 4; ++slot) {
        Dragging_info* drag = online_drag(slot);
        if (drag && drag->gump == gump) cancel_online_drag(slot);
    }
}
void Game_window::read_online_state(int npc_count) {
    if (!U7exists(ONLINEDAT)) return;
    auto input = U7open_in(ONLINEDAT);
    std::string magic;
    int version = 0;
    if (!input || !(*input >> magic >> version) || magic != "U7ONLINE"
        || (version != 1 && version != 2)) throw file_read_exception(ONLINEDAT);
    std::array<int, 4> registry{{0, -1, -1, -1}};
    std::array<Online_player_state, 4> states{};
    std::vector<std::pair<int, int>> assignments;
    std::set<int> seen{0};
    for (int slot = 1; slot < 4; ++slot) {
        int number = -1;
        if (!(*input >> number)) throw file_read_exception(ONLINEDAT);
        if (number != -1 && (number <= 0 || number >= npc_count
            || !seen.insert(number).second)) throw file_read_exception(ONLINEDAT);
        registry[slot] = number;
    }
    int count = 0;
    if (!(*input >> count) || count < 0 || count > npc_count)
        throw file_read_exception(ONLINEDAT);
    std::set<int> members;
    for (int i = 0; i < count; ++i) {
        int member, leader;
        if (!(*input >> member >> leader) || member <= 0 || member >= npc_count
            || seen.count(member) || !seen.count(leader) || !members.insert(member).second)
            throw file_read_exception(ONLINEDAT);
        assignments.emplace_back(member, leader);
    }
    if (version == 2) {
        for (auto& state : states) {
            int fighting, ambient, infrared, cx, cy;
            long long light, warnings;
            if (!(*input >> fighting >> ambient >> infrared >> light >> warnings >> cx >> cy)
                || fighting < 0 || fighting > 1 || ambient < 0 || ambient > 1
                || infrared < 0 || infrared > 1 || light < 0 || light > 0xffffffffLL
                || warnings < 0 || warnings > std::numeric_limits<int>::max()
                || cx < -1 || cx > std::numeric_limits<short>::max()
                || cy < -1 || cy > std::numeric_limits<short>::max())
                throw file_read_exception(ONLINEDAT);
            state.combat = fighting != 0;
            state.ambient_light = ambient != 0;
            state.infravision = infrared != 0;
            state.special_light = static_cast<unsigned long>(light);
            state.theft_warnings = static_cast<int>(warnings);
            state.theft_cx = static_cast<short>(cx);
            state.theft_cy = static_cast<short>(cy);
            state.initialized = true;
        }
    }
    *input >> std::ws;
    if (!input->eof()) throw file_read_exception(ONLINEDAT);
    // Validate the whole record before changing actor types or ownership.
    online_npcs = registry;
    online_states = states;
    party_man->clear_online_state();
    for (const auto& assignment : assignments)
        party_man->restore_leader(assignment.first, assignment.second);
    if (version == 2) {
        const auto& host = states[0];
        combat = host.combat;
        ambient_light = host.ambient_light;
        infravision_active = host.infravision;
        special_light = host.special_light;
        theft_warnings = host.theft_warnings;
        theft_cx = host.theft_cx;
        theft_cy = host.theft_cy;
    }
    // Saved extra Avatars still require independent map simulation even before
    // somebody opens a network room. Browser transport activation is separate.
    for (int slot = 1; slot < 4; ++slot)
        if (online_npcs[slot] >= 0) online_enabled = true;
}
void Game_window::write_online_state() {
    const int current = get_online_slot(main_actor);
    if (current >= 0) {
        auto& state = online_states[current];
        state.combat = combat;
        state.ambient_light = ambient_light;
        state.infravision = infravision_active;
        state.special_light = special_light;
        state.theft_warnings = theft_warnings;
        state.theft_cx = theft_cx;
        state.theft_cy = theft_cy;
        state.initialized = true;
    }
    auto output = U7open_out(ONLINEDAT);
    if (!output) throw file_write_exception(ONLINEDAT);
    *output << "U7ONLINE 2\n" << online_npcs[1] << ' ' << online_npcs[2]
        << ' ' << online_npcs[3] << '\n';
    const auto leaders = party_man->get_leader_assignments();
    *output << leaders.size() << '\n';
    for (const auto& pair : leaders) *output << pair.first << ' ' << pair.second << '\n';
    for (const auto& state : online_states)
        *output << static_cast<int>(state.combat) << ' '
            << static_cast<int>(state.ambient_light) << ' '
            << static_cast<int>(state.infravision) << ' ' << state.special_light << ' '
            << state.theft_warnings << ' ' << state.theft_cx << ' ' << state.theft_cy << '\n';
    output->flush();
    if (!*output) throw file_write_exception(ONLINEDAT);
}
Online_actor_scope::Online_actor_scope(const Actor* actor)
    : window(Game_window::get_instance()), previous(-1) {
    if (window && window->is_online()) {
        previous = window->get_online_slot(window->get_main_actor());
        window->select_online_avatar(window->online_context_for(actor));
    }
}
Online_actor_scope::~Online_actor_scope() {
    if (previous >= 0 && window->is_online()) window->select_online_avatar(previous);
}
