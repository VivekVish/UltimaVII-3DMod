// Host-only transport bridge. Browser callbacks enqueue work; engine mutation
// happens at a normal event-loop boundary, never during an Asyncify suspension.
#include <SDL.h>
#include <emscripten.h>
#include "gamewin.h"
#include "gameclk.h"
#include "actors.h"
#include "party.h"
#include "game.h"
#include "mouse.h"
#include "Gump_manager.h"
#include "ucmachine.h"
#include "tqueue.h"
#include "online.h"
#include "schedule.h"
#include <algorithm>
#include <array>
#include <deque>
#include <sstream>
#include <string>
#include <vector>
#include <set>
#undef SDL_PollEvent
#undef SDL_GetMouseState
#undef SDL_GetModState

namespace {
bool ready = false, active = false;
int owner = -1, click_depth = 0;
// A world pause any player can start and any player can end.
bool world_paused = false;
int paused_by = -1;
unsigned int last_frame = 0;
struct Input { int slot, type, x, y, button, key, mod; };
// Types: 0 enable, 1 add, 2 remove, 3 assign companion, 4 world pause.
struct Command { int type, first, second; std::string name; };
struct Pointer { int x = 0, y = 0, mod = 0; Uint32 buttons = 0; };
std::array<Pointer, 4> pointers;
std::deque<Input> inputs;
std::deque<Command> commands;
std::array<std::string, 4> returning_names;
std::set<int> dismissed;
std::string state = "{\"ready\":false,\"owner\":-1,\"dialogOwner\":-1,\"paused\":false,\"pausedBy\":-1,\"players\":[],\"companions\":[]}";
// Exult's fonts draw printable ASCII only; the engine keeps 32 characters.
std::string printable_name(const char* name) {
    std::string out;
    for (const char* c = name; c && *c && out.size() < 32; ++c)
        if (*c >= 0x20 && *c <= 0x7e) out += *c;
    const auto first = out.find_first_not_of(' ');
    if (first == std::string::npos) return "Avatar";
    return out.substr(first, out.find_last_not_of(' ') - first + 1);
}
std::string quoted(const std::string& input) {
    std::ostringstream out; out << '"';
    for (unsigned char c : input) {
        if (c == '"' || c == '\\') out << '\\' << c;
        else if (c >= 32) out << c;
    }
    out << '"'; return out.str();
}
void publish() {
    auto* window = Game_window::get_instance();
    if (!window || !ready) return;
    std::ostringstream out;
    const int dialog = click_depth ? owner : -1;
    const int input_owner = owner > 0 && !window->online_is_connected(owner) ? 0 : owner;
    out << "{\"ready\":true,\"owner\":" << owner << ",\"inputOwner\":" << input_owner
        << ",\"dialogOwner\":" << dialog << ",\"paused\":" << (world_paused ? "true" : "false")
        << ",\"pausedBy\":" << paused_by << ",\"players\":[";
    bool comma = false;
    for (int slot = 0; slot < 4; ++slot) {
        auto* actor = window->get_online_avatar(slot);
        if (!actor) continue;
        if (comma) out << ','; comma = true;
        const auto tile = actor->get_tile();
        out << "{\"slot\":" << slot << ",\"npc\":" << actor->get_npc_num()
            << ",\"name\":" << quoted(actor->get_npc_name())
            << ",\"connected\":" << (window->online_is_connected(slot) ? "true" : "false")
            << ",\"x\":" << tile.tx << ",\"y\":" << tile.ty << ",\"map\":" << actor->get_map_num() << '}';
    }
    out << "],\"companions\":[";
    auto* party = window->get_party_man(); comma = false;
    for (int i = 0; i < party->get_count(); ++i) {
        auto* actor = window->get_npc(party->get_member(i));
        if (!actor) continue;
        if (comma) out << ','; comma = true;
        out << "{\"npc\":" << actor->get_npc_num() << ",\"name\":" << quoted(actor->get_npc_name())
            << ",\"leader\":" << window->get_online_slot(party->leader_for(actor)) << '}';
    }
    for (int number : dismissed) {
        auto* actor = window->get_npc(number);
        if (!actor || actor->is_in_party() || actor->is_dead()) continue;
        if (comma) out << ','; comma = true;
        out << "{\"npc\":" << number << ",\"name\":" << quoted(actor->get_npc_name()) << ",\"leader\":-1}";
    }
    out << "]}"; state = out.str();
    EM_ASM({ Module.u7OnlineInputOwner = $0; }, input_owner);
}
// Only conversations, targeting and other waits for one player's click, and
// modal windows, hold everybody else's controls. Each player's inventories,
// containers and drags are their own and never stop anyone else.
void refresh_owner() {
    auto* window = Game_window::get_instance();
    if (!active || !window) return;
    const bool locked = click_depth || window->get_gump_man()->modal_gump_mode();
    if (locked && owner < 0) {
        owner = window->get_online_slot(window->get_main_actor());
        for (int slot = 0; slot < 4; ++slot) {
            if (slot == owner) continue;
            pointers[slot].buttons = 0;
            // Spectator key releases are discarded while shared UI is owned.
            // Cancel existing walks now so they cannot resume after it closes.
            if (auto* avatar = window->get_online_avatar(slot)) avatar->stop();
        }
    } else if (!locked && owner >= 0) owner = -1;
}
void select_input(int slot) {
    auto* window = Game_window::get_instance();
    window->select_online_avatar(slot);
    if (slot == 0) SDL_GetMouseState(&pointers[0].x, &pointers[0].y);
    int x, y;
    window->get_win()->screen_to_game(pointers[slot].x, pointers[slot].y,
        window->get_fastmouse(), x, y);
    if (Mouse::mouse) Mouse::mouse->move(x, y);
}
void frame(int slot) {
    auto* surface = Game_window::get_instance()->get_win()->get_display_surface();
    if (!surface || surface->w <= 0 || surface->h <= 0) return;
    static std::vector<unsigned char> rgba;
    rgba.resize(static_cast<size_t>(surface->w) * surface->h * 4);
    if (SDL_ConvertPixels(surface->w, surface->h, surface->format->format,
        surface->pixels, surface->pitch, SDL_PIXELFORMAT_RGBA32, rgba.data(), surface->w * 4) != 0) return;
    EM_ASM({ if (Module.u7OnlinePixels) Module.u7OnlinePixels($0, $1, $2, $3,
        new Uint8ClampedArray(HEAPU8.slice($4, $4 + $2 * $3 * 4))); },
        slot, click_depth ? owner : -1, surface->w, surface->h, rgba.data());
}
// Guests that can take a frame now (bit n = slot n). The host page clears a
// guest's bit while its earlier frames are still on their way, so a slow link
// is not buried under a backlog of stale pictures.
int wanted_frames() {
    return EM_ASM_INT({ const mask = Module.u7OnlineFrameMask; return typeof mask === 'number' ? mask : 14; });
}
void set_world_paused(bool paused, int by) {
    auto* window = Game_window::get_instance();
    if (paused == world_paused || !window) return;
    // Counted like every other pause, so dialogue and modal pauses nest.
    if (paused) window->get_tqueue()->pause(Game::get_ticks());
    else window->get_tqueue()->resume(Game::get_ticks());
    window->set_online_world_paused(paused);
    world_paused = paused;
    paused_by = paused ? by : -1;
    if (paused) {
        // Nobody walks on through a paused world.
        for (int slot = 0; slot < 4; ++slot) {
            pointers[slot].buttons &= ~SDL_BUTTON(3);
            if (auto* avatar = window->get_online_avatar(slot)) avatar->stop();
        }
    }
}
// SDL's browser swap yields under Asyncify. Keep intermediate guest views
// offscreen, including any nested show from painting or palette changes.
template <typename Window>
class Presentation_guard {
    Window* window;
    bool enabled;
public:
    explicit Presentation_guard(Window* target)
        : window(target), enabled(target->is_presentation_enabled()) {
        window->set_presentation_enabled(false);
    }
    ~Presentation_guard() { restore(); }
    void restore() { window->set_presentation_enabled(enabled); }
};
}
bool u7_online_active() { return active; }
int u7_online_owner() { refresh_owner(); return owner; }
void u7_online_ready() { ready = true; publish(); }
void u7_online_world_clearing() {
    auto* window = Game_window::get_instance();
    for (int slot = 1; slot < 4; ++slot)
        returning_names[slot] = active && window && window->online_is_connected(slot)
            ? window->get_online_avatar(slot)->get_npc_name() : "";
    dismissed.clear();
    // A load starts the new world running.
    set_world_paused(false, -1);
    ready = false; inputs.clear(); click_depth = 0; owner = -1;
    for (auto& pointer : pointers) pointer = Pointer{};
    for (int slot = 0; slot < 4; ++slot) u7_online_reset_pointer(slot);
}
void u7_online_click_wait(bool waiting) {
    if (!active) return;
    if (waiting) ++click_depth;
    else click_depth = std::max(0, click_depth - 1);
    refresh_owner(); publish();
}
extern "C" {
EMSCRIPTEN_KEEPALIVE int u7_web_online_enable(int enabled) {
    if (!ready && enabled) return 0;
    if (!enabled) returning_names = {};
    commands.push_back({0, !!enabled, 0, {}}); return 1;
}
EMSCRIPTEN_KEEPALIVE int u7_web_online_add(int slot, const char* name) {
    if (slot < 1 || slot > 3 || commands.size() >= 32) return 0;
    commands.push_back({1, slot, 0, printable_name(name)}); return 1;
}
EMSCRIPTEN_KEEPALIVE void u7_web_online_remove(int slot) {
    if (slot > 0 && slot < 4 && commands.size() < 32) {
        returning_names[slot].clear();
        commands.push_back({2, slot, 0, {}});
    }
}
EMSCRIPTEN_KEEPALIVE void u7_web_online_input(int slot, int type, int x, int y, int button, int key, int mod) {
    if (!active || slot < 1 || slot > 3 || type < 0 || type > 4 || inputs.size() >= 256) return;
    if (owner >= 0 && slot != owner) return;
    inputs.push_back({slot,type,x,y,button,key,mod});
}
EMSCRIPTEN_KEEPALIVE int u7_web_online_assign(int npc, int slot) {
    if (!active || owner >= 0 || slot < -1 || slot > 3 || commands.size() >= 32) return 0;
    commands.push_back({3,npc,slot,{}}); return 1;
}
// Any player (the host is slot 0) pauses or resumes the whole world.
EMSCRIPTEN_KEEPALIVE int u7_web_online_pause(int slot, int paused) {
    if (!active || slot < 0 || slot > 3) return 0;
    // Only the latest request matters: replace one that is still queued.
    for (auto& command : commands)
        if (command.type == 4) { command.first = slot; command.second = paused ? 1 : 0; return 1; }
    if (commands.size() >= 32) return 0;
    commands.push_back({4, slot, paused ? 1 : 0, {}}); return 1;
}
EMSCRIPTEN_KEEPALIVE const char* u7_web_online_state() { return state.c_str(); }
}
void u7_online_tick() {
    auto* window = Game_window::get_instance();
    if (!ready || !window || !window->get_main_actor()) return;
    if (active) for (int slot = 1; slot < 4; ++slot) {
        if (returning_names[slot].empty()) continue;
        window->enable_online(true);
        if (window->add_online_avatar(slot, returning_names[slot]))
            returning_names[slot].clear();
    }
    refresh_owner();
    // Network departures must release a blocked conversation immediately.
    while (!commands.empty() && (owner < 0 || commands.front().type == 2)) {
        auto command = commands.front(); commands.pop_front();
        if (command.type == 0) {
            if (command.first) {
                active = window->enable_online(true);
                window->set_online_session(active);
            } else {
                set_world_paused(false, -1);
                active = false;
                // Guests leave first (their windows close and whatever they
                // held goes back), then solo pausing and lighting return.
                window->enable_online(false);
                window->set_online_session(false);
            }
        } else if (command.type == 1 && active) {
            if (window->add_online_avatar(command.first, command.name))
                returning_names[command.first].clear();
            else returning_names[command.first] = command.name.empty() ? "Avatar" : command.name;
        }
        else if (command.type == 2) {
            window->remove_online_avatar(command.first);
            pointers[command.first] = Pointer{};
            u7_online_reset_pointer(command.first);
            if (owner == command.first) {
                // The host can finish a disconnected player's dialog safely.
                EM_ASM({ Module.u7OnlineInputOwner = 0; });
            }
        } else if (command.type == 3 && active) {
            auto* npc = window->get_npc(command.first);
            if (npc && (npc->is_in_party() || dismissed.count(command.first))) {
                if (command.second < 0) {
                    if (window->get_party_man()->remove_from_party(npc)) {
                        npc->stop(); npc->set_schedule_type(Schedule::wait);
                        dismissed.insert(command.first);
                    }
                }
                else if (window->online_is_connected(command.second)) {
                    Online_actor_scope scope(window->get_online_avatar(command.second));
                    if (!npc->is_in_party()) window->get_party_man()->add_to_party(npc);
                    if (window->get_party_man()->assign_leader(npc, window->get_online_avatar(command.second)))
                        dismissed.erase(command.first);
                }
            }
        } else if (command.type == 4 && active) {
            set_world_paused(command.second != 0, command.first);
        }
    }
    if (!active) { publish(); return; }
    if (owner < 0 && !world_paused) {
        // Held right buttons walk each guest's Avatar, as the main loop does
        // for the host: aim again once the last step has finished (on every
        // loop when steps are one tile), unless the button is closing a gump.
        for (int slot = 1; slot < 4; ++slot) {
            if (!window->online_is_connected(slot) || !(pointers[slot].buttons & SDL_BUTTON(3))
                || u7_online_pointer_on_gump(slot)) continue;
            select_input(slot);
            if ((!window->is_moving() || window->get_step_tile_delta() == 1) && window->main_actor_can_act_charmed())
                window->start_actor(Mouse::mouse->get_mousex(), Mouse::mouse->get_mousey(), Mouse::mouse->avatar_speed);
        }
        select_input(0);
    }
    publish();
}
int u7_online_poll_event(SDL_Event* event) {
    if (!active) return SDL_PollEvent(event);
    refresh_owner();
    auto* window = Game_window::get_instance();
    while (SDL_PollEvent(event)) {
        if (event->type == SDL_WINDOWEVENT && event->window.event == SDL_WINDOWEVENT_FOCUS_LOST) continue;
        if (owner > 0) {
            // If the initiator disconnected, the host operates that same Avatar.
            if (window->online_is_connected(owner)) continue;
            select_input(owner); return 1;
        }
        select_input(0); return 1;
    }
    while (!inputs.empty()) {
        const auto input = inputs.front(); inputs.pop_front();
        if (!window->online_is_connected(input.slot) || (owner >= 0 && input.slot != owner)) continue;
        auto& pointer = pointers[input.slot];
        pointer.x = input.x; pointer.y = input.y; pointer.mod = input.mod;
        if (input.type == 1 && input.button >= 1 && input.button <= 3) pointer.buttons |= SDL_BUTTON(input.button);
        if (input.type == 2 && input.button >= 1 && input.button <= 3) pointer.buttons &= ~SDL_BUTTON(input.button);
        if (input.type == 0) {
            // A pointer moving with no button held changes nothing a guest can
            // see (their own cursor is local), and a newer position from the
            // same player supersedes this one. Either way, no context switch.
            if (!pointer.buttons) continue;
            if (!inputs.empty() && inputs.front().slot == input.slot && inputs.front().type == 0) continue;
        }
        select_input(input.slot);
        *event = SDL_Event{};
        if (input.type == 0) {
            event->type = SDL_MOUSEMOTION; event->motion.x = input.x; event->motion.y = input.y;
            event->motion.state = pointer.buttons;
        } else if (input.type <= 2) {
            event->type = input.type == 1 ? SDL_MOUSEBUTTONDOWN : SDL_MOUSEBUTTONUP;
            event->button.button = input.button; event->button.x = input.x; event->button.y = input.y;
            event->button.state = input.type == 1 ? SDL_PRESSED : SDL_RELEASED;
        } else {
            // World save/load, quit and engine configuration belong to the host.
            if ((input.key == SDLK_ESCAPE && owner < 0) || (input.key >= SDLK_F1 && input.key <= SDLK_F12)) continue;
            event->type = input.type == 3 ? SDL_KEYDOWN : SDL_KEYUP;
            event->key.keysym.sym = input.key; event->key.keysym.mod = input.mod;
            event->key.state = input.type == 3 ? SDL_PRESSED : SDL_RELEASED;
        }
        event->common.timestamp = SDL_GetTicks();
        return 1;
    }
    return 0;
}
Uint32 u7_online_mouse_state(int* x, int* y) {
    auto* window = Game_window::get_instance();
    const int slot = active && window ? window->get_online_slot(window->get_main_actor()) : 0;
    if (slot <= 0) return SDL_GetMouseState(x,y);
    if (x) *x = pointers[slot].x;
    if (y) *y = pointers[slot].y;
    return pointers[slot].buttons;
}
SDL_Keymod u7_online_mod_state() {
    auto* window = Game_window::get_instance();
    const int slot = active && window ? window->get_online_slot(window->get_main_actor()) : 0;
    return slot <= 0 ? SDL_GetModState() : static_cast<SDL_Keymod>(pointers[slot].mod);
}
void u7_online_frames() {
    if (!active || !ready) return;
    refresh_owner();
    const unsigned int now = emscripten_get_now();
    if (now - last_frame < 75) return;
    last_frame = now;
    auto* window = Game_window::get_instance();
    const int wanted = wanted_frames();
    // Each view is shown in its own light: its player's torches, spells,
    // dungeon and infravision, applied after painting and before showing.
    if (owner >= 0) {
        // A conversation shows everyone the initiator's screen; any other
        // shared wait (a modal window) is only shown to its owner.
        window->get_clock()->apply_view_palette();
        window->show(true);
        for (int slot = 1; slot < 4; ++slot)
            if (window->online_is_connected(slot) && (wanted & (1 << slot)) && (click_depth || owner == slot))
                frame(slot);
    } else {
        Presentation_guard presentation(window->get_win());
        const bool cursor_visible = Mouse::mouse && Mouse::mouse->is_onscreen();
        if (Mouse::mouse) Mouse::mouse->hide();
        for (int slot = 1; slot < 4; ++slot) {
            if (!window->online_is_connected(slot) || !(wanted & (1 << slot))) continue;
            window->select_online_avatar(slot); window->paint();
            window->get_clock()->apply_view_palette();
            window->show(true); frame(slot);
        }
        window->select_online_avatar(0); window->paint();
        window->get_clock()->apply_view_palette();
        if (cursor_visible) Mouse::mouse->show();
        presentation.restore();
        window->show(true);
    }
    publish();
}
void u7_online_yield() {
    if (!active || !ready) return;
    refresh_owner();
    // Only current UI can be captured inside a yielding script. Switching the
    // actor here would corrupt the interpreter's live initiating context.
    if (owner >= 0) {
        for (auto it = commands.begin(); it != commands.end();) {
            if (it->type == 0 && !it->first) {
                auto* window = Game_window::get_instance();
                for (int slot = 1; slot < 4; ++slot) window->remove_online_avatar(slot);
            }
            if (it->type == 2) {
                auto* window = Game_window::get_instance();
                window->remove_online_avatar(it->first); pointers[it->first] = Pointer{};
                u7_online_reset_pointer(it->first);
                it = commands.erase(it);
            } else ++it;
        }
        u7_online_frames();
    }
}
