/* Multiplayer actor context. The host owns the only world simulation. */
#ifndef EXULT_ONLINE_H
#define EXULT_ONLINE_H
class Actor;
class Main_actor;
class Game_window;
class Barge_object;
class Dragging_info;

// World time and quest flags are shared; these values belong to one player.
// Pointers are only live-world view state and never written to a save file.
struct Online_player_state {
    Actor* camera = nullptr;
    Barge_object* barge = nullptr;
    // An object or gump this player is moving. Players drag independently;
    // the one for the selected player lives in Game_window::dragging.
    Dragging_info* dragging = nullptr;
    bool initialized = false;
    bool combat = false;
    bool ambient_light = false;
    bool infravision = false;
    unsigned long special_light = 0;
    int theft_warnings = 0;
    short theft_cx = -1, theft_cy = -1;
};

// Actor callbacks may run for any player, independent of the displayed view.
// Keep usecode's Avatar reference, map, and party queries attached to that actor
// for the entire callback, including browser-yielding conversations.
class Online_actor_scope {
    Game_window* window;
    int previous;
public:
    explicit Online_actor_scope(const Actor* actor);
    ~Online_actor_scope();
    Online_actor_scope(const Online_actor_scope&) = delete;
    Online_actor_scope& operator=(const Online_actor_scope&) = delete;
};
#ifdef U7_FIRST_PERSON
// An unnumbered traveller only temporarily stands in for the Avatar.
// The scope may span an Asyncify wait. Host snapshot calls nested inside
// that wait select NPC 0 for the duration of the read, then return here.
class U7_guest_scope {
    Main_actor* previous = nullptr;
    int prior_slot = 0;
public:
    explicit U7_guest_scope(Actor* actor);
    ~U7_guest_scope();
    U7_guest_scope(const U7_guest_scope&) = delete;
    U7_guest_scope& operator=(const U7_guest_scope&) = delete;
};
extern "C" int u7_fp_guest_owner();
extern Actor* u7_fp_guest_actor(int slot);
#endif
#endif
