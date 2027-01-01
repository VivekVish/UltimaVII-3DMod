// SPDX-License-Identifier: GPL-2.0-or-later
// Every speaker uses the same world and clock. Only yield at a decision
// boundary, with the complete script and C++ call stacks intact. Never
// resume a script inside a renderer, input or network callback.
#include "first-person-talk.h"
#include "actors.h"
#include "gamewin.h"
#include "online.h"
#include "ucmachine.h"
#include <emscripten/fiber.h>
#include <memory>

extern void u7_fp_world_click(Game_object*);
extern void u7_fp_end_conversation();
extern bool u7_fp_classic_mode();

namespace {
constexpr size_t stack_size = 1024 * 1024;
// Emscripten's C stack ABI requires 16-byte alignment for EM_ASM
// arguments, even on wasm32 where malloc can be only 8-byte aligned.
struct alignas(16) Stack { unsigned char bytes[stack_size]; };
struct Talk {
    emscripten_fiber_t fiber{};
    std::unique_ptr<Stack[]> stacks;
    Game_object_shared player, speaker;
    int slot = -1, key = 0;
    bool waiting = false, cancelled = false, finished = false;
};
Talk talks[4];
Talk* active = nullptr;
bool enabled = false;
emscripten_fiber_t game;
std::unique_ptr<Stack> game_stack;

void entry(void* data) {
    auto& talk = *static_cast<Talk*>(data);
    try {
        if (!talk.slot) {
            u7_fp_world_click(talk.speaker.get());
        } else {
            Game_window::get_instance()->get_usecode()->init_conversation();
            talk.speaker->activate();
        }
    } catch (const U7_talk_cancelled&) {
        // An abandoned shop, question or story branch must not execute
        // the default reply on behalf of a player who has gone away.
        u7_fp_end_conversation();
    }
    talk.finished = true;
    emscripten_fiber_swap(&talk.fiber, &game);
}

void resume(Talk& talk) {
    const int slot = talk.slot;
    // Enter and leave the actor and interpreter together. The game's
    // normal event loop never sees another player's suspended VM.
    U7_guest_scope scope(slot ? talk.player->as_actor() : nullptr);
    u7_fp_swap_usecode(slot);
    active = &talk;
    EM_ASM({ Module.fpTalkContext?.($0); }, slot);
    emscripten_fiber_swap(&game, &talk.fiber);
    if (talk.finished) EM_ASM({ Module.fpTalkDone?.($0); }, slot);
    EM_ASM({ Module.fpTalkContext?.(-1); });
    active = nullptr;
    u7_fp_swap_usecode(slot);
    if (talk.finished) {
        u7_fp_reset_usecode(slot);
        talk = {};
    }
}
} // namespace

bool u7_fp_cooperative() { return enabled; }

extern "C" EMSCRIPTEN_KEEPALIVE void u7_fp_coop(int on) {
    enabled = on != 0;
    if (!enabled) {
        for (auto& talk : talks) if (talk.player) talk.cancelled = true;
    }
}

extern "C" EMSCRIPTEN_KEEPALIVE int u7_fp_talking(int slot) {
    if (slot == -1) {
        for (const auto& talk : talks) if (talk.player) return 1;
        return 0;
    }
    return slot >= 0 && slot < 4 && talks[slot].player != nullptr;
}

extern "C" EMSCRIPTEN_KEEPALIVE int u7_fp_talk_reply(int slot, int key) {
    if (slot < 0 || slot >= 4 || key < 1 || key > 127) return 0;
    auto& talk = talks[slot];
    if (!talk.waiting || talk.cancelled || talk.key) return 0;
    talk.key = key;
    return 1;
}

int u7_fp_talk_context() { return active ? active->slot : -1; }

bool u7_fp_reserved_speaker(Game_object* actor) {
    if (!actor) return false;
    for (const auto& talk : talks)
        if (talk.speaker.get() == actor) return true;
    return false;
}

// Called in place of a blocking click or number slider. No SDL key is
// consumed or generated, so another player's next page cannot steal it.
int u7_fp_talk_wait(bool speech) {
    auto& talk = *active;
    talk.waiting = true;
    if (speech) EM_ASM({ Module.fpWaiting(true, true, 0, 0, 0, 0, false); });
    if (!talk.cancelled && !talk.key) emscripten_fiber_swap(&talk.fiber, &game);
    talk.waiting = false;
    const int key = talk.key;
    talk.key = 0;
    if (speech) EM_ASM({ Module.fpWaiting(false, false); });
    if (talk.cancelled) u7_fp_abort_talk();
    return key;
}

int u7_fp_begin_talk(int slot, Actor* player, Game_object* target) {
    if (!enabled || active || u7_fp_classic_mode() || !target || !target->as_actor()
        || dynamic_cast<Main_actor*>(target) || Game_window::get_instance()->in_combat()) return 0;
    if (u7_fp_talking(slot) || u7_fp_reserved_speaker(target) || u7_fp_npc_busy(target)) return -14;
    if (!game_stack) {
        game_stack.reset(new Stack);
        emscripten_fiber_init_from_current_context(&game, game_stack.get(), stack_size);
    }
    auto& talk = talks[slot];
    talk.slot = slot;
    talk.player = player->shared_from_this();
    talk.speaker = target->shared_from_this();
    talk.stacks.reset(new Stack[2]);
    emscripten_fiber_init(&talk.fiber, entry, &talk, talk.stacks[0].bytes, stack_size,
        talk.stacks[1].bytes, stack_size);
    resume(talk);
    return 1;
}

void u7_fp_talk_tick(int slot, bool cancel) {
    auto& talk = talks[slot];
    if (!talk.player || active) return;
    const auto* player = talk.player->as_actor();
    const auto* npc = talk.speaker->as_actor();
    if (cancel || !player->get_chunk() || player->is_dead() || player->get_property(Actor::health) <= 0
        || !npc->get_chunk() || npc->is_dead() || npc->get_map() != player->get_map())
        talk.cancelled = true;
    if (talk.key || talk.cancelled) resume(talk);
}

void u7_fp_clear_talks() {
    for (int slot = 0; slot < 4; ++slot) u7_fp_talk_tick(slot, true);
}
