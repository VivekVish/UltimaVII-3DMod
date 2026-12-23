#pragma once
#ifdef __EMSCRIPTEN__
#include <SDL.h>
#include <emscripten.h>
Uint32 u7_browser_ticks();
int u7_online_poll_event(SDL_Event* event);
Uint32 u7_online_mouse_state(int* x, int* y);
SDL_Keymod u7_online_mod_state();
void u7_online_tick();
void u7_online_frames();
void u7_online_yield();
void u7_online_ready();
void u7_online_click_wait(bool waiting);
void u7_online_world_clearing();
bool u7_online_active();
int u7_online_owner();
// Per-player pointer state kept by exult.cc's event handling.
bool u7_online_pointer_on_gump(int slot);
void u7_online_reset_pointer(int slot);
#define SDL_PollEvent(event) u7_online_poll_event(event)
#define SDL_GetMouseState(x, y) u7_online_mouse_state(x, y)
#define SDL_GetModState() u7_online_mod_state()
#ifdef U7_WEB_QA
void u7_online_test_pump();
#include <string>
#include <vector>
class Conversation;
class Game_object;
// The Avatar exists before initial load-time fades, readiness callbacks and
// eggs finish. QA must wait for the complete initial setup, not just an actor.
bool u7_qa_startup_ready();
void u7_qa_pump();
void u7_qa_trace(int function, int offset);
void u7_qa_message(const char* message);
void u7_qa_book_text(const char* text);
void u7_qa_sign_text(int gump, const std::vector<std::string>& lines);
void u7_qa_save_checkpoint(const char* stage);
// Completed playback-query diagnostics only; no scheduling or audio mutation.
struct U7_qa_midi_query {
    const char* driver;
    int sequence, queue_before, queue_after, front_before, front_after;
    unsigned int clock_before, clock_after, delay_before, delay_after, sample_rate;
    unsigned long long iterations, delay_retries, messages_popped, fallback_yields;
    long long elapsed_us;
    bool initialized, sample_producer, stereo, playing;
};
void u7_qa_midi_query(const U7_qa_midi_query& query);
void u7_qa_floating_text(const char* text);
void u7_qa_choices(Conversation* conversation);
void u7_qa_click_wait(bool waiting, bool book = false, bool display = false);
void u7_qa_presentation(const char* kind, int id, int x=0, int y=0, int z=0, int detail=0);
Game_object* u7_qa_take_spell_target();
// Detach QA fixtures before any world reload destroys their map chunks.
void u7_qa_world_clearing();
#endif
#define SDL_GetTicks() u7_browser_ticks()

// Preserve the engine's blocking control flow while yielding to browser events.
// Pausing here also pauses dialogue, menus, animations, and scripted movement.
inline void u7_browser_delay(unsigned int milliseconds) {
	u7_online_yield();
#ifdef U7_WEB_QA
    if (u7_qa_startup_ready()) u7_qa_pump();
#endif
    emscripten_sleep(milliseconds > 0 ? milliseconds : 1);
    while (EM_ASM_INT({ return Module.u7Paused ? 1 : 0; })) {
        emscripten_sleep(25);
    }
}
#define SDL_Delay(milliseconds) u7_browser_delay(milliseconds)
#endif
