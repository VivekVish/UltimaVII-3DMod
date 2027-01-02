// Included by first-person.cc in the simulation namespace. A craft owns
// its helm, never its riders. Slot numbers alone do not survive reconnects.
enum CrewAction { Pilot = 30, Board, RequestHelm, GiveHelm, LeaveDeck, Park, GiveCompanion = 37 };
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

// Guest views, footsteps and travel must all use the same group, without
// changing the active Exult camera to enumerate another player's followers.
int followers(Game_window* window, Actor* leader, Actor** members) {
    auto* party = window->get_party_man();
    int count = 0;
    for (int i = 0; i < party->get_count(); ++i) {
        auto* npc = window->get_npc(party->get_member(i));
        if (party->follows_avatar(npc,leader)) members[count++] = npc;
    }
    return count;
}

bool transfer_near(Actor* a, Actor* b) {
    if (!live_player(a) || !live_player(b) || a->get_map() != b->get_map()) return false;
    const auto from = a->get_tile(), to = b->get_tile();
    const int dx = Tile_coord::delta(from.tx,to.tx), dy = Tile_coord::delta(from.ty,to.ty);
    return std::abs(from.tz-to.tz) < 5 && dx*dx + dy*dy <= 8*8;
}

// Only the current leader may send a recruited NPC. Check the recipient's
// actor handle too, in case somebody else rejoined in the same slot.
int give_companion(Game_window* window, int slot, Actor* sender, const Guest_request& cmd) {
    if (!u7_fp_cooperative() || cmd.arg < 0 || cmd.arg > 3 || cmd.arg == slot || cmd.x <= 0) return -1;
    auto* recipient = player_at(window,cmd.arg);
    auto item = resolve(cmd.id);
    auto* npc = item ? item->as_actor() : nullptr;
    auto* party = window->get_party_man();
    if (!live_player(recipient) || identify(recipient) != static_cast<unsigned>(cmd.x)
        || !live_player(npc) || npc->get_npc_num() <= 0 || npc->get_party_id() < 0
        || !party->follows_avatar(npc,sender)) return -1;
    if (!transfer_near(sender,recipient) || !transfer_near(sender,npc)) return -4;
    if (rider(slot) || rider(cmd.arg) || gates[cmd.arg].opening() || u7_fp_talking(cmd.arg)
        || !recipient->can_act() || recipient->in_usecode_control() || !npc->can_act()
        || npc->in_usecode_control() || npc->get_schedule_type() == Schedule::combat
        || npc->get_flag(Obj_flags::charmed) || u7_fp_reserved_speaker(npc)
        || (!cmd.arg && u7_fp_jumping())) return -2;
    return party->assign_leader(npc,recipient) ? 1 : -1;
}

void regroup_followers(Game_window* window, Actor* leader);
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
// Each deed identifies one ship or cart. The single carpet has no deed.
int vehicle_key(Game_object* control) {
    return control->get_shapenum() == 840 ? 840 : control->get_quality();
}
bool has_title(Game_window* window, int quality) {
    if (quality == 840) return true;
    if (quality <= 0 || quality == 255) return false;
    // A deed is shared by the campaign, even when its carrier walks with
    // a different player.
    auto* party = window->get_party_man();
    for (int i = 0; i < party->get_count(); ++i) {
        auto* npc = window->get_npc(party->get_member(i));
        if (npc && npc->find_item(797, quality, c_any_framenum)) return true;
    }
    for (int i = 0; i <= 3; ++i) {
        auto* guest = player_at(window,i);
        if (guest && guest->find_item(797, quality, c_any_framenum)) return true;
    }
    return false;
}

// Unattended vehicles can be in unloaded regions. Keep a centre tile,
// never a pointer into the chunk cache. Each new stop gets a fresh handle
// so a gate cannot follow a craft that left and parked again.
struct Mooring {
    int key;
    unsigned id = 0;
    Tile_coord pos{};
};
Mooring moorings[] = {{14},{15},{17},{18},{19},{44},{28},{29},{840}};
bool indexed_vehicles = false;

void index_vehicles() {
    if (!u7_fp_cooperative()) { indexed_vehicles = false; return; }
    if (indexed_vehicles) return;
    indexed_vehicles = true;
    for (auto& m : moorings) {
        const int tile = EM_ASM_INT({ return Module.fpVehicleIndex?.($0) || 0; }, m.key) - 1;
        m.id = 0;
        if (tile < 0 || tile >= c_num_tiles * c_num_tiles) continue;
        m.pos = Tile_coord(tile % c_num_tiles, tile / c_num_tiles, 0);
        m.id = ++next_id;
    }
}

void set_parked(Barge_object* b, bool parked) {
    const int key = vehicle_key(b->fp_driver());
    for (auto& m : moorings) if (m.key == key) {
        m.id = parked ? ++next_id : 0;
        if (parked) {
            m.pos = b->get_center();
            EM_ASM({ Module.fpVehicleParked?.($0,$1,$2); }, key,m.pos.tx,m.pos.ty);
        }
        return;
    }
}

const Mooring* mooring(Game_window* window, unsigned id) {
    for (const auto& m : moorings)
        if (id && m.id == id && has_title(window,m.key)) return &m;
    return nullptr;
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
    // Each player's own followers board with them, including when they
    // arrive by moongate on a carpet that is already in flight.
    Actor* party[EXULT_PARTY_MAX];
    const int count = followers(window,a,party);
    for (int i = 0; i < count; ++i) {
        auto* npc = party[i];
        if (!live_player(npc) || npc->get_schedule_type() == Schedule::wait
            || (!gate && (npc->get_map() != a->get_map() || npc->distance(a)>12))) continue;
        npc->set_action(nullptr);
        auto seat = b->fp_seat(i+1);
        if (seat.tx < 0) seat = b->fp_seat(0);
        if (seat.tx >= 0) npc->move(seat,b->get_map_num());
    }
    b->gather();
    c.riders[slot] = identify(a);
    return 1;
}

void record_riders(Game_window* window, Crew& c, Barge_object* b) {
    set_parked(b,false);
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
    if (!has_title(window,vehicle_key(control))) return -6;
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
    set_parked(b,true);
    b->fp_save_rider(false);
    if (window->get_moving_barge() == b) window->set_moving_barge(nullptr);
    if (c.riders[0]) desired = walking = {};
    for (int i=1;i<4;++i) if (c.riders[i]) guests[i].heading = -1;
    c = {};
    return 1;
}

// Resolve the host's marker against the actual world at arrival. Opening a
// map never loads distant regions, and clients cannot specify a landing tile.
int recover_vehicle(Game_window* window, int slot, unsigned id) {
    const auto* m = mooring(window,id);
    auto* map = window->get_map();
    if (!m || map->get_num() != 0) return -1;
    load_guest_area(map,m->pos);
    Game_object_vector nearby;
    Game_object::find_nearby(nearby,m->pos,961,22,0x10);
    for (auto* obj : nearby) {
        auto* b = obj->as_barge();
        if (!b || crew_of(b) || window->get_moving_barge() == b || b->get_lift()
            || !Barge_object::fp_find(b) || vehicle_key(b->fp_driver()) != m->key
            || b->get_center().distance_2d(m->pos) > 1) continue;
        if (changing_altitude(b) || b->fp_seat(0).tx < 0) return -3;
        auto* c = reserve_craft(b,slot);
        if (!c) return -2;
        // A blocked plank must never strand a traveller on the other side.
        if (!b->fp_start()) { *c = {}; return -3; }
        const int result = take_seat(window,*c,slot,true);
        if (result != 1) {
            park_vehicle(window,*c);
            return result;
        }
        record_riders(window,*c,b);
        return 1;
    }
    return -1;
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
    if (slot) regroup_followers(window,a);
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
    if (cmd.verb == GiveCompanion) return give_companion(window,slot,a,cmd);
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
    index_vehicles();
    auto* host = window->get_main_actor();
    // An existing single-player voyage can become a shared game.
    if (u7_fp_cooperative() && !rider(0)) {
        auto* b = sailing_ship(window,host);
        if (b && b->fp_driver() && !changing_altitude(b) && !crew_of(b)) {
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
                if (b->fp_return(c.origin)) {
                    set_parked(b,true);
                    b->fp_save_rider(false);
                    c = {};
                }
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

void append_vehicles(Game_window* window) {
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
    for (const auto& m : moorings) {
        if (!m.id || !has_title(window,m.key)) continue;
        state += first ? ",\"vehicles\":[" : ",";
        first = false;
        state += "{\"kind\":\"";
        state += m.key == 840 ? "carpet" : m.key == 28 || m.key == 29 ? "cart" : "ship";
        state += '"';
        field("quality",m.key == 840 ? 0 : m.key);
        field("id",m.id);
        field("x",m.pos.tx);
        field("y",m.pos.ty);
        state += ",\"z\":0,\"map\":0,\"parked\":1,\"pilot\":-1,\"crew\":[]}";
    }
    if (!first) state += ']';
}
