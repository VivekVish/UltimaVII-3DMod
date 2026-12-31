// SPDX-License-Identifier: GPL-2.0-or-later
// Snapshot of one nearby party member's inventory while the game is paused.
#include <emscripten.h>
#include "actors.h"
#include "cheat.h"
#include "gamewin.h"
#include "ibuf8.h"
#include "npcdollinf.h"
#include "objiter.h"
#include "palette.h"
#include "ready.h"
#include "theft_status.h"
#include "weaponinf.h"

#include <algorithm>
#include <sstream>
#include <string>
#include <utility>
#include <vector>

extern unsigned u7_fp_object_handle(Game_object*);
extern std::string u7_fp_body_appearance(const Game_object*);
extern std::string u7_fp_stone_destination(Game_object*);
extern int u7_fp_gear_slot(Game_object*);
extern std::vector<int> u7_fp_swap_slots(Actor*, Game_object*);
extern Game_object* u7_fp_loot();
extern std::vector<std::pair<unsigned, Actor*>> u7_fp_party(Game_window*);

// The resurrection script identifies the two stone bodies by these
// embedded scrolls. They must stay with their owners through both rites.
bool u7_fp_golem_identity(Game_object* item) {
    if (item->get_shapenum() != 797 || item->get_framenum() != 4) return false;
    auto* body = item->get_owner();
    if (!body || body->get_shapenum() != 414) return false;
    const int frame = body->get_framenum() & 31;
    return (frame == 4 && item->get_quality() == 243)
        || (frame == 5 && item->get_quality() == 244);
}

// Apply the king's invitation to his study key only. Other items in the
// same nightstand retain their ordinary ownership, even during Take All.
bool u7_fp_okay_to_take(Game_object* item) {
    if (item->get_flag(Obj_flags::okay_to_take)) return true;
    if (item->get_shapenum() != 641 || item->get_framenum() != 29 || item->get_quality() != 236)
        return false;
    auto* owner = item->get_owner();
    if (!owner || owner->get_shapenum() != 406 || owner->get_framenum() != 0
        || !owner->get_chunk() || owner->get_map_num() != 0
        || owner->get_tile() != Tile_coord(897, 1170, 0)) return false;
    return EM_ASM_INT({ return Module.fpRoyalGift ? 1 : 0; });
}

namespace {
std::string inventory;

void name_field(std::ostringstream& out, const std::string& name) {
    out << "\"name\":\"";
    for (unsigned char c : name) {
        if (c == '\\' || c == '"') out << '\\';
        if (c >= 32) out << c;
    }
    out << '"';
}

// Reuse the sprite decoder, including reflected frames. Index 255 is
// transparent. This draws into a private image, never into the game's screen.
void icon(std::ostringstream& out, Game_object* item) {
    auto* frame = item->get_shape();
    if (!frame || !frame->is_rle()) return;
    const int w = frame->get_width(), h = frame->get_height();
    if (w < 1 || h < 1 || w > 128 || h > 128) return;
    Image_buffer8 image(w, h);
    image.fill8(255);
    frame->paint_rle(&image, frame->get_xleft(), frame->get_yabove());
    out << ",\"width\":" << w << ",\"height\":" << h << ",\"pixels\":\"";
    constexpr char hex[] = "0123456789abcdef";
    for (int i = 0; i < w * h; ++i) {
        const auto color = image.get_bits()[i];
        out << hex[color >> 4] << hex[color & 15];
    }
    out << '"';
}

// Stacks may change their display frame after consumption. Keep potion
// colours, reagent frames and script qualities distinct across saves.
void shortcut_fields(std::ostringstream& out, Game_object* item) {
    const auto& info = item->get_info();
    const auto* weapon = info.get_weapon_info();
    if (info.has_quantity() && info.has_quantity_frames()) out << ",\"stackFrames\":true";
    if (info.has_quality() && !(weapon && weapon->uses_charges()))
        out << ",\"variant\":" << item->get_quality();
    const int slot = u7_fp_gear_slot(item);
    if (slot >= 0) out << ",\"gearSlot\":" << slot;
}

void contents(std::ostringstream& out, Container_game_object* owner, Actor* wearer, bool loot = false) {
    Object_iterator next(owner->get_objects());
    bool comma = false;
    out << '[';
    while (auto* item = next.get_next()) {
        if (u7_fp_golem_identity(item)) continue;
        if (comma) out << ',';
        comma = true;
        out << '{';
        const auto id = u7_fp_object_handle(item);
        const int shape = item->get_shapenum();
        const int ready = item->get_info().get_ready_type();
        const int slot = owner->find_readied(item);
        out << "\"id\":" << id << ",\"shape\":" << shape << ",\"frame\":" << item->get_framenum()
            << ",\"quantity\":" << item->get_quantity() << ",\"slot\":" << (slot == ucont ? -1 : slot);
        shortcut_fields(out, item);
        if (shape == 330) out << u7_fp_stone_destination(item);
        if (shape == 797 || shape == 642 || shape == 295) out << ",\"quality\":" << item->get_quality();
        if (auto* bag = item->as_container()) {
            if (item->get_info().is_container_locked()) {
                out << ",\"locked\":true";
            } else {
                out << ",\"contents\":";
                contents(out, bag, wearer, loot);
            }
        }
        if (!wearer) { out << '}'; continue; } // Compact shortcut refresh
        // Use exactly the same destinations as Equip, even for items in
        // a nested bag or a chest. The recipient is the selected member.
        const auto slots = u7_fp_swap_slots(wearer, item);
        if (!slots.empty()) {
            const bool active = owner == wearer && (slot == slots.front()
                || (ready == lfinger && (slot == lfinger || slot == rfinger)));
            if (ready == lrgloves) out << ",\"wearSlot\":" << int(gloves);
            if (!active || slots.size() > 1) {
                out << (active ? ",\"occupiedSlots\":[" : ",\"swapSlots\":[") << slots.front();
                for (size_t i = 1; i < slots.size(); ++i) out << ',' << slots[i];
                out << ']';
            }
        }
        out << ',';
        name_field(out, item->get_name());
        out << ",\"equippable\":" << (!u7_fp_pack_only(shape, item->get_framenum())
            && ready >= 0 && ready != ucont && ready <= scabbard ? "true" : "false")
            << ",\"theft\":" << (loot && Theft_status::can_be_theft(
                u7_fp_okay_to_take(item), cheat.in_hack_mover(),
                Game_window::get_instance()->is_in_dungeon()) ? "true" : "false");
        if (shape == 641) out << ",\"keyId\":" << id;
        const auto& info = item->get_info();
        // World dimensions for the placement preview. width/height below
        // describe only the inventory sprite, in pixels.
        out << ",\"w\":" << info.get_3d_xtiles(item->get_framenum())
            << ",\"d\":" << info.get_3d_ytiles(item->get_framenum())
            << ",\"h\":" << info.get_3d_height()
            << ",\"container\":" << (item->as_container() != nullptr)
            << ",\"solid\":" << info.is_solid()
            << ",\"body\":" << info.is_body_shape()
            << ",\"light\":" << info.is_light_source()
            << ",\"movable\":" << (item->is_dragable() && !item->as_actor()
                && !item->as_egg() && owner->find_readied(item) != ucont ? "true" : "false");
        if (info.is_body_shape()) out << u7_fp_body_appearance(item);
        if (const auto* weapon = info.get_weapon_info(); weapon && weapon->get_damage() > 0) {
            out << ",\"damage\":" << weapon->get_damage()
                << ",\"damageType\":" << weapon->get_damage_type();
            // Thrown weapons still have a fixed hand-to-hand reach.
            // Their throw distance depends on who equips them.
            if (weapon->get_uses() != Weapon_info::ranged && weapon->get_range() > 0)
                out << ",\"reach\":" << weapon->get_range();
        }
        if (info.get_armor() > 0) out << ",\"armour\":" << info.get_armor();
        // Exult stores object weights in tenths of a stone. Container
        // weights already include contents, except for magical storage.
        out << ",\"weight\":" << item->get_weight();
        icon(out, item);
        out << '}';
    }
    out << ']';
}
} // namespace

// A live HUD refresh should not rasterize every sprite in the pack.
extern "C" EMSCRIPTEN_KEEPALIVE const char* u7_fp_supplies() {
    auto* window = Game_window::get_instance();
    auto* avatar = window ? window->get_main_actor() : nullptr;
    if (!avatar) return "[]";
    std::ostringstream out;
    contents(out, avatar, nullptr);
    inventory = out.str();
    return inventory.c_str();
}

// Aiming across several betting squares must not rasterize six packs.
// Expose only candidate stacks. The placement check still verifies
// a clear path to the person carrying the coins and to the board.
extern "C" EMSCRIPTEN_KEEPALIVE const char* u7_fp_stakes() {
    auto* window = Game_window::get_instance();
    if (!window || !window->get_main_actor()) return "[]";
    std::ostringstream out;
    bool comma = false;
    out << '[';
    for (auto [handle, actor] : u7_fp_party(window)) {
        Game_object_vector coins;
        actor->get_objects(coins, 644, c_any_qual, c_any_framenum);
        for (auto* coin : coins) {
            if (coin->inside_locked()) continue;
            if (comma) out << ',';
            out << "{\"id\":" << u7_fp_object_handle(coin) << ",\"quantity\":" << coin->get_quantity()
                << ",\"shape\":644,\"carrier\":" << handle << '}';
            comma = true;
        }
    }
    out << ']';
    inventory = out.str();
    return inventory.c_str();
}

extern "C" EMSCRIPTEN_KEEPALIVE const char* u7_fp_pack(unsigned id) {
    auto* window = Game_window::get_instance();
    Actor* member = nullptr;
    std::ostringstream out;
    out << "{\"id\":" << id << ",\"party\":[";
    for (auto [handle, actor] : u7_fp_party(window)) {
        if (handle == id) member = actor;
        if (handle) out << ','; // The Avatar is always first, with handle 0.
        out << "{\"id\":" << handle << ',';
        name_field(out, actor->get_npc_name());
        out << ",\"weight\":" << actor->get_weight()
            << ",\"capacity\":" << actor->get_max_weight() << '}';
    }
    if (!member) return "null";
    out << "],";
    name_field(out, member->get_npc_name());
    // Match the shape and portrait used in the world. A party handle
    // changes after loading and is not an NPC number.
    const auto* appearance = member->get_info().get_npc_paperdoll();
    out << ",\"npc\":" << member->get_npc_num()
        << ",\"shape\":" << member->get_shapenum()
        << ",\"female\":" << (appearance ? appearance->is_npc_female() : member->get_type_flag(Actor::tf_sex))
        << ",\"level\":" << member->get_level()
        << ",\"armour\":" << member->get_armor_points()
        << ",\"health\":" << member->get_property(Actor::health)
        << ",\"maxHealth\":" << member->get_property(Actor::strength)
        << ",\"mana\":" << member->get_property(Actor::mana)
        << ",\"maxMana\":" << member->get_property(Actor::magic)
        << ",\"strength\":" << member->get_effective_prop(Actor::strength)
        << ",\"dexterity\":" << member->get_effective_prop(Actor::dexterity)
        << ",\"intelligence\":" << member->get_effective_prop(Actor::intelligence)
        << ",\"combat\":" << member->get_effective_prop(Actor::combat)
        << ",\"experience\":" << member->get_property(Actor::exp)
        << ",\"training\":" << member->get_property(Actor::training)
        << ",\"weight\":" << member->get_weight()
        << ",\"capacity\":" << member->get_max_weight()
        << ",\"palette\":[";
    const auto* pal = window->get_pal();
    const int max = std::max(1, pal->get_max_val());
    for (int i = 0; i < 255; ++i) {
        if (i) out << ',';
        out << pal->get_red(i) * 255 / max << ','
            << pal->get_green(i) * 255 / max << ','
            << pal->get_blue(i) * 255 / max;
    }
    out << "],\"items\":";
    contents(out, member, member);
    if (auto* loot = id ? nullptr : u7_fp_loot()) {
        out << ",\"loot\":{\"id\":" << u7_fp_object_handle(loot) << ',';
        name_field(out, loot->get_name());
        out << ",\"body\":" << (loot->get_info().is_body_shape() ? "true" : "false")
            << ",\"shape\":" << loot->get_shapenum() << ",\"frame\":" << loot->get_framenum()
            << ",\"x\":" << loot->get_tile().tx << ",\"y\":" << loot->get_tile().ty
            << ",\"weight\":" << loot->get_weight() << ",\"items\":";
        contents(out, loot->as_container(), member, true);
        out << '}';
    }
    out << '}';
    inventory = out.str();
    return inventory.c_str();
}

extern "C" EMSCRIPTEN_KEEPALIVE const char* u7_fp_inventory() {
    return u7_fp_pack(0);
}
