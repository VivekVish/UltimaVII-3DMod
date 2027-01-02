// SPDX-License-Identifier: GPL-2.0-or-later
// World and inventory actions run on Exult's event loop. Work with the
// selected object itself, including its quantity, contents and usecode state.
#include "actors.h"
#include "barge.h"
#include "cheat.h"
#include "chunks.h"
#include "first-person-profiles.h"
#include "gamemap.h"
#include "gamewin.h"
#include "objiter.h"
#include "paths.h"
#include "ready.h"
#include "theft_status.h"
#include "weaponinf.h"

#include <algorithm>
#include <utility>
#include <vector>

extern std::vector<std::pair<unsigned, Actor*>> u7_fp_party(Game_window*);
extern void u7_fp_activate_on(Game_object*, Game_object*);
extern bool u7_fp_okay_to_take(Game_object*);
extern bool u7_fp_golem_identity(Game_object*);
extern Actor* u7_fp_gift_recipient(Actor*, unsigned);

// Most objects in Black Gate can be held. A shortcut should activate a
// potion, scroll or tool, not put it in the player's primary hand.
int u7_fp_gear_slot(Game_object* item) {
    if (!item || u7_fp_pack_only(item->get_shapenum(), item->get_framenum())
        || item->as_container() || !item->is_dragable()) return -1;
    const auto& info = item->get_info();
    const auto* weapon = info.get_weapon_info();
    // 02F8 checks the primary hand before asking for a mirror. Once
    // bound, the gem can share the hands with the blade in 0846.
    if (item->get_shapenum() == 760) {
        if (item->get_framenum() == 12) return lhand;
        if (item->get_framenum() == 13) return rhand;
    }
    // The completed quest item has no combat stats until the bond.
    if (item->get_shapenum() == 668 && item->get_framenum() == 15) return lhand;
    if (item->get_shapenum() == 623) return lhand;
    switch (info.get_ready_type()) {
    case both_hands:
    case lhand:
        // Both a spiked shield and a sword of defence give armour and
        // deal damage. Only the shield has an off-hand paperdoll entry.
        if (info.get_armor_info() && info.is_object_allowed(item->get_framenum(), rhand)) return rhand;
        return weapon && weapon->get_damage() > 0 ? lhand : -1;
    case torso:
        // Black Gate lists the cloak and kidney belt as torso items,
        // but Exult wears them in their alternate spots.
        if (info.get_alt_ready1() == neck) return amulet;
        if (info.get_alt_ready1() == belt) return belt;
        return torso;
    case rhand: case head: case legs: case feet: case amulet:
    case quiver: case earrings: case cloak: case gloves: case lfinger: case rfinger:
        return info.get_ready_type();
    case lrgloves: return lfinger;
    case neck: return amulet;
    default: return -1;
    }
}

// The inventory comparison and the actual transfer use the same plan.
// Exult stores a multi-slot item only at its primary index, leaving the
// other positions apparently empty even though they cannot accept gear.
std::vector<int> u7_fp_swap_slots(Actor* actor, Game_object* item) {
    const int slot = u7_fp_gear_slot(item);
    if (!actor || slot < 0) return {};
    const auto& info = item->get_info();
    const int ready = info.get_ready_type();
    if (ready == lfinger && actor->get_readied(lfinger) && actor->fits_in_spot(item, rfinger))
        return {rfinger};
    if (ready == both_hands) return {lhand, rhand};
    if (ready == lrgloves) return {lfinger, rfinger, gloves};
    if (slot == amulet && (ready == neck || info.get_alt_ready1() == neck || info.get_alt_ready2() == neck))
        return {amulet, cloak};

    auto occupies = [&](int primary, int type) {
        auto* worn = actor->get_readied(primary);
        return worn && worn->get_info().get_ready_type() == type;
    };
    if (slot == rhand && occupies(lhand, both_hands)) return {rhand, lhand};
    if ((slot == rfinger || slot == gloves) && occupies(lfinger, lrgloves)) return {slot, lfinger};
    if (slot == cloak && occupies(amulet, neck)) return {cloak, amulet};
    return {slot};
}

namespace {
enum Verb { Take = 1, TakeAll, Store, Equip, Unequip, Drop, Give = 8, FitParty = 13 };
enum Result {
    Done = 1, Partial = 2, Invalid = -1, TooHeavy = -2, NoRoom = -3,
    CannotEquip = -4, Blocked = -5, CannotRemove = -6, Empty = -7, WrongPrism = -8
};

bool inside(Game_object* item, Container_game_object* container) {
    if (!container) return false;
    for (auto* p = item->get_owner(); p; p = p->get_owner()) {
        if (p == container) return true;
    }
    return false;
}

bool reachable(Actor* avatar, Game_object* obj) {
    if (obj->inside_locked()) return false;
    auto* root = obj->get_outermost();
    if (root == avatar) return true;
    return !root->as_actor() && root->get_chunk() && root->get_map() == avatar->get_map()
        && root->is_findable() && avatar->distance(root) <= 10
        && root->get_lift() < Game_window::get_instance()->get_render_skip_lift()
        && Fast_pathfinder_client::is_grabable(avatar, root);
}

// Avoid Actor::add here. Picking something up shouldn't equip it, even
// with empty hands. A pack is optional. Keep stacks and unique keys intact.
bool stow(Actor* avatar, Game_object* item, Container_game_object* source) {
    auto* pack = avatar->get_readied(backpack);
    if (pack && pack != item && pack != source && pack->as_container()
        && pack->add(item, false, false)) return true;
    return avatar->Container_game_object::add(item, false, false);
}

// Exult represents multi-slot items with a special ready type. add_readied
// takes the actual slot and maintains the other occupied slots internally.
int equipment_slot(Actor* avatar, Game_object* item, int slot) {
    const int ready = item->get_info().get_ready_type();
    if (u7_fp_pack_only(item->get_shapenum(), item->get_framenum())
        || ready < 0 || ready == ucont || ready > scabbard) return -1;
    if (slot == -1) {
        slot = avatar->find_best_spot(item);
        if (slot == both_hands) slot = lhand;
        if (slot == lrgloves) slot = lfinger;
        if (slot == neck) slot = amulet;
        if (slot == scabbard) slot = belt;
    }
    if (slot < 0 || slot >= ucont || !avatar->fits_in_spot(item, slot)) return -1;
    return slot;
}

bool placement_spot(Game_window*, Actor*, Game_object*, const Tile_coord&, Game_object*);

// Test the whole footprint like Game_window::drop_at_lift. Prefer a tile
// in view, then try progressively wider angles around the Avatar.
bool ground_spot(Actor* avatar, Game_object* item, int direction, Tile_coord& pos, bool from_loot) {
    if (direction < 0 || direction >= 8) direction = avatar->get_dir_facing();
    const auto& info = item->get_info();
    const int w = info.get_3d_xtiles(item->get_framenum());
    const int h = info.get_3d_ytiles(item->get_framenum());
    for (int offset : {0, 1, -1, 2, -2, 3, -3, 4}) {
        pos = avatar->get_tile().get_neighbor((direction + offset + 8) % 8);
        int lift;
        if (Map_chunk::is_blocked(info.get_3d_height(), pos.tz, pos.tx - w + 1,
                pos.ty - h + 1, w, h, lift, MOVE_WALK, 1)) continue;
        // Keep loot off the body or chest and clear of previous drops.
        if (from_loot && lift > pos.tz) continue;
        pos.tz = lift;
        if (from_loot ? placement_spot(Game_window::get_instance(), avatar, item, pos, nullptr)
                      : Fast_pathfinder_client::is_grabable(avatar, pos)) return true;
    }
    return false;
}

// is_grabable permits short detours. A first-person drag also needs a
// direct line from the Avatar to both ends. Intersect the segment between
// tile centres with each solid's actual volume, including diagonal walls.
bool occludes(const Tile_coord& from, double eye, const Tile_coord& to, const Block& box) {
    double enter = 0, leave = 1;
    auto crosses = [&](double low, int size, double delta) {
        double high = low + size;
        if (!delta) return low <= 0 && high >= 0;
        if (delta < 0) std::swap(low, high);
        enter = std::max(enter, low / delta);
        leave = std::min(leave, high / delta);
        return enter <= leave;
    };
    // Tile X/Y denote centres. Z denotes the supporting plane, so end
    // slightly above it to avoid intersecting the selected surface itself.
    return crosses(Tile_coord::delta(from.tx, box.x) - .5, box.w, Tile_coord::delta(from.tx, to.tx))
        && crosses(Tile_coord::delta(from.ty, box.y) - .5, box.d, Tile_coord::delta(from.ty, to.ty))
        && crosses(box.z - eye, box.h, to.tz + .025 - eye);
}

bool placement_spot(Game_window* window, Actor* avatar, Game_object* item,
                    const Tile_coord& dest, Game_object* source) {
    const auto& info = item->get_info();
    const int w = info.get_3d_xtiles(item->get_framenum());
    const int d = info.get_3d_ytiles(item->get_framenum());
    const int h = std::max(1, info.get_3d_height());
    const auto origin = avatar->get_tile();
    if (dest.tz >= window->get_render_skip_lift() || dest.tz + h > 256
        || dest.tz < origin.tz - 5 || dest.tz > origin.tz + 5
        || origin.distance_2d(dest) > 10) return false;

    // Like drop_at_lift, but no automatic step or fall away from the
    // preview. Every tile must be supported at exactly the selected lift.
    int lift;
    if (Map_chunk::is_blocked(h, dest.tz, dest.tx-w+1, dest.ty-d+1,
            w, d, lift, MOVE_WALK, 0, 0) || lift != dest.tz) return false;
    const auto old = item->get_chunk() ? item->get_footprint() : TileRect(0,0,0,0);
    for (int i = 0; i < w; ++i) for (int j = 0; j < d; ++j) {
        Tile_coord tile(dest.tx-i, dest.ty-j, dest.tz);
        tile.fixme();
        if (old.has_world_point(tile.tx,tile.ty) || origin.distance_2d(tile) > 10) return false;
        if (tile.tz == 0) {
            auto* chunk = window->get_map()->get_chunk(tile.tx/c_tiles_per_chunk, tile.ty/c_tiles_per_chunk);
            if (chunk->get_flat(tile.tx%c_tiles_per_chunk, tile.ty%c_tiles_per_chunk).is_invalid())
                return false;
        }
    }

    // The chunk collision cache excludes non-solid loose items and allows
    // standing on actors. Also check their footprints, including objects
    // anchored in a neighbouring chunk. Shape widths/depths are 1..8.
    Game_object_vector nearby;
    Game_object::find_nearby(nearby, origin, -1, 10+7, 0xa0); // include invisible and transparent
    // Placement raises the camera from 1.72 to 2.30 world units, leaving
    // 0.16 units below an overhead surface. Each lift is half a world unit.
    const int ceiling = avatar->get_chunk()->get_lowest_blocked(origin.tz + 4,
        avatar->get_tx(), avatar->get_ty());
    const double eye = std::min(origin.tz + 4.6, ceiling < 0 ? 256.0 : ceiling - .32);
    const auto start = source ? source->get_center_tile() : origin;
    for (auto* other : nearby) {
        if (other == item || other->as_egg()) continue;
        const auto box = other->get_block();
        const int dx = Tile_coord::delta(dest.tx, box.x), dy = Tile_coord::delta(dest.ty, box.y);
        if (dx <= 0 && dx + box.w > 1-w && dy <= 0 && dy + box.d > 1-d
            && box.z < dest.tz+h && box.z + std::max(1,box.h) >= dest.tz) {
            if (other->as_actor() || other->get_info().is_door()) return false;
            if (other->is_dragable() && box.z + std::max(1,box.h) > dest.tz) return false;
        }
        if (other->as_actor() || !box.h || !other->get_info().is_solid()) continue;
        // A small loose prop occupies its own tile, but like the preview
        // it doesn't prevent reaching another tile on the same surface.
        if (box.h == 1 && other->is_dragable() && !other->as_container()) continue;
        if (occludes(origin, eye, dest, box) || (source && occludes(origin, eye, start, box)))
            return false;
    }
    return Fast_pathfinder_client::is_grabable(avatar, dest);
}

// Resolve both ends against the live party. A handle is never an NPC
// number, and zero names the Avatar only as a destination.
Actor* recipient(Game_window* window, Actor* sender, int verb, int slot) {
    bool present = false;
    Actor* result = verb == Give ? nullptr : sender;
    for (auto [id, actor] : u7_fp_party(window)) {
        if (actor == sender) present = true;
        else if (verb == Give && slot >= 0 && id == static_cast<unsigned>(slot)) result = actor;
    }
    if (present && !result && verb == Give && slot > 0)
        result = u7_fp_gift_recipient(sender, static_cast<unsigned>(slot));
    return present ? result : nullptr;
}

int transfer(Game_window* window, Actor* avatar, int verb, Game_object* item,
             Container_game_object* loot, int slot, const Tile_coord* aim = nullptr,
             bool offering = false) {
    if (!item || item->as_actor() || item->as_egg()) return Invalid;
    if (u7_fp_golem_identity(item)) return CannotRemove;
    auto* owner = item->get_owner();
    // The Avatar reaches into the open container. The selected companion
    // receives the original object directly, even if the Avatar is full.
    const bool from_loot = loot && (verb == Give || verb == Drop);
    const bool reposition = aim && !owner;
    const bool gear = verb == Equip || verb == Unequip || (verb == Drop && !reposition) || verb == Give;
    auto* actor = gear && !from_loot && !offering ? item->get_outermost()->as_actor() : avatar;
    if (!actor) return Invalid;
    auto* receiver = gear ? recipient(window, actor, verb, slot) : actor;
    if (!receiver) return Invalid;
    const bool carried = offering || item->get_outermost() == actor;
    const int worn = owner ? owner->find_readied(item) : -1;
    if (worn == ucont || !item->is_dragable()) return CannotRemove;
    if (item->inside_locked()) return Blocked;
    if (verb == Take || from_loot || reposition) {
        // Loose world objects and items selected inside a specific open
        // container are distinct. A stale id must never cross the two.
        if (loot ? !inside(item, loot) : owner != nullptr) return Invalid;
        if (!reachable(avatar, item)) return Blocked;
    } else if (!carried || !owner) return Invalid;

    if (verb == Store) {
        if (!loot || loot == owner || loot == item || inside(loot, item->as_container()))
            return Invalid;
        if (!loot->has_room(item) && !cheat.in_hack_mover()) return NoRoom;
    }
    std::vector<std::pair<int, Game_object_shared>> displaced;
    if (verb == Equip) {
        // Equip (-1) and shortcuts (-2) replace worn gear in its proper
        // spot. A shortcut can also draw a stowed item from the belt.
        // Explicit drags still require the exact vacant slot requested.
        if (worn >= 0 && slot == -1) return CannotEquip;
        const auto plan = slot == -1 || slot == -2 ? u7_fp_swap_slots(actor, item) : std::vector<int>{};
        slot = plan.empty() ? equipment_slot(actor, item, slot) : plan.front();
        if (slot < 0) return CannotEquip;
        for (int spot : plan) {
            auto* old = actor->get_readied(spot);
            if (!old || old == item) continue;
            if (!old->is_dragable() || old->inside_locked()) return CannotRemove;
            displaced.emplace_back(spot, shared_from_obj(old));
        }
    }
    if (verb == Unequip && worn < 0) return CannotRemove;
    Tile_coord destination;
    if (aim) destination = *aim;
    else if (verb == Drop && !ground_spot(actor, item, slot, destination, from_loot)) return Blocked;

    // Dragging_info::drop_on_map only treats moving an object more than
    // two tiles from its old position as possible theft.
    const bool theft = !carried && (!aim || item->get_tile().distance(*aim) > 2) && Theft_status::can_be_theft(
        u7_fp_okay_to_take(item), cheat.in_hack_mover(), window->is_in_dungeon());
    const int original_map = avatar->get_map_num();
    const int old_weight = receiver->get_weight();
    // Reject an overweight gift before firing an unreadied script.
    if (verb == Give && !cheat.in_hack_mover()
        && old_weight + item->get_weight() > receiver->get_max_weight() * 10) return TooHeavy;
    const auto source = owner ? Tile_coord(item->get_tx(), item->get_ty(), item->get_lift())
                              : item->get_tile();
    const auto footprint = owner ? TileRect(0, 0, 0, 0) : item->get_footprint();
    const int top = source.tz + item->get_info().get_3d_height();
    auto* chunk = item->get_chunk();
    // Usecode can run synchronously in remove/add_readied. Keep all
    // participants alive and never reclaim something moved by a script.
    const auto keep_owner = shared_from_obj(owner);
    const auto keep_actor = shared_from_obj(actor), keep_receiver = shared_from_obj(receiver);
    Game_object_shared keep;
    if (owner == actor && worn < 0) {
        keep = shared_from_obj(item);
        actor->Container_game_object::remove(item); // No unreadied event for loose items.
    } else {
        item->remove_this(&keep);
    }
    if (item->get_owner() || !item->is_pos_invalid()) return CannotRemove;

    auto reject = [&](int reason) {
        if (!owner) {
            item->move(source);
        } else {
            // Skip capacity only when restoring the exact original object.
            bool restored = worn >= 0 && !owner->get_readied(worn)
                && owner->add_readied(item, worn, false, true, false);
            if (!restored) restored = owner->Container_game_object::add(item, true, false);
            if (item->get_owner() == owner) item->set_shape_pos(source.tx, source.ty);
            if (!restored) item->move(actor->get_tile());
        }
        return reason;
    };

    if (gear && worn >= 0 && recipient(window, actor, verb, slot) != receiver) return reject(Blocked);

    // Check after detaching, just like Dragging_info::Check_weight. Moving
    // gear already carried adds no weight, except out of magical storage.
    if (verb != Drop && (verb != Store || loot->get_outermost() == avatar)) {
        const int total = receiver->get_weight() + item->get_weight();
        if (!cheat.in_hack_mover() && total > old_weight && total > receiver->get_max_weight() * 10)
            return reject(TooHeavy);
    }
    if (verb == Equip) {
        // Use the ordinary removal checks, including unreadied scripts
        // and pack space. Roll back only objects we still control.
        size_t removed = 0;
        auto cancel = [&](int reason, bool restore_item = true) {
            while (removed) {
                const auto& [spot, old] = displaced[--removed];
                if (!actor->get_readied(spot) && old->get_outermost() == actor
                    && old->get_owner() && old->get_owner()->find_readied(old.get()) < 0)
                    transfer(window, avatar, Equip, old.get(), nullptr, spot);
            }
            return restore_item ? reject(reason) : reason;
        };
        for (const auto& [spot, old] : displaced) {
            // An earlier script may have moved the intended occupant.
            if (actor->get_readied(spot) != old.get()) return cancel(Blocked);
            const int result = transfer(window, avatar, Unequip, old.get(), nullptr, -1);
            if (result != Done) return cancel(result);
            ++removed;
            if (recipient(window, actor, verb, slot) != receiver || !window->main_actor_can_act())
                return cancel(Blocked);
        }
        if (actor->get_readied(slot) || !actor->add_readied(item, slot, false, false, false))
            return cancel(CannotEquip);
        // The readied script may have consumed or moved the new item.
        if (actor->get_readied(slot) != item) return cancel(CannotEquip, false);
    } else if (verb == Store) {
        if (!reachable(avatar, loot)) return reject(Blocked);
        if (!loot->add(item, false, false)) return reject(NoRoom);
    } else if (verb == Drop) {
        // An unreadied script can change the map, the item or the scene.
        if (aim && worn >= 0 && (!avatar->get_chunk() || avatar->get_map_num() != original_map
            || !window->main_actor_can_act() || !item->is_dragable()
            || !placement_spot(window, avatar, item, destination, actor == avatar ? nullptr : actor)))
            return reject(Blocked);
        item->move(destination);
        if (!item->get_chunk()) return reject(Blocked);
        item->get_chunk()->activate_eggs(item, destination.tx, destination.ty,
            destination.tz, destination.tx, destination.ty);
    } else if (!stow(receiver, item, verb == Give ? nullptr : loot)) {
        return reject(NoRoom);
    }

    if (!owner) {
        chunk->activate_eggs(item, source.tx, source.ty, source.tz, source.tx, source.ty);
        Map_chunk::gravity(footprint, top);
    }
    if (auto* barge = window->get_moving_barge()) barge->set_to_gather();
    if (theft) window->theft();
    window->set_all_dirty();
    return Done;
}
// Zorn distributes the finished helmets to the party, not necessarily one
// per pack. Use ordinary gear actions so full bags, weight limits, readied
// scripts and proximity all apply. Never take another traveller's worn helm.
int fit_party(Game_window* window, Actor* avatar, Game_object* selected) {
    constexpr int helmet = 638;
    if (selected->get_shapenum() != helmet || selected->inside_locked()
        || !recipient(window, selected->get_outermost()->as_actor(), Equip, head)
        || !window->main_actor_can_act()) return Invalid;
    int result = Done;
    for (const auto& [id, actor] : u7_fp_party(window)) {
        if (!window->main_actor_can_act() || !recipient(window, actor, Equip, head)) return Blocked;
        auto keep_actor = shared_from_obj(actor);
        auto* hat = actor->get_readied(head);
        if (hat && hat->get_shapenum() == helmet) continue;
        auto old = shared_from_obj(hat);
        Game_object_shared spare;
        unsigned source = 0;
        // Prefer each member's own bag, even if the Avatar has extras.
        for (const auto& [handle, donor] : u7_fp_party(window)) {
            if (spare && donor != actor) continue;
            Game_object_vector items;
            donor->get_objects(items, helmet, c_any_qual, c_any_framenum);
            for (auto* item : items) {
                if (item == donor->get_readied(head) || item->inside_locked() || !item->is_dragable()) continue;
                spare = shared_from_obj(item);
                source = handle;
                break;
            }
        }
        if (!spare) { result = Partial; continue; }
        if (source != id && transfer(window, avatar, Give, spare.get(), nullptr, id) != Done) {
            result = Partial;
            continue;
        }
        if ((!old || transfer(window, avatar, Unequip, old.get(), nullptr, -1) == Done)
            && window->main_actor_can_act() && spare->get_outermost() == actor
            && transfer(window, avatar, Equip, spare.get(), nullptr, head) == Done) continue;
        // A blocked swap must leave the former headgear and the spare
        // available. Do not reclaim anything a script has moved elsewhere.
        if (source != id && spare->get_outermost() == actor && actor->get_readied(head) != spare.get())
            transfer(window, avatar, Give, spare.get(), nullptr, source);
        if (old && !actor->get_readied(head) && old->get_outermost() == actor)
            transfer(window, avatar, Equip, old.get(), nullptr, head);
        result = Partial;
    }
    return result;
}
} // namespace

// A scroll can be opened in the search panel without transferring it.
// Recheck membership and reach after the panel releases its reference.
bool u7_fp_can_read_scroll(Actor* avatar, Game_object* item, Game_object* source) {
    auto* bag = source ? source->as_container() : nullptr;
    return bag && !bag->as_actor() && !bag->get_info().is_container_locked()
        && !bag->inside_locked() && item->get_shapenum() == 797
        && inside(item, bag) && reachable(avatar, bag);
}

// Mirror infinity.js. Remote placement is a quest action only at the
// real, intact Dark Core. Leave ordinary drops under the owner's control.
static bool core_offering(Actor* avatar, Game_object* item, const Tile_coord& dest) {
    const Tile_coord center(2216,1514,2);
    if (avatar->get_map_num() || avatar->get_tile().distance_2d(center) > 15) return false;
    const int frame = item->get_framenum();
    if (item->get_shapenum() == 726) {
        if (frame > 1 || dest.ty != 1514 || dest.tz || (dest.tx != 2212 && dest.tx != 2219)) return false;
    } else if (item->get_shapenum() == 955) {
        const Tile_coord sockets[] = {{2215,1514,4},{2216,1513,4},{2216,1514,4}};
        if (frame < 8 || frame > 10 || dest != sockets[frame-8]) return false;
    } else return false;
    Game_object_vector nearby;
    Game_object::find_nearby(nearby,center,990,1,0);
    for (auto* core : nearby) if (core->get_tile() == center && !core->get_framenum()) return true;
    return false;
}

int u7_fp_place_transfer(Game_object* item, const Tile_coord& destination, bool world, bool commit,
                         Game_object_shared& pedestal, int amount) {
    auto* window = Game_window::get_instance();
    auto* avatar = window ? window->get_main_actor() : nullptr;
    if (!avatar || !avatar->get_chunk() || !window->main_actor_can_act() || window->is_dragging())
        return Blocked;
    if (!item || item->as_actor() || item->as_egg()) return Invalid;
    // Zero moves the entire object. Place one splits a carried stack.
    // The House of Games can request an exact amount of gold, up to
    // Exult's 100-coin stack limit, including the entire selected pile.
    const int quantity = item->get_quantity();
    if (amount < 0 || amount > quantity || amount > 100
        || (amount && (world || quantity < 2 || item->as_container()))
        || (amount > 1 && item->get_shapenum() != 644)) return Invalid;
    auto* owner = item->get_owner();
    if (world ? (owner || !item->get_chunk() || item->get_map() != avatar->get_map()
                 || item->is_invalid()) : !owner) return Invalid;
    if (!item->is_dragable() || (owner && owner->find_readied(item) == ucont)) return CannotRemove;
    if (item->inside_locked()) return Blocked;
    auto* source = item->get_outermost();
    // A remote prism can only be placed on its matching pedestal, never
    // dropped as ordinary loot at the feet of another player.
    const bool shared_prism = !world && source != avatar && item->get_shapenum() == 981
        && u7_fp_is_shared_quest_item(item);
    const bool offering = !world && source != avatar && !amount && core_offering(avatar,item,destination)
        && u7_fp_is_shared_quest_item(item);
    if (world) {
        if (!reachable(avatar, item)) return Blocked;
    } else if (source != avatar && !shared_prism && !offering) {
        auto* member = source->as_actor();
        if (!member || !member->is_in_party() || member->is_dead() || !member->get_chunk()
            || member->get_map() != avatar->get_map()) return Invalid;
        if (!member->is_findable() || member->get_flag(Obj_flags::bg_dont_render)
            || member->get_lift() >= window->get_render_skip_lift() || avatar->distance(member) > 10
            || !Fast_pathfinder_client::is_grabable(avatar, member)) return Blocked;
    }
    if (!placement_spot(window, avatar, item, destination, source == avatar || shared_prism || offering ? nullptr : source))
        return Blocked;

    // Split only at commit, after revalidating both the carrier and destination.
    // Like Dragging_info::drop, the original stack stays in its slot. Reagents
    // retain their variant, while the engine resets quantity-dependent frames.
    if (amount && amount < quantity) {
        if (!recipient(window, source->as_actor(), Drop, -1)) return Invalid;
        if (!commit) return Done;
        auto piece = window->get_map()->create_ireg_object(item->get_shapenum(), item->get_framenum());
        if (piece->modify_quantity(amount - 1) != 0) return Invalid;
        for (auto flag : {Obj_flags::okay_to_take, Obj_flags::is_temporary})
            if (item->get_flag(flag)) piece->set_flag(flag);
        piece->move(destination);
        if (!piece->get_chunk()) return Blocked;
        item->modify_quantity(-amount);
        piece->get_chunk()->activate_eggs(piece.get(), destination.tx, destination.ty,
            destination.tz, destination.tx, destination.ty);
        if (auto* barge = window->get_moving_barge()) barge->set_to_gather();
        window->set_all_dirty();
        return Done;
    }

    // Portable prisms are operated on their pedestals. A physical drop
    // alone would leave the barrier script unaware of the new position.
    // Select the actual supporting object at this lift, never the nearest
    // matching pedestal elsewhere in the room.
    Game_object* support = nullptr;
    if (item->get_shapenum() == 981) {
        Game_object_vector candidates;
        Game_object::find_nearby(candidates, destination, 577, 0, 0);
        for (auto* obj : candidates) {
            if (obj->get_lift() + 2 != destination.tz) continue;
            if (support || obj->is_invalid() || !obj->is_findable()) return Blocked;
            support = obj;
        }
    }
    if (shared_prism && !support) return Invalid;
    if (commit && support != pedestal.get()) return Invalid;
    if (support) {
        if (support->get_framenum() != item->get_framenum()) return WrongPrism;
        if (!commit) {
            pedestal = shared_from_obj(support);
            return Done;
        }
        if (!world && !shared_prism && !recipient(window, source->as_actor(), Drop, -1)) return Invalid;
        // Event 1 owns removal, placement and the barrier recount. Keep
        // both references alive across script waits and never fall back
        // to a plain move if the script declines the action.
        auto* map = window->get_map();
        u7_fp_activate_on(item, pedestal.get());
        return !item->get_owner() && item->get_chunk() && item->get_map() == map
            && item->get_tile() == destination ? Done : Blocked;
    }
    return commit ? transfer(window, avatar, Drop, item, nullptr, -1, &destination, offering) : Done;
}

int u7_fp_transfer(int verb, Game_object* item, Game_object* loot, int slot) {
    auto* window = Game_window::get_instance();
    auto* avatar = window ? window->get_main_actor() : nullptr;
    if (!avatar || !avatar->get_chunk() || window->is_dragging()) return Blocked;
    if (!item) return Invalid;
    if (verb == FitParty) return fit_party(window, avatar, item);
    if ((verb < Take || verb > Drop) && verb != Give) return Invalid;
    const auto keep_item = shared_from_obj(item), keep_loot = shared_from_obj(loot);
    auto* bag = loot ? loot->as_container() : nullptr;
    if (verb == TakeAll || verb == Store || (loot && (verb == Take || verb == Give || verb == Drop))) {
        if (!bag || bag->as_actor()) return Invalid;
        if (bag->get_info().is_container_locked() || !reachable(avatar, bag)) return Blocked;
    }
    if (verb != TakeAll) return transfer(window, avatar, verb, item, bag, slot);
    if (item != loot) return Invalid;

    // Release Exult's list iterator before modifying anything. Move each
    // direct child once so a nested bag travels with its contents intact.
    Game_object_shared_vector items;
    {
        Object_iterator next(bag->get_objects());
        while (auto* child = next.get_next()) {
            if (!u7_fp_golem_identity(child)) items.push_back(shared_from_obj(child));
        }
    }
    int moved = 0, failed = Empty;
    for (const auto& child : items) {
        const int result = transfer(window, avatar, Take, child.get(), bag, -1);
        if (result == Done) ++moved;
        else if (failed == Empty || result == TooHeavy) failed = result;
    }
    if (!moved) return failed;
    return failed == Empty ? Done : Partial;
}
