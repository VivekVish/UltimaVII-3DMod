// Included by first-person.cc in the simulation namespace. A craft owns
// its helm, never its riders. Slot numbers alone do not survive reconnects.
enum CrewAction { Pilot = 30, Board, RequestHelm, GiveHelm, LeaveDeck, Park };
struct Crew {
    Game_object_weak vessel;
    unsigned riders[4]{};
    int pilot = -1, request = -1;
    unsigned next = 0;
    bool blocked = false;
    Tile_coord origin{};

    Barge_object* boat() const {
        auto obj = vessel.lock();
        return obj && obj->get_chunk() ? obj->as_barge() : nullptr;
    }
    void handover(int slot) {
        pilot = slot;
        request = -1;
        blocked = false;
        next = Game::get_ticks() + 150;
        if (slot == 0) desired = walking = {};
        else if (slot > 0) guests[slot].heading = -1;
    }
};
Crew fleet[4];
Guest_request helm_command;
unsigned helm_serial = 0;
int helm_result = 0;

Crew* rider(int slot) {
    for (auto& c : fleet) if (c.riders[slot]) return &c;
    return nullptr;
}
Crew* crew_of(Barge_object* boat) {
    if (boat) for (auto& c : fleet) if (c.boat() == boat) return &c;
    return nullptr;
}
Barge_object* mount(int slot) {
    const auto* c = rider(slot);
    return c ? c->boat() : nullptr;
}
bool vehicle_part(Game_object* item) {
    if (!item) return false;
    const int shape = item->get_shapenum();
    return shape == 251 || shape == 840 || (shape == 796 && (item->get_quality() == 28 || item->get_quality() == 29));
}
bool near_deck(Actor* a, Barge_object* b) {
    if (!live_player(a) || !b || a->get_map() != b->get_map()) return false;
    const auto p = a->get_tile();
    return std::abs(p.tz - b->get_lift()) <= 4 && b->get_tile_footprint().distance(p.tx,p.ty) <= 3;
}
bool has_title(Game_window* window, Actor* actor, Game_object* control) {
    if (control->get_shapenum() == 840) return true;
    const int quality = control->get_quality();
    if (quality <= 0 || quality == 255) return false;
    if (actor->find_item(797, quality, c_any_framenum)) return true;
    Actor* party[EXULT_PARTY_MAX + 1];
    const int count = window->get_party(party, 1);
    for (int i = 0; i < count; ++i)
        if (party[i]->find_item(797, quality, c_any_framenum)) return true;
    return false;
}

void move_rider(Game_window* window, int slot, Actor* actor, const Tile_coord& p, int map) {
    actor->set_action(nullptr);
    actor->set_target(nullptr);
    actor->change_frame(actor->get_dir_framenum(Actor::standing));
    if (slot == 0) {
        disengage();
        desired = walking = {};
        window->teleport_party(p, true, map);
    } else {
        auto& g = guests[slot];
        g.step = g.attack = Game::get_ticks() + 400;
        g.heading = -1;
        g.action = 0;
        actor->move(p.tx,p.ty,p.tz,map);
        load_guest_area(actor->get_map(),p);
    }
}

// Place the traveller on the actual deck. Re-test the seat on the tick of
// arrival, as the craft can have moved, rotated or taken another passenger.
int take_seat(Game_window* window, Crew& c, int slot, bool gate) {
    auto* b = c.boat();
    auto* a = player_at(window,slot);
    if (!b || !live_player(a) || rider(slot) || changing_altitude(b)) return -2;
    if (!gate && !near_deck(a,b)) return -4;
    const int deck = b->get_lift() + (b->fp_driver()->get_shapenum() == 796 ? 2 : 1);
    if (!b->contains(a) || a->get_lift() < deck) {
        auto seat = b->fp_seat(slot);
        if (seat.tx < 0 && slot) seat = b->fp_seat(0);
        if (seat.tx < 0) return -3;
        move_rider(window,slot,a,seat,b->get_map_num());
    } else {
        a->set_action(nullptr);
        if (!slot) desired = walking = {};
    }
    if (slot == 0) {
        // Companions that followed the Avatar also need real seats, in
        // particular when the destination carpet is already in flight.
        Actor* party[EXULT_PARTY_MAX + 1];
        const int count = window->get_party(party,0);
        for (int i = 0; i < count; ++i) {
            auto* npc = party[i];
            if (!live_player(npc) || npc->get_schedule_type() == Schedule::wait || npc->distance(a)>12) continue;
            npc->set_action(nullptr);
            const auto seat = b->fp_seat(i+1);
            if (seat.tx >= 0) npc->move(seat,b->get_map_num());
        }
    }
    b->gather();
    c.riders[slot] = identify(a);
    return 1;
}

void record_riders(Game_window* window, Crew& c, Barge_object* b) {
    for (int i = 0; i < 4; ++i) {
        auto* actor = player_at(window,i);
        if (live_player(actor) && !rider(i) && b->contains(actor) &&
            actor->get_lift() >= b->get_lift() + (b->fp_driver()->get_shapenum() == 796 ? 2 : 1)) {
            actor->set_action(nullptr);
            c.riders[i] = identify(actor);
        }
    }
}

Crew* reserve_craft(Barge_object* boat, int pilot) {
    for (auto& c : fleet) if (!c.boat()) {
        c = {};
        c.vessel = boat->weak_from_this();
        c.origin = boat->get_center();
        c.handover(pilot);
        c.next = 0;
        return &c;
    }
    return nullptr;
}

int start_vehicle(Game_window* window, int slot, Actor* actor, Game_object* part) {
    if (!vehicle_part(part) || !part->get_chunk() || part->get_map() != actor->get_map()
        || actor->distance(part) > 12 || !visible(part,actor)) return -4;
    auto* b = Barge_object::fp_find(part);
    if (!b || !near_deck(actor,b)) return -4;
    if (auto* c = crew_of(b)) return take_seat(window,*c,slot,false);
    auto* control = b->fp_driver();
    if (!control || changing_altitude(b) || window->get_moving_barge() == b) return -2;
    if (!has_title(window,actor,control)) return -6;
    auto* c = reserve_craft(b,slot);
    if (!c) return -2;
    const int result = take_seat(window,*c,slot,false);
    if (result != 1 || !b->fp_start()) {
        *c = {};
        return result != 1 ? result : -7;
    }
    record_riders(window,*c,b);
    return 1;
}

int park_vehicle(Game_window* window, Crew& c) {
    auto* b = c.boat();
    if (!b || changing_altitude(b)) return -2;
    if (!b->fp_stop()) return -7;
    b->fp_save_rider(false);
    if (window->get_moving_barge() == b) window->set_moving_barge(nullptr);
    if (c.riders[0]) desired = walking = {};
    for (int i=1;i<4;++i) if (c.riders[i]) guests[i].heading = -1;
    c = {};
    return 1;
}

int leave_vehicle(Game_window* window, Crew& c, int slot, Actor* a) {
    auto* b = c.boat();
    if (!b || c.pilot == slot || b->get_lift() > 0 || changing_altitude(b)) return -8;
    const auto foot = b->get_tile_footprint();
    // Only step out onto adjacent, walkable ground. Never drop a rider
    // in the sea or let a dismount skip over a wall or poisonous field.
    auto* map = b->get_map();
    Tile_coord best(-1,-1,-1);
    int distance = 1000;
    for (int y = foot.y-1; y <= foot.y+foot.h; ++y)
        for (int x = foot.x-1; x <= foot.x+foot.w; ++x) {
            if (foot.has_world_point(x,y)) continue;
            Tile_coord p(x,y,0);
            p.fixme();
            auto* chunk = map->get_chunk_safely(p.tx/c_tiles_per_chunk,p.ty/c_tiles_per_chunk);
            if (!chunk || !chunk->get_terrain()) continue;
            chunk->setup_cache();
            const int tx=p.tx%c_tiles_per_chunk, ty=p.ty%c_tiles_per_chunk;
            int lift;
            if (chunk->is_blocked(a->get_info().get_3d_height(),0,tx,ty,lift,MOVE_WALK,1)) continue;
            p.tz=lift;
            if (chunk->need_cache()->field_at(p)) continue;
            const auto flat=chunk->get_flat(tx,ty);
            if (!lift && (flat.is_invalid() || flat.get_info().is_poisonous())) continue;
            const int d=p.distance_2d(a->get_tile());
            if (d < distance) {best=p;distance=d;}
        }
    if (best.tx < 0) return -3;
    c.riders[slot] = 0;
    if (c.request == slot) c.request = -1;
    move_rider(window,slot,a,best,b->get_map_num());
    b->gather();
    return 1;
}

int crew_action(Game_window* window, int slot, const Guest_request& cmd) {
    auto* a = player_at(window,slot);
    if (!live_player(a) || !a->can_act() || a->in_usecode_control() || u7_fp_talking(slot)
        || gates[slot].opening() || guest_locked(window,window->get_main_actor())
        || (slot && (!guests[slot].container.expired() || !guests[slot].book.expired()))
        || (!slot && (u7_fp_jumping() || pending.id || !loot.expired() || !open_book.expired()))) return -2;
    auto* current = rider(slot);
    if (cmd.verb == Pilot) {
        if (!u7_fp_cooperative() || current) return -2;
        return start_vehicle(window,slot,a,resolve(cmd.id).get());
    }
    auto shared = resolve(cmd.id);
    auto* c = shared ? crew_of(shared->as_barge()) : nullptr;
    if (!c || !c->boat()) return -1;
    if (cmd.verb == Board)
        return u7_fp_cooperative() && !current ? take_seat(window,*c,slot,false) : -2;
    if (current != c || c->riders[slot] != identify(a)) return -1;
    if (cmd.verb == Park) return c->pilot == slot ? park_vehicle(window,*c) : -8;
    if (cmd.verb == LeaveDeck) return leave_vehicle(window,*c,slot,a);
    if (cmd.verb == RequestHelm && c->pilot != slot) {
        if (c->request >= 0 && c->request != slot) return -9;
        c->request = c->request == slot ? -1 : slot;
        return 1;
    }
    if (cmd.verb != GiveHelm || c->pilot != slot || cmd.arg<0 || cmd.arg>3 || cmd.arg == slot) return -8;
    auto* next = player_at(window,cmd.arg);
    if (!live_player(next) || !next->can_act() || rider(cmd.arg) != c ||
        !cmd.x || c->riders[cmd.arg] != static_cast<unsigned>(cmd.x) || identify(next) != c->riders[cmd.arg]) return -1;
    c->handover(cmd.arg);
    return 1;
}

void steer_crew(Game_window* window, Crew& c, Barge_object* b) {
    const int slot = c.pilot;
    auto* actor = player_at(window,slot);
    if (!live_player(actor) || !actor->can_act() || guest_locked(window,window->get_main_actor())
        || u7_fp_talking(slot) || changing_altitude(b)) return;
    const unsigned now = Game::get_ticks();
    Movement m;
    if (!slot) m = desired;
    else {
        const auto& g = guests[slot];
        if (g.heading >= 0 && now-g.received < 500) {
            const auto p = actor->get_tile().get_neighbor(g.heading);
            m.dx = Tile_coord::delta(actor->get_tile().tx,p.tx);
            m.dy = Tile_coord::delta(actor->get_tile().ty,p.ty);
            m.run = g.running;
            m.maneuver = g.maneuver;
        }
    }
    if (!m.active()) { c.blocked = false; return; }
    if (now < c.next) return;
    const int shape = b->fp_driver()->get_shapenum();
    const int tick = window->get_std_delay();
    const bool cruising = shape == 251 && m.sail_stride >= 1 && m.sail_stride <= 1.415;
    const int pace = shape==840 ? tick*(m.run?2:3)/8 : tick*(m.run?2:m.maneuver&&!cruising?6:4)/5;
    const int interval = cruising ? static_cast<int>(pace*m.sail_stride+.5) : m.dx && m.dy ? pace*14/10 : pace;
    c.next = now + std::max(45, interval);
    if (!m.maneuver) b->fp_turn(Get_direction4(-m.dy,m.dx)/2);
    c.blocked = !b->fp_step(m.dx,m.dy);
    if (c.riders[0]) window->center_view(window->get_main_actor()->get_tile());
    load_guest_area(b->get_map(),b->get_tile());
}

void crew_tick(Game_window* window) {
    auto* host = window->get_main_actor();
    // An existing single-player voyage can become a shared game.
    if (u7_fp_cooperative() && !rider(0)) {
        auto* b = sailing_ship(window,host);
        if (b && !changing_altitude(b) && !crew_of(b)) {
            if (auto* c = reserve_craft(b,0)) record_riders(window,*c,b);
        }
    }
    if (helm_command.serial) {
        const auto cmd = std::exchange(helm_command,Guest_request{});
        helm_result = crew_action(window,0,cmd);
        helm_serial = cmd.serial;
    }
    for (auto& c : fleet) {
        auto* b = c.boat();
        if (!b || !b->fp_driver()) { c = {}; continue; }
        const auto foot = b->get_tile_footprint();
        int successor = -1;
        for (int i=3;i>=0;--i) if (c.riders[i]) {
            auto* actor = player_at(window,i);
            if (!live_player(actor) || identify(actor) != c.riders[i] || actor->get_map()!=b->get_map()
                || !foot.has_world_point(actor->get_tile().tx,actor->get_tile().ty)) {
                c.riders[i] = 0;
                if (i == c.request) c.request = -1;
            } else successor = i;
        }
        if (successor < 0) {
            // The last rider disconnected. An empty carpet must never be
            // abandoned in mid-air beyond the reach of the next traveller.
            if (park_vehicle(window,c) != 1 && flying_carpet(b)) {
                load_guest_area(b->get_map(),c.origin);
                if (b->fp_return(c.origin)) { b->fp_save_rider(false); c = {}; }
            }
            continue;
        }
        if (c.pilot<0 || !c.riders[c.pilot]) c.handover(successor);
        const bool cart = b->fp_driver()->get_shapenum()==796;
        b->fp_save_rider(c.riders[0] && !cart);
        if (!u7_fp_cooperative() && c.riders[0]) {
            if (cart) park_vehicle(window,c);
            else {
                b->fp_save_rider(false);
                window->set_moving_barge(b);
                c = {};
            }
            continue;
        }
        // Original usecode consults this pointer to tell a voyage from
        // a walk through a sea encounter. Only the Avatar sets it.
        if (c.riders[0] && !cart && window->get_moving_barge() != b) window->set_moving_barge(b);
        steer_crew(window,c,b);
    }
}

void append_vehicles() {
    if (helm_serial) {
        field("crewSerial",helm_serial);
        field("crewResult",helm_result);
    }
    bool first = true;
    for (const auto& c : fleet) {
        auto* b = c.boat();
        if (!b || c.pilot<0 || !b->fp_driver()) continue;
        const auto* control = b->fp_driver();
        const int shape = control->get_shapenum();
        state += first ? ",\"vehicles\":[" : ",";
        first = false;
        state += "{\"kind\":\"";
        state += shape==796 ? "cart" : shape==840 ? "carpet" : "ship";
        state += '"';
        field("quality",control->get_quality());
        field("id",identify(b));
        const auto pos = b->get_center();
        field("x",pos.tx);
        field("y",pos.ty);
        field("z",b->get_lift());
        field("map",b->get_map_num());
        field("pilot",c.pilot);
        if (c.request>=0) field("request",c.request);
        state += ",\"crew\":[";
        bool comma = false;
        for (int i=0;i<4;++i) if (c.riders[i]) {
            if (comma) state += ',';
            comma = true;
            state += "{\"slot\":";
            number(i);
            field("id",c.riders[i]);
            state += '}';
        }
        state += "]}";
    }
    if (!first) state += ']';
}
