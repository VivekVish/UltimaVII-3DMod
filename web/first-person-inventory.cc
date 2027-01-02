// SPDX-License-Identifier: GPL-2.0-or-later
// Snapshot of one nearby party member's inventory while the game is paused.
#include <emscripten.h>
#include "actors.h"
#include "cheat.h"
#include "databuf.h"
#include "first-person-profiles.h"
#include "first-person-talk.h"
#include "party.h"
#include "gamemap.h"
#include "gamewin.h"
#include "ibuf8.h"
#include "npcdollinf.h"
#include "objiter.h"
#include "online.h"
#include "palette.h"
#include "ready.h"
#include "theft_status.h"
#include "weaponinf.h"

#include <algorithm>
#include <sstream>
#include <string>
#include <map>
#include <utility>
#include <vector>

extern unsigned u7_fp_object_handle(Game_object*);
extern std::string u7_fp_body_appearance(const Game_object*);
extern std::string u7_fp_stone_destination(Game_object*);
extern int u7_fp_gear_slot(Game_object*);
extern std::vector<int> u7_fp_swap_slots(Actor*, Game_object*);
extern Game_object* u7_fp_loot();
extern Container_game_object* u7_fp_guest_loot(int slot);
extern const std::string& u7_fp_guest_identity(int slot);
extern bool u7_fp_guest_online(const std::string& identity);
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
// These containers are deliberately outside the map and actor inventories.
// They hold the original objects, including nested contents and scripts.
unsigned next_pack = 0;
struct Guest_profile {
    // A fresh visit invalidates every pending withdrawal from the old pack.
    unsigned handle = ++next_pack;
    std::string name = "Traveller";
    Guest_stats stats{};
    std::set<int> followers;
    std::shared_ptr<Container_game_object> pack = std::make_shared<Container_game_object>(801,0,0,0,0);
    std::vector<std::pair<Game_object_weak,int>> equipped;
    int spot(Game_object* item) const {
        for (const auto& [object,slot] : equipped) if (object.lock().get() == item) return slot;
        return -1;
    }
};
std::map<std::string,Guest_profile> offline;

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

void contents(std::ostringstream& out, Container_game_object* owner, Actor* wearer, bool loot = false,
              bool local_art = true);

void item_details(std::ostringstream& out, Container_game_object* owner, Game_object* item, Actor* wearer,
                  bool loot, bool local_art, bool shared = false) {
    const auto id = u7_fp_object_handle(item);
    const int shape = item->get_shapenum();
    const int ready = item->get_info().get_ready_type();
    const int slot = shared ? -1 : owner->find_readied(item);
    out << "{\"id\":" << id << ",\"shape\":" << shape << ",\"frame\":" << item->get_framenum()
        << ",\"quantity\":" << item->get_quantity() << ",\"slot\":" << (slot == ucont ? -1 : slot);
    shortcut_fields(out, item);
    if (shape == 330) out << u7_fp_stone_destination(item);
    if (shape == 797 || shape == 642 || shape == 295) out << ",\"quality\":" << item->get_quality();
    if (auto* bag = item->as_container(); bag && !shared) {
        if (item->get_info().is_container_locked()) {
            out << ",\"locked\":true";
        } else {
            out << ",\"contents\":";
            contents(out, bag, wearer, loot, local_art);
        }
    }
    if (!wearer) { out << '}'; return; } // Compact shortcut refresh
    if (shared) out << ",\"shared\":true";
    if (!shared) {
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
    if (local_art) icon(out, item);
    out << '}';
}

void contents(std::ostringstream& out, Container_game_object* owner, Actor* wearer, bool loot, bool local_art) {
    Object_iterator next(owner->get_objects());
    bool comma = false;
    out << '[';
    while (auto* item = next.get_next()) {
        if (u7_fp_golem_identity(item)) continue;
        if (comma) out << ',';
        comma = true;
        item_details(out, owner, item, wearer, loot, local_art);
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

static const char* pack(unsigned id, int guest_slot) {
    auto* window = Game_window::get_instance();
    Actor* member = nullptr;
    std::ostringstream out;
    out << "{\"id\":" << id << ",\"party\":[";
    for (auto [handle, actor] : u7_fp_party(window)) {
        if (guest_slot && actor != u7_fp_guest_actor(guest_slot)) continue;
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
    // Other players render the equipment on their own installation.
    // No decoded sprites or game palette travel over the network.
    for (int i = 0; !guest_slot && i < 255; ++i) {
        if (i) out << ',';
        out << pal->get_red(i) * 255 / max << ','
            << pal->get_green(i) * 255 / max << ','
            << pal->get_blue(i) * 255 / max;
    }
    out << "],\"items\":";
    contents(out, member, member, false, !guest_slot);
    if (!offline.empty()) {
        out << ",\"offline\":[";
        bool first = true;
        for (auto& [identity,profile] : offline) {
            if (u7_fp_guest_online(identity)) continue; // Waiting to spawn or respawn.
            if (!first) out << ',';
            first = false;
            out << "{\"id\":" << profile.handle << ',';
            name_field(out, profile.name);
            out << ",\"items\":";
            contents(out, profile.pack.get(), member, false, !guest_slot);
            out << '}';
        }
        out << ']';
    }
    if (u7_fp_cooperative() || !offline.empty()) {
        out << ",\"shared\":[";
        bool first = true;
        for (const auto& item : u7_fp_shared_quest_items()) {
            if (item->get_outermost() == member) continue;
            if (!first) out << ',';
            first = false;
            item_details(out, item->get_owner(), item.get(), member, false, !guest_slot, true);
        }
        out << ']';
    }
    if (auto* loot = id ? nullptr : guest_slot ? u7_fp_guest_loot(guest_slot) : u7_fp_loot()) {
        out << ",\"loot\":{\"id\":" << u7_fp_object_handle(loot) << ',';
        name_field(out, loot->get_name());
        out << ",\"body\":" << (loot->get_info().is_body_shape() ? "true" : "false")
            << ",\"shape\":" << loot->get_shapenum() << ",\"frame\":" << loot->get_framenum()
            << ",\"x\":" << loot->get_tile().tx << ",\"y\":" << loot->get_tile().ty
            << ",\"weight\":" << loot->get_weight() << ",\"items\":";
        contents(out, loot->as_container(), member, true, !guest_slot);
        out << '}';
    }
    out << '}';
    inventory = out.str();
    return inventory.c_str();
}

extern "C" EMSCRIPTEN_KEEPALIVE const char* u7_fp_pack(unsigned id) {
    return pack(id, 0);
}

extern "C" EMSCRIPTEN_KEEPALIVE const char* u7_fp_guest_pack(int slot) {
    auto* guest = slot >= 1 && slot <= 3 ? u7_fp_guest_actor(slot) : nullptr;
    if (!guest || !guest->get_chunk() || guest->is_dead()) return "null";
    U7_guest_scope scope(guest);
    return u7_fp_guest_owner() == slot ? pack(0, slot) : "null";
}

extern "C" EMSCRIPTEN_KEEPALIVE const char* u7_fp_inventory() {
    return u7_fp_pack(0);
}

// Guest characters do not have permanent NPC numbers. Keep their inventory
// roots in the existing tagged IREG format for save compatibility, but move
// them to private containers as they are read, before gameplay resumes.
// All children, quantities, scripts and equipment slots survive the move.
namespace {
constexpr char owner_prefix[] = "u7fp-owner/";
constexpr size_t prefix_size = sizeof(owner_prefix) - 1;
constexpr int profile_version = 1;
constexpr int profile_bytes = 1 + 32 + 4 * Guest_stats{}.size();

bool known_player(const std::string& identity) {
    return identity.size() == 32 && identity.find_first_not_of("0123456789abcdefABCDEF") == std::string::npos;
}

// The launcher always supplies a persistent ID. An anonymous connection
// must never inherit the previous occupant's items by reusing its slot.
std::string guest_key(int slot) {
    const auto& id = u7_fp_guest_identity(slot);
    if (known_player(id)) return id;
    char temporary[33];
    snprintf(temporary,sizeof(temporary),"%032x",u7_fp_object_handle(u7_fp_guest_actor(slot)));
    return temporary;
}

Game_object_shared_vector roots(Container_game_object* bag) {
    Game_object_shared_vector items;
    Object_iterator next(bag->get_objects());
    while (auto* item = next.get_next()) items.push_back(item->shared_from_this());
    return items;
}

void write_pack(ODataSource* out, const std::string& id, Container_game_object* pack,
                const Guest_profile* profile = nullptr) {
    const std::string key = owner_prefix + id;
    Object_iterator next(pack->get_objects());
    while (auto* item = next.get_next()) {
        out->write1(0x02);
        out->write2(0xff); // A loose root, never equipped on the Avatar.
        item->write_ireg(out);
        const int spot = profile ? profile->spot(item) : pack->find_readied(item);
        Actor::Atts_vector attrs{{key.c_str(), spot + 1}};
        Game_map::write_attributes(out, attrs);
    }
}

// Separate length-delimited IREG records preserve empty characters too.
// Old saves have owner tags but no stats or name. Initialise them normally
// once, then keep their own stats and last known name on subsequent saves.
void write_profile(ODataSource* out, const std::string& id, const std::string& name,
                   const Guest_stats& stats, const std::set<int>& followers) {
    const size_t size = std::min<size_t>(name.size(), 96);
    out->write1(255);
    out->write1(0x75);
    out->write2(profile_bytes + size);
    out->write1(profile_version);
    out->write(id.data(),32);
    for (int value : stats) out->write4(value);
    out->write(name.data(),size);

    // Keep the original variable-length profile intact. Only NPC numbers
    // belong here. The actual companions and their gear remain in the world.
    if (followers.empty()) return;
    out->write1(255);
    out->write1(0x76);
    out->write2(32 + 2 * followers.size());
    out->write(id.data(),32);
    for (int npc : followers) out->write2(npc);
}

void store_item(Guest_profile& profile, Game_object* item, int spot) {
    auto keep = item->shared_from_this();
    auto* from = item->get_owner();
    // The actor is being retired. Do not fire equipment scripts.
    from->Container_game_object::remove(item);
    if (profile.pack->add(item,true,false)) {
        if (spot >= 0) profile.equipped.emplace_back(keep,spot);
    } else from->Container_game_object::add(item,true,false);
}
} // namespace

void u7_fp_clear_guest_items() { offline.clear(); }

bool u7_fp_guest_has_items(const Actor* actor) {
    if (actor->get_npc_num() != 0) return false;
    for (const auto& [id,profile] : offline)
        if (!profile.pack->get_objects().is_empty()) return true;
    for (int slot = 1; slot <= 3; ++slot) {
        auto* guest = u7_fp_guest_actor(slot);
        if (guest && !guest->get_objects().is_empty()) return true;
    }
    return false;
}

void u7_fp_write_guest_items(ODataSource* out) {
    for (const auto& [id,profile] : offline) write_pack(out,id,profile.pack.get(),&profile);
    for (int slot = 1; slot <= 3; ++slot)
        if (auto* guest = u7_fp_guest_actor(slot)) write_pack(out,guest_key(slot),guest);
}

void u7_fp_write_guest_profiles(ODataSource* out) {
    for (const auto& [id,profile] : offline)
        write_profile(out,id,profile.name,profile.stats,profile.followers);
    for (int slot = 1; slot <= 3; ++slot) if (auto* guest = u7_fp_guest_actor(slot)) {
        Guest_stats stats;
        u7_fp_capture_guest_stats(guest,stats);
        write_profile(out,guest_key(slot),guest->get_npc_name(),stats,
                      known_player(u7_fp_guest_identity(slot)) ? u7_fp_guest_followers(slot) : std::set<int>{});
    }
}

void u7_fp_read_guest_profile(Game_object* obj, const unsigned char* data, int len) {
    if (!obj->as_actor() || obj->as_actor()->get_npc_num() != 0 || len < profile_bytes
        || len > profile_bytes + 96 || data[0] != profile_version) return;
    const std::string id(reinterpret_cast<const char*>(data + 1),32);
    if (!known_player(id)) return;
    auto& profile = offline[id];
    IBufferDataView input(data + 33, len - 33);
    for (int& value : profile.stats) value = static_cast<int>(input.read4());
    if (len > profile_bytes)
        profile.name.assign(reinterpret_cast<const char*>(data + profile_bytes),len - profile_bytes);
}

void u7_fp_read_guest_followers(Game_object* obj, const unsigned char* data, int len) {
    if (!obj->as_actor() || obj->as_actor()->get_npc_num() != 0
        || len < 34 || len > 32 + 2 * EXULT_PARTY_MAX || len % 2) return;
    const auto found = offline.find(std::string(reinterpret_cast<const char*>(data),32));
    if (found == offline.end()) return;
    // The party hasn't been loaded yet. Check actual membership on arrival.
    IBufferDataView input(data + 32, len - 32);
    for (int i = 32; i < len; i += 2) {
        if (const int npc = input.read2()) found->second.followers.insert(npc);
    }
}

bool u7_fp_read_held_item(Game_object* item, const unsigned char* data, int len) {
    if (len != prefix_size + 32 + 3 || data[len-3] || data[len-1] || data[len-2] > ucont + 1
        || !item->get_owner() || !item->get_owner()->as_actor()
        || item->get_owner()->as_actor()->get_npc_num() != 0) return false;
    const std::string key(reinterpret_cast<const char*>(data), len - 3);
    if (key.compare(0, prefix_size, owner_prefix) != 0) return false;
    const auto identity = key.substr(prefix_size);
    if (!known_player(identity)) return false;
    store_item(offline[identity],item,data[len-2] - 1);
    return true;
}

void u7_fp_forget_offline_follower(int npc) {
    for (auto& [id,profile] : offline) profile.followers.erase(npc);
}

void u7_fp_stow_guest(int slot, Actor* guest, std::set<int>& pending) {
    auto& profile = offline[guest_key(slot)];
    // An anonymous player can still respawn on the same connection, but
    // their slot must never confer ownership on the next player.
    if (known_player(u7_fp_guest_identity(slot))) profile.followers = std::exchange(pending,{});
    profile.name = guest->get_npc_name();
    u7_fp_capture_guest_stats(guest,profile.stats);
    for (const auto& item : roots(guest)) store_item(profile,item.get(),guest->find_readied(item.get()));
}

void u7_fp_restore_guest(int slot, Actor* guest, std::set<int>& pending) {
    auto node = offline.extract(guest_key(slot));
    if (node.empty()) return;
    auto& profile = node.mapped();
    pending.merge(profile.followers);
    for (const auto& item : roots(profile.pack.get())) {
        const int spot = profile.spot(item.get());
        profile.pack->remove(item.get());
        if (spot >= 0 && !guest->get_readied(spot) && guest->add_readied(item.get(), spot, true, true, true))
            continue;
        if (!guest->Container_game_object::add(item.get(), true, false)) item->move(guest->get_tile());
    }
    u7_fp_restore_guest_stats(guest,profile.stats);
}

int u7_fp_offline_transfer(Actor* receiver, Game_object* item, unsigned pack) {
    if (!item || !receiver || !receiver->can_act() || item->as_actor() || item->as_egg()
        || item->inside_locked() || !item->get_owner() || u7_fp_golem_identity(item)) return -1;
    for (const auto& [id,profile] : offline) {
        if (item->get_outermost() != profile.pack.get() || profile.handle != pack || u7_fp_guest_online(id)) continue;
        if (!item->is_dragable() || item->get_owner()->find_readied(item) == ucont) return -6;
        if (!cheat.in_hack_mover() && receiver->get_weight() + item->get_weight() > receiver->get_max_weight() * 10)
            return -2;
        auto* from = item->get_owner();
        auto keep = item->shared_from_this();
        from->remove(item);
        if (receiver->Container_game_object::add(item,false,false)) return 1;
        from->add(item,true,false);
        return -3;
    }
    return -1;
}

// Only designated Black Gate quest objects cross inventory boundaries.
// In particular, money, lockpicks, spellbooks, equipment and reagents are
// personal. Test variants for shapes also used by everyday objects.
namespace {
bool quest_object(Game_object* item) {
    if (!item || !item->get_owner() || item->as_actor() || item->as_egg()
        || u7_fp_golem_identity(item) || item->inside_locked()) return false;
    const int frame = item->get_framenum() & 31, quality = item->get_quality();
    switch (item->get_shapenum()) {
    case 641: // Keys
    case 785: // Orb of the Moons
    case 771: // Rudyom's wand
    case 707: // Black Sword
    case 746: case 770: // Orrery crystal and viewer
    case 747: case 752: case 759: case 839: // Soul cage, music box, Ethereal Ring and hourglass
    case 838: // Avatar costume
    case 286: case 636: // Honor flag and serpentine dagger
        return true;
    case 981: return frame <= 2; // Sphere, Cube and Tetrahedron
    case 726: return frame <= 1; // Lenses
    case 693: return frame == 1; // Wisp whistle
    case 642: return quality == 2 || quality == 3 || quality == 8 || quality == 58 || quality == 144;
    case 797: // Quest scrolls, contracts, deeds and titles
        return (quality >= 1 && quality <= 11) || (quality >= 14 && quality <= 19)
            || quality == 28 || quality == 29 || quality == 41 || quality == 44
            || quality == 45 || quality == 50 || quality == 51;
    case 798: case 799: return quality == 1; // Batlin's dispatch
    case 955: return (frame >= 1 && frame <= 3) || (frame >= 7 && frame <= 10);
    case 760: return frame >= 12 && frame <= 14; // Ether Gem and crystal
    case 203: return frame == 10; // Stone heart
    case 668: return frame == 15; // Unbound blade
    case 649: return frame == 1;
    case 815: return frame == 4;
    case 730: return frame == 2;
    case 749: return frame == 30;
    case 754: return frame == 5;
    case 810: return frame == 2; // Forge ritual
    case 999: return frame == 4; // Reyna's bouquet
    default: return false;
    }
}

template<class Visit>
void visit_quest_packs(Visit visit) {
    if (!u7_fp_cooperative() && offline.empty()) return;
    auto* window = Game_window::get_instance();
    if (!window || !window->get_npc(0)) return;
    visit(window->get_npc(0));
    for (int slot = 1; slot <= 3; ++slot)
        if (auto* guest = u7_fp_guest_actor(slot)) visit(guest);
    auto* party = window->get_party_man();
    for (int i = 0; i < party->get_count(); ++i)
        if (auto* npc = window->get_npc(party->get_member(i))) visit(npc);
    for (const auto& [id,profile] : offline) visit(profile.pack.get());
}
} // namespace

bool u7_fp_is_shared_quest_item(Game_object* item) {
    if (!quest_object(item)) return false;
    auto* source = item->get_outermost();
    bool found = false;
    visit_quest_packs([&](Container_game_object* pack){ if (source == pack) found = true; });
    return found;
}

Game_object* u7_fp_shared_find(int shape, int quality, int frame) {
    Game_object* result = nullptr;
    visit_quest_packs([&](Container_game_object* pack) {
        if (result) return;
        Game_object_vector matches;
        pack->get_objects(matches,shape,quality,frame);
        for (auto* item : matches) if (quest_object(item)) { result = item; break; }
    });
    return result;
}

Game_object_shared_vector u7_fp_shared_quest_items() {
    Game_object_shared_vector items;
    visit_quest_packs([&](Container_game_object* pack) {
        Game_object_vector contents;
        pack->get_objects(contents,c_any_shapenum,c_any_qual,c_any_framenum);
        for (auto* item : contents) if (quest_object(item)) items.push_back(item->shared_from_this());
    });
    return items;
}
