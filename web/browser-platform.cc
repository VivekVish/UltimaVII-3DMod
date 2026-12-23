#include <SDL.h>
#include <emscripten.h>
#include "AudioMixer.h"
#include "gamewin.h"
#include "actors.h"
#undef SDL_GetTicks
namespace {
bool browser_paused = false;
Uint32 pause_started = 0;
Uint32 paused_duration = 0;
#ifdef U7_FIRST_PERSON
Uint32 opening_time = 0;
#endif
}
Uint32 u7_browser_ticks() {
    const Uint32 now = (browser_paused ? pause_started : SDL_GetTicks()) - paused_duration;
#ifdef U7_FIRST_PERSON
    return now + opening_time;
#else
    return now;
#endif
}
#ifdef U7_FIRST_PERSON
// Advance one simulation frame per outer event loop. Never run the queue
// recursively or jump past a blocking usecode prompt. The accumulated time
// remains part of the clock after returning to normal speed.
void u7_fp_opening_tick() {
    if (browser_paused || !EM_ASM_INT({ return Module.fpHurry ? 1 : 0; })) return;
    auto* window = Game_window::get_instance();
    if (window && window->have_focus()) opening_time += window->get_std_delay();
}
#endif
extern "C" {
EMSCRIPTEN_KEEPALIVE int u7_web_avatar_position() {
    auto* window = Game_window::get_instance();
    if (!window || !window->get_main_actor()) return -1;
    auto tile = window->get_main_actor()->get_tile();
    return (tile.tx & 0xffff) | ((tile.ty & 0xffff) << 16);
}
EMSCRIPTEN_KEEPALIVE unsigned int u7_web_game_ticks() {
    return u7_browser_ticks();
}
EMSCRIPTEN_KEEPALIVE int u7_web_theft_status(int screen_x, int screen_y) {
    auto* window = Game_window::get_instance();
    if (!window || !window->get_win()) return 0;
    int x = -1, y = -1;
    if (screen_x >= 0 && screen_y >= 0) {
        // The HUD passes intrinsic canvas pixels, just as SDL mouse events do.
        window->get_win()->screen_to_game(
            screen_x, screen_y, window->get_fastmouse(), x, y);
    }
    return window->get_theft_status(x, y);
}
EMSCRIPTEN_KEEPALIVE void u7_web_pause(int paused) {
    const bool next = paused != 0;
    if (next == browser_paused) return;
    if (next) pause_started = SDL_GetTicks();
    else paused_duration += SDL_GetTicks() - pause_started;
    browser_paused = next;
    EM_ASM({ Module.u7Paused = !!$0; }, paused);
#ifdef U7_FIRST_PERSON
    EM_ASM({ if (Module.fpMusic) Module.fpMusic.pause(!!$0); }, paused);
#endif
    if (auto* mixer = Pentagram::AudioMixer::get_instance()) mixer->setDevicePaused(next);
}
}
