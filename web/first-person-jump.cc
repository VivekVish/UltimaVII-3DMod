// SPDX-License-Identifier: GPL-2.0-or-later
// Exult's actor always occupies a supported tile. Advance one normal step
// per tile boundary beneath a continuous arc, even on a slow render frame.
// This keeps triggers, followers, map transitions and saves on valid ground.
#include <emscripten.h>
#include "actors.h"
#include "chunks.h"
#include "gamemap.h"
#include "gamewin.h"
#include "party.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <string>

namespace {
constexpr float pi = 3.14159265f;
constexpr int max_steps = 3;
constexpr int max_rise = 2;  // One world unit. Ordinary walking climbs one lift.
constexpr float max_arc = 2.65f;

struct Jump {
    bool active = false, started = false;
    int map = 0, dx = 0, dy = 0, steps = 0, crossed = 0, height = 0;
    std::array<Tile_coord, max_steps + 1> path{};
    std::array<int, max_steps + 1> ridge{};
    unsigned start = 0, duration = 0;
    float arc = 0, t = 0;

    float distance() const { return steps * (.5f - .5f * std::cos(pi * t)); }
    float lift() const {
        return path[0].tz + (path[steps].tz - path[0].tz) * t + 4 * arc * t * (1 - t);
    }
};
Jump jump;

// When the leader clears a spike strip, nearby followers can leap
// along parallel lanes. They still take every normal movement step.
// Track one crossing per traveller, only above the two interior tiles.
struct SpikeCrossing {
    struct Follower {
        int npc = -1;
        bool airborne = false;
        unsigned takeoff = 0;
    };
    std::array<Follower, EXULT_PARTY_MAX> party{};
    Tile_coord from{};
    int map = -1, dx = 0, dy = 0;
    unsigned start = 0;

    void begin(Game_window* window) {
        from = jump.path[0];
        start = u7_browser_ticks();
        map = jump.map;
        dx = jump.dx;
        dy = jump.dy;
        Actor* actors[EXULT_PARTY_MAX];
        const int count = window->get_party(actors, 0);
        for (int i = 0; i < count; ++i) {
            auto* member = actors[i];
            const auto p = member->get_tile();
            if (member->get_map_num() == map && p.tz == from.tz && p.distance(from) <= 4
                && (p.tx - from.tx) * dx + (p.ty - from.ty) * dy <= 0 && member->can_act())
                party[i].npc = member->get_npc_num();
        }
    }

    bool above(Actor* member, bool entering) {
        if (map < 0 || !member->is_in_party() || member->get_map_num() != map) return false;
        const auto now = u7_browser_ticks();
        if (now - start > 3000u) return false;
        const auto p = member->get_tile();
        const int x = p.tx - from.tx, y = p.ty - from.ty;
        const int forward = x * dx + y * dy;
        if (p.tz != from.tz || forward < 1 || forward > 2 || std::abs(x * dy - y * dx) > 2) return false;
        for (auto& f : party) {
            if (f.npc < 0 || f.npc != member->get_npc_num()) continue;
            if (!f.airborne && entering && member->can_act()) {
                f.airborne = true;
                f.takeoff = now;
            }
            return f.airborne && now - f.takeoff < 900u;
        }
        return false;
    }
};
SpikeCrossing spikes;

bool can_jump(Game_window* window, Main_actor* avatar) {
    if (!avatar || !avatar->get_chunk() || !window->main_actor_can_act()
        || !window->main_actor_can_act_charmed() || window->main_actor_dont_move()
        || window->get_moving_barge() || window->is_dragging() || avatar->in_usecode_control())
        return false;
    // Larger polymorphed shapes require a different swept footprint.
    const auto& info = avatar->get_info();
    return info.get_3d_xtiles(avatar->get_framenum()) == 1
        && info.get_3d_ytiles(avatar->get_framenum()) == 1;
}

int ceiling(Game_window* window, const Tile_coord& tile, int height) {
    auto* chunk = window->get_map()->get_chunk(tile.tx / c_tiles_per_chunk, tile.ty / c_tiles_per_chunk);
    const int top = chunk->get_lowest_blocked(tile.tz + height,
        tile.tx % c_tiles_per_chunk, tile.ty % c_tiles_per_chunk);
    // The elevated Cube walkways have an open vault in 3D. Their z=5
    // mountain tiles are the outside map cover. Only ignore that cover
    // for the visible arc, leaving all per-step collisions intact.
    if (top == 5 && tile.tz == 1 && tile.tx >= 1836 && tile.tx <= 1874
        && tile.ty >= 2796 && tile.ty <= 2847 && window->get_main_actor()->get_map_num() == 0) {
        auto* cover = Game_object::find_blocking(Tile_coord(tile.tx, tile.ty, top));
        if (cover && cover->get_lift() == top) {
            switch (cover->get_shapenum()) {
            case 180: case 182: case 183: case 969: case 983: return 255;
            }
        }
    }
    return top == -1 ? 255 : top;
}

// Check support from the takeoff lift, so a series of steps cannot manufacture
// extra jump height. Never enable force, flying, or passage through water.
bool support(Game_window* window, const Jump& plan, Tile_coord& tile, int& roof) {
    tile.fixme();
    if (Game_object::find_door(tile)
        || Map_chunk::is_blocked(tile, plan.height, MOVE_WALK, max_rise, max_rise)) return false;
    if (tile.tz == 0) {
        auto* chunk = window->get_map()->get_chunk(tile.tx / c_tiles_per_chunk, tile.ty / c_tiles_per_chunk);
        if (chunk->get_flat(tile.tx % c_tiles_per_chunk, tile.ty % c_tiles_per_chunk).is_invalid())
            return false;
    } else {
        auto* below = Game_object::find_blocking(Tile_coord(tile.tx, tile.ty, tile.tz - 1));
        if (below && (below->as_actor() || below->get_info().is_door())) return false;
    }
    roof = std::min(roof, ceiling(window, tile, plan.height));
    return true;
}

bool crossing(Game_window* window, const Jump& plan, int i, Tile_coord& next, int& high, int& roof) {
    const auto& from = plan.path[i - 1];
    const int origin = plan.path[0].tz;
    next = Tile_coord(from.tx + plan.dx, from.ty + plan.dy, origin);
    if (!support(window, plan, next, roof)) return false;
    high = std::max(from.tz, next.tz);
    if (plan.dx && plan.dy) {
        // A diagonal must also fit through the corner between two tiles.
        Tile_coord a(next.tx, from.ty, origin), b(from.tx, next.ty, origin);
        if (!support(window, plan, a, roof) || !support(window, plan, b, roof)) return false;
        high = std::max<int>(high, std::max(a.tz, b.tz));
    }
    return true;
}

// The arc is added to the line joining the feet, not to the higher
// landing. At fraction t the available headroom is (1-t)*a + t*b.
// Its ratio to 4*t*(1-t) is smallest at sqrt(a)/(sqrt(a)+sqrt(b)).
// Use that exact bound both when taking off and when obstacles change.
float arc_limit(const Jump& plan, int roof) {
    const float top = roof - std::max(3.75f, float(plan.height));
    const float a = top - plan.path[0].tz, b = top - plan.path[plan.steps].tz;
    if (a < 0 || b < 0) return -1.f;
    const float span = std::sqrt(a) + std::sqrt(b);
    return std::min(max_arc, span * span * .25f);
}

bool plan_arc(Game_window* window, Jump& plan, int roof, bool running) {
    for (int i = 1; i <= plan.steps; ++i) {
        if (!crossing(window, plan, i, plan.path[i], plan.ridge[i], roof)) return false;
    }
    const int origin = plan.path[0].tz, end = plan.path[plan.steps].tz;
    const float room = arc_limit(plan, roof);
    // The crest must clear both surfaces at each boundary. Invert the
    // horizontal easing to find its time on the vertical parabola.
    float minimum = .55f;
    for (int i = 1; i <= plan.steps; ++i) {
        const float t = std::acos(1 - (2.f * i - 1) / plan.steps) / pi;
        minimum = std::max(minimum, (plan.ridge[i] - origin - (end - origin) * t) / (4 * t * (1 - t)));
    }
    // acosf at a half-step can be one float ulp off. Keep the assigned
    // arc bounded by the ceiling even for an exact fit.
    if (minimum > room + .000001f) return false;
    plan.arc = std::min(room, std::max(running ? 2.1f : 1.8f, minimum));
    plan.duration = static_cast<unsigned>(std::clamp(500.f * std::sqrt(plan.arc), 550.f, 750.f));
    return true;
}
} // namespace

// Browser callbacks only validate and queue. Step and its usecode callbacks
// must run inside the engine loop, never from a browser input event.
extern "C" EMSCRIPTEN_KEEPALIVE int u7_fp_jump(int dx, int dy, int run) {
    if (jump.active) return 0;
    auto* window = Game_window::get_instance();
    auto* avatar = window ? window->get_main_actor() : nullptr;
    if (!can_jump(window, avatar)) return -2;
    Jump plan;
    plan.map = avatar->get_map_num();
    plan.path[0] = avatar->get_tile();
    plan.height = std::max(1, avatar->get_info().get_3d_height());
    plan.dx = std::clamp(dx, -1, 1);
    plan.dy = std::clamp(dy, -1, 1);
    const int roof = ceiling(window, plan.path[0], plan.height);
    if (roof - plan.path[0].tz < std::max(3.75f, float(plan.height)) + .55f) return -1;
    const bool forward = plan.dx || plan.dy;
    const bool running = forward && run;
    // A diagonal step already covers sqrt(2) tiles of distance.
    plan.steps = !forward ? 0 : running && !(plan.dx && plan.dy) ? max_steps : 2;
    while (!plan_arc(window, plan, roof, running)) {
        if (plan.steps <= 1) return -2;
        --plan.steps;
    }
    plan.active = true;
    spikes = {};
    jump = plan;
    return 1;
}

void u7_fp_jump_clear() { jump = {}; spikes = {}; }
bool u7_fp_jumping() { return jump.active; }

// The projectile travels at ankle height. Test the actual arc so a
// standing jump works too, without protecting takeoff or landing.
bool u7_fp_above_missile(int lift) {
    return jump.active && jump.started && jump.lift() >= lift + 1.f;
}

// A running jump can clear two tiles of flame. Steps still run normally
// for traps and scripts. Neither takeoff nor landing has protection.
bool u7_fp_over_field() {
    return jump.active && jump.crossed > 0 && jump.crossed < jump.steps;
}

bool u7_fp_clears_spikes(Actor* actor) {
    auto* window = Game_window::get_instance();
    if (window->is_online()) return false;
    if (actor != window->get_main_actor()) return spikes.above(actor, true);
    if (!u7_fp_over_field()) return false;
    if (jump.steps == 3 && spikes.map < 0 && jump.path[0].tz == jump.path[3].tz)
        spikes.begin(window);
    return true;
}

bool u7_fp_follower_hop(Actor* actor) {
    return spikes.above(actor, false);
}

bool u7_fp_jump_tick(Game_window* window) {
    if (!jump.active) return false;
    auto* avatar = window->get_main_actor();
    auto on_path = [&] {
        return jump.active && window->get_main_actor() == avatar && can_jump(window, avatar)
            && avatar->get_map_num() == jump.map && avatar->get_tile() == jump.path[jump.crossed];
    };
    if (!on_path()) {
        u7_fp_jump_clear();
        return true;
    }
    if (!jump.started) {
        avatar->stop();
        jump.started = true;
        jump.start = u7_browser_ticks();
    }
    jump.t = std::min(1.f, float(u7_browser_ticks() - jump.start) / jump.duration);
    while (jump.crossed + .5f <= jump.distance()) {
        // A door may have closed or another actor may have intervened.
        const int i = jump.crossed + 1;
        Tile_coord next;
        int high, roof = 255;
        if (!crossing(window, jump, i, next, high, roof) || next != jump.path[i]
            || high > jump.ridge[i]
            || jump.arc > arc_limit(jump, roof)
            || avatar->is_blocked(next) || next != jump.path[i]) {
            u7_fp_jump_clear();
            return true;
        }
        const int dir = avatar->get_direction(next);
        ++jump.crossed;
        if (!avatar->step(next, avatar->get_dir_framenum(dir, Actor::standing)) || !on_path()) {
            // Step can trigger a scene or even change maps. Respect its result.
            u7_fp_jump_clear();
            return true;
        }
        window->get_party_man()->get_followers(dir);
        if (!on_path()) {
            u7_fp_jump_clear();
            return true;
        }
    }
    if (jump.t >= 1) {
        // Followers finish crossing after the Avatar has landed.
        jump = {};
        avatar->get_followers();
    }
    return true;
}

std::string u7_fp_jump_state() {
    if (!jump.active) return ",\"jump\":0";
    const float d = jump.distance();
    return ",\"jump\":1,\"jumpX\":" + std::to_string(jump.path[0].tx + jump.dx * d)
        + ",\"jumpY\":" + std::to_string(jump.path[0].ty + jump.dy * d)
        + ",\"jumpZ\":" + std::to_string(jump.lift() * .5f);
}
