// SPDX-License-Identifier: GPL-2.0-or-later
// Exult owns serialization. Browser callbacks queue one request and the
// event loop runs it outside input handlers, time-queue events and usecode.
#include <emscripten.h>
#include "actors.h"
#include "fnames.h"
#include "first-person-talk.h"
#include "game.h"
#include "gamewin.h"
#include "utils.h"

#include <filesystem>
#include <string>
#include <utility>

std::string get_game_identity(const char*, const std::string&);
extern "C" int u7_fp_checkpoint_safe();
extern bool u7_fp_write_world(Game_window*, bool);

// A restart or a first migration may be packing the player's only copy.
// Finish its own IDBFS transaction before replacing any working files.
EM_ASYNC_JS(int, u7_fp_protect_previous, (), {
    return (await Module.fpProtectArchive()) ? 1 : 0;
});

EM_ASYNC_JS(int, u7_fp_queue_recovery, (int first), {
    return (await Module.fpQueueRecovery(!!first)) ? 1 : 0;
});

namespace {
constexpr const char* quick = "/first-person/quick.sav";
constexpr const char* packed = "/tmp/fp-packed.sav";
constexpr const char* unpacked = "/tmp/fp-unpacked";
struct Request {
    int slot = -2;
    bool load = false;
    std::string title;
    bool fresh = false;
};
Request pending;

// -2 is reserved for an empty queue. Automatic archives are never
// enumerated or overwritten by Exult's numbered save panel.
bool automatic(int slot) { return slot >= -5 && slot <= -3; }

std::string archive_path(int slot) {
    if (slot == -1) return quick;
    if (automatic(slot)) return "/first-person/checkpoints/" + std::to_string(-slot - 3) + ".sav";
    char path[64];
    snprintf(path, sizeof(path), SAVENAME, slot, "bg");
    return path;
}

bool matches_game(const char* path) {
    if (!U7exists(path)) return false;
    const auto& title = Game::get_gametitle();
    const auto id = get_game_identity(path, title);
    return !id.empty() && id == get_game_identity(INITGAME, title);
}

bool archive(Game_window* window, int slot, const char* title) {
    // Build outside IDBFS. A partially written archive never replaces
    // a previously completed slot, even when overwriting.
    U7remove(packed);
    window->save_gamedat(packed, title);
    if (!matches_game(packed)) return false;
    return EM_ASM_INT({ return Module.fpStoreArchive($0) ? 1 : 0; }, slot);
}

class StagingDirectory {
    const std::string previous = get_system_path("<GAMEDAT>");
public:
    StagingDirectory() {
        // A private scratch directory in the in-memory WebAssembly FS.
        std::filesystem::remove_all(unpacked);
        std::filesystem::create_directory(unpacked);
        add_system_path("<GAMEDAT>", unpacked);
    }
    ~StagingDirectory() { add_system_path("<GAMEDAT>", previous); }
};

bool apply(Game_window* window, const Request& request, bool startup) {
    const int slot = request.slot;
    const auto path = archive_path(slot);
    if (!request.fresh && !request.load) {
        // A last hit may land between the UI's snapshot and this tick.
        auto* avatar = window->get_main_actor();
        if (!avatar || avatar->is_dead() || avatar->is_knocked_out()) return false;
    }
    if (automatic(slot) && !request.load) {
        // Never replace the files backing Continue or an older F5 save.
        // write_ireg updates only visited regions. Seed the other regions
        // and identity in a private GAMEDAT before writing this snapshot.
        if (startup) return false;
        StagingDirectory stage;
        if (!EM_ASM_INT({ return Module.fpSeedFiles() ? 1 : 0; })) return false;
        if (!u7_fp_write_world(window,true)) return false;
        return archive(window, slot, request.title.c_str());
    }
    if (request.fresh) {
        if (!startup || slot < 0 || U7exists(path.c_str())) return false;
        // Keep the last saved adventure in a normal slot, even if its
        // only copy is an older build's gamedat. Never overwrite F5.
        if (U7exists(GSAVEINFO) && U7exists(NPC_DAT) &&
            (!archive(window, slot, request.title.c_str()) || !u7_fp_protect_previous())) return false;
        {
            StagingDirectory stage;
            if (!window->init_gamedat(true) || !U7exists(IDENTITY) || !U7exists(NPC_DAT)) return false;
        }
        return EM_ASM_INT({ return Module.fpRestoreFiles(true) ? 1 : 0; });
    }
    const bool legacy = slot == -1 && !U7exists(quick);
    if (request.load && !legacy && !matches_game(path.c_str())) return false;

    // On the first named save or load, retain the player's old F5 data.
    // After this, Continue follows gamedat, but F5 has its own archive.
    if (slot != -1 && !U7exists(quick) && U7exists(GSAVEINFO) && U7exists(NPC_DAT)
        && (!archive(window, -1, "Quicksave") || !u7_fp_protect_previous())) return false;

    if (!request.load) {
        if (!u7_fp_write_world(window,false)) return false;
        if (!archive(window, slot, request.title.c_str())) return false;
        window->got_bad_feeling(slot < 0 ? 8 : 4);
    } else {
        if (!legacy) {
            // An empty destination avoids blending map chunks from
            // different games. Only switch live data after validation.
            {
                StagingDirectory stage;
                window->restore_gamedat(path.c_str());
                if (!U7exists(IDENTITY) || !U7exists(NPC_DAT) || !U7exists(GWINDAT)
                    || !U7exists(USEDAT)) return false;
            }
            if (!EM_ASM_INT({ return Module.fpRestoreFiles() ? 1 : 0; })) return false;
        } else if (!U7exists(GSAVEINFO) || !U7exists(NPC_DAT)) return false;
        if (!startup) {
            window->read();
            window->paint();
        }
    }
    return true;
}

bool perform(Game_window* window, bool safe, bool startup) {
    const Request request = std::exchange(pending, Request{});
    if (automatic(request.slot) && !request.load && (!safe || !u7_fp_checkpoint_safe())) {
        // A hazard, spell, movement or user command won this tick.
        EM_ASM({ Module.fpFileDone(false, true); });
        return false;
    }
    bool ok = false;
    try {
        ok = safe && apply(window, request, startup);
    } catch (const std::exception& e) {
        emscripten_log(EM_LOG_ERROR, "Save operation failed: %s", e.what());
    } catch (...) {
        emscripten_log(EM_LOG_ERROR, "Save operation failed");
    }
    EM_ASM({ Module.fpFileDone(!!$0); }, ok);
    return ok;
}
} // namespace

extern "C" EMSCRIPTEN_KEEPALIVE int u7_fp_file(int slot, int operation, const char* name) {
    if (u7_fp_talking(-1)) return 0;
    if (pending.slot != -2 || (slot < -1 && !automatic(slot)) || slot > 9999 || !name) return 0;
    if (operation < 0 || operation > 3 || (operation != 1 && automatic(slot) != (operation == 3))) return 0;
    if (operation != 1 && (!*name || std::char_traits<char>::length(name) > 79)) return 0;
    pending = {slot, operation == 1, name, operation == 2};
    return 1;
}

// A selection on the title screen precedes the first game tick. Resolve it
// before checking IDENTITY, so no prior world or opening script runs first.
bool u7_fp_start_slot(Game_window* window) {
    if (pending.slot == -2) return false;
    const bool fresh = pending.fresh;
    return perform(window, fresh || pending.load, true) && fresh;
}

// Play() will read GAMEDAT once, just as on startup. Stage the newest
// usable archive first, keeping the original restart if none can load.
void u7_fp_recover_save(Game_window* window) {
    if (pending.slot != -2) perform(window, false, false);
    bool first = true;
    while (u7_fp_queue_recovery(first) && pending.load) {
        if (perform(window, true, true)) break;
        first = false;
    }
}

bool u7_fp_file_tick(Game_window* window, bool safe) {
    if (pending.slot == -2) return false;
    perform(window, safe, false);
    return true;
}
