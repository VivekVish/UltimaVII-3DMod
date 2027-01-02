/**
 ** Party.cc - Manage the party.
 **
 ** Written: 4/8/02 - JSF
 **/
/*  Copyright (C) 2002-2022  The Exult Team
 *
 *  This program is free software; you can redistribute it and/or modify
 *  it under the terms of the GNU General Public License as published by
 *  the Free Software Foundation; either version 2 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU General Public License for more details.
 *
 *  You should have received a copy of the GNU General Public License
 *  along with this program; if not, write to the Free Software
 *  Foundation, Inc., 59 Temple Place - Suite 330, Boston, MA 02111-1307, USA.
 */

#ifdef HAVE_CONFIG_H
#	include <config.h>
#endif

#include "party.h"

#include "Face_stats.h"
#include "ShortcutBar_gump.h"
#include "Zombie.h"
#include "actors.h"
#include "dir.h"
#include "exult.h"
#include "frameseq.h"
#include "gamewin.h"
#include "ignore_unused_variable_warning.h"
#include "schedule.h"

#include <cstdlib>
#include <cstring>
#include <iostream>
#include <string>

using std::cout;
using std::endl;

/*
 *  Create.
 */

Party_manager::Party_manager()
		: party{}, party_count(0), dead_party{}, dead_party_count(0), valid{},
		  validcnt(0) {}

#ifdef U7_FIRST_PERSON
extern void u7_fp_cancel_follower_return(int npc);

static bool guest_avatar(const Actor* actor) {
	if (actor && actor->get_npc_num() < 0) {
		for (int slot = 1; slot <= 3; ++slot) {
			if (u7_fp_guest_actor(slot) == actor) return true;
		}
	}
	return false;
}
#endif

Actor* Party_manager::leader_for(const Actor* companion) const {
	if (!companion) {
		return nullptr;
	}
#ifdef U7_FIRST_PERSON
	if (const auto it = guest_leaders.find(companion->get_npc_num()); it != guest_leaders.end()) {
		auto owner = it->second.lock();
		if (owner && guest_avatar(owner->as_actor())) return owner->as_actor();
	}
#endif
	const auto found = companion_leaders.find(companion->get_npc_num());
	const int number = found == companion_leaders.end() ? 0 : found->second;
	Actor* leader = gwin->get_npc(number);
	if (!leader || gwin->get_online_slot(leader) < 0) {
		leader = gwin->get_npc(0);
	}
	return leader;
}

bool Party_manager::follows_avatar(
		const Actor* companion, const Actor* avatar) const {
	return companion && avatar && leader_for(companion) == avatar;
}

void Party_manager::record_leader(int number, Actor* avatar) {
	// Unnumbered session actors cannot be written to online.dat.
	companion_leaders[number] = avatar && avatar->get_npc_num() >= 0 ? avatar->get_npc_num() : 0;
#ifdef U7_FIRST_PERSON
	u7_fp_cancel_follower_return(number);
	if (guest_avatar(avatar)) {
		guest_leaders[number] = avatar->weak_from_this();
	} else {
		guest_leaders.erase(number);
	}
#endif
}

bool Party_manager::assign_leader(Actor* companion, Actor* avatar) {
	bool valid_leader = gwin->get_online_slot(avatar) >= 0;
#ifdef U7_FIRST_PERSON
	valid_leader = valid_leader || guest_avatar(avatar);
#endif
	if (!companion || !valid_leader || companion->get_npc_num() <= 0
		|| gwin->get_online_slot(companion) >= 0
		|| (companion->get_party_id() < 0 && in_dead_party(companion) < 0)) {
		return false;
	}
	record_leader(companion->get_npc_num(), avatar);
	const int id = companion->get_party_id();
	if (id >= 0 && id < EXULT_PARTY_MAX) {
		lag[id] = 0;
	}
	// Drop the route to the old leader before following the new one.
	companion->set_action(nullptr);
	if (!companion->is_dead()) {
		companion->set_schedule_type(Schedule::follow_avatar);
		companion->start(gwin->get_std_delay());
	}
	return true;
}

std::vector<std::pair<int, int>> Party_manager::get_leader_assignments() const {
	return {companion_leaders.begin(), companion_leaders.end()};
}

void Party_manager::restore_leader(int member_npc, int leader_npc) {
	if (member_npc > 0 && leader_npc >= 0) {
		companion_leaders[member_npc] = leader_npc;
	}
}

void Party_manager::clear_online_state() {
	companion_leaders.clear();
#ifdef U7_FIRST_PERSON
	guest_leaders.clear();
#endif
	lag.fill(0);
}

int Party_manager::group_count(const Actor* avatar) const {
	int count = 0;
	for (int i = 0; i < get_count(); ++i) {
		if (follows_avatar(gwin->get_npc(get_member(i)), avatar)) {
			++count;
		}
	}
	return count;
}

/*
 *  Add NPC to party.
 *
 *  Output: false if no room or already a member.
 */

bool Party_manager::add_to_party(Actor* npc    // (Should not be the Avatar.)
) {
	const size_t maxparty = party.size();
	if (!npc || party_count == maxparty || npc->is_in_party()) {
		return false;
	}
#ifdef U7_FIRST_PERSON
	if (npc->get_flag(Obj_flags::defended_child)) {
		return false;
	}
#endif
	// Resurrection retains the previous leader; a new invitation belongs to
	// the Avatar whose conversation is executing.
	const bool resurrecting = in_dead_party(npc) >= 0;
	remove_from_dead_party(npc);
	if (!resurrecting || companion_leaders.count(npc->get_npc_num()) == 0) {
		record_leader(npc->get_npc_num(), gwin->get_main_actor());
	}
	npc->set_alignment(Actor::good);
	npc->set_party_id(party_count);
	npc->set_flag(Obj_flags::in_party);
	// We can take items.
	npc->set_flag_recursively(Obj_flags::okay_to_take);
	party[party_count++] = npc->get_npc_num();
	if (g_shortcutBar) {
		g_shortcutBar->set_changed();
	}
	Face_stats::UpdateButtons();
	return true;
}

/*
 *  Remove party member.
 *
 *  Output: false if not found.
 */

bool Party_manager::remove_from_party(Actor* npc) {
	if (!npc) {
		return false;
	}
	const int id = npc->get_party_id();
	if (id == -1) {    // Not in party?
		return false;
	}
	const int npc_num = npc->get_npc_num();
	if (party[id] != npc_num) {
		cout << "Party mismatch!!" << endl;
		return false;
	}
#ifdef U7_FIRST_PERSON
	u7_fp_cancel_follower_return(npc_num);
#endif
	// Shift the rest down.
	for (size_t i = id + 1; i < party_count; i++) {
		Actor* npc2 = gwin->get_npc(party[i]);
		if (npc2) {
			npc2->set_party_id(i - 1);
		}
		party[i - 1] = party[i];
	}
	npc->clear_flag(Obj_flags::in_party);
	party_count--;
	party[party_count] = 0;
	npc->set_party_id(-1);
	if (g_shortcutBar) {
		g_shortcutBar->set_changed();
	}
	Face_stats::UpdateButtons();
	return true;
}

/*
 *  Find index of NPC in dead party list.
 *
 *  Output: Index, or -1 if not found.
 */

int Party_manager::in_dead_party(Actor* npc) const {
	const int num = npc->get_npc_num();
	for (size_t i = 0; i < dead_party_count; i++) {
		if (dead_party[i] == num) {
			return i;
		}
	}
	return -1;
}

/*
 *  Add NPC to dead party list.
 *
 *  Output: false if no room or already a member.
 */

bool Party_manager::add_to_dead_party(
		Actor* npc    // (Should not be the Avatar.)
) {
	const size_t maxparty = dead_party.size();
	if (!npc || dead_party_count == maxparty || in_dead_party(npc) >= 0) {
		return false;
	}
	dead_party[dead_party_count++] = npc->get_npc_num();
	return true;
}

/*
 *  Remove NPC from dead party list.
 *
 *  Output: false if not found.
 */

bool Party_manager::remove_from_dead_party(Actor* npc) {
	if (!npc) {
		return false;
	}
	const int id = in_dead_party(npc);    // Get index.
	if (id == -1) {                       // Not in list?
		return false;
	}
	// Shift the rest down.
	for (size_t i = id + 1; i < dead_party_count; i++) {
		dead_party[i - 1] = dead_party[i];
	}
	dead_party_count--;
	dead_party[dead_party_count] = 0;
	return true;
}

/*
 *  Update party status of an NPC that has died or been resurrected.
 */

void Party_manager::update_party_status(Actor* npc) {
	if (npc->is_dead()) {    // Dead?
		// Move party members to dead list.
		if (remove_from_party(npc)) {
			add_to_dead_party(npc);
		}
	} else {    // Alive.
		if (in_dead_party(npc) >= 0) {
			add_to_party(npc);
		}
	}
}

/*
 *  In case NPC's were read after usecode, set party members' id's, and
 *  move dead members into separate list.
 */

void Party_manager::link_party() {
	// avatar is a party member too
	gwin->get_main_actor()->set_flag(Obj_flags::in_party);
	// You own your own stuff.
	gwin->get_main_actor()->set_flag_recursively(Obj_flags::okay_to_take);
	const size_t tmp_party_count = party_count;
	party_count = dead_party_count = 0;
	// Now process them.
	for (size_t i = 0; i < tmp_party_count; i++) {
		if (party[i] <= 0) {    // Fix corruption.
			continue;
		}
		Actor* npc = gwin->get_npc(party[i]);
		// Shouldn't happen!
		if (!npc) {
			continue;    // Skip bad entry.
		}
		int oldid = npc->get_party_id();
		// But this has happened:
		if (oldid >= 0 && static_cast<unsigned int>(oldid) < party_count) {
			continue;    // Skip bad entry.
		}
		const int npc_num = npc->get_npc_num();
		if (npc->is_dead()) {    // Put dead in special list.
			npc->set_party_id(-1);
			// Legacy saves can still mark a dead living-slot member in_party.
			// Match ordinary death removal, so a later resurrection can rejoin.
			npc->clear_flag(Obj_flags::in_party);
			if (dead_party_count >= dead_party.size()) {
				continue;
			}
			dead_party[dead_party_count++] = npc_num;
			continue;
		}
		npc->set_party_id(party_count);
		party[party_count++] = npc_num;
		// ++++This messes up places where they should wait, and should be
		// unnecessary.
		//		npc->set_schedule_type(Schedule::follow_avatar);
		// We can use all his/her items.
		npc->set_flag_recursively(Obj_flags::okay_to_take);
		npc->set_flag(Obj_flags::in_party);
	}
}

/*
 *  For each party member, this array has the party ID's (or -1) of the
 *  two member's followers, arrayed as follows:
 *          A
 *             0 1
 *            2 3 4
 *           7 5 6 8
 */
static const int followers[EXULT_PARTY_MAX + 1][2] = {
		{ 0,  1}, // These follow Avatar (ID = -1).
		{ 2,  3}, // Follow 0.
		{-1,  4}, // Follow 1.
		{ 7, -1}, // Follow 2.
		{ 5,  6}, // Follow 3.
		{-1,  8}, // Follow 4.
		{-1, -1},
        {-1, -1},
        {-1, -1}
};

/*
 *  Offsets for the follower, depending on direction (0-3, with
 *  0 = North, 1 = East, 2 = South, 3 = West).
 */
static const int left_offsets[4][2] = {
		// Follower is behind and to left.
		{-2,  2}, // North.
		{-2, -2}, // East.
		{ 2, -2}, // South.
		{ 2,  2}
};     // West.
static const int right_offsets[4][2] = {
		// Follower is behind and to right.
		{ 2,  2}, // North.
		{-2,  2}, // East.
		{-2, -2}, // South.
		{ 2, -2}
};    // West.

/*
 *  This should be called each time the Avatar takes a step while under
 *  control of the user.
 */

void Party_manager::get_followers(
		int dir,    // Direction (0-7) Avatar just stepped.
		Actor* avatar
) {
	if (!avatar) {
		avatar = gwin->get_main_actor();
	}
	validcnt = 0;    // Get party members to control.
	for (int i = 0; i < get_count(); i++) {
		Actor* npc = gwin->get_npc(get_member(i));
		if (!follows_avatar(npc, avatar) || npc->get_map() != avatar->get_map()) {
			continue;
		}
		if (!npc || npc->get_flag(Obj_flags::asleep)
			|| npc->get_flag(Obj_flags::paralyzed) || npc->is_dead()) {
			lag[i] = 0;
			continue;    // Not available.
		}
		const int sched = npc->get_schedule_type();
		// Skip if in combat or set to 'wait'.
		if (sched != Schedule::combat && sched != Schedule::wait &&
			// Loiter added for SI.
			sched != Schedule::loiter
			&& !npc->in_queue()) {    // Already walking?
			valid[validcnt++] = npc;
		} else {
			lag[i] = 0;    // Finding his own way, or not following.
		}
	}
	if (validcnt) {
		move_followers(avatar, -1, dir);
	}
}

/*
 *  To walk in formation, each party member will have one or two other
 *  party members who will follow him on each step.
 */

void Party_manager::move_followers(
		Actor* npc,       // Party member who just stepped.
		int    vindex,    // Index within 'valid' (-1 if Avatar).
		int    dir        // Direction (0-7) he stepped in.
) {
	// The table is in terms of places in 'valid', not party ID's.  They
	// differ whenever a member is left out (walking a path of his own,
	// waiting, asleep); going by ID then left the members behind him in
	// the formation without a leader, standing still.
	const Tile_coord pos  = npc->get_tile();
	const int        lnum = followers[1 + vindex][0];
	const int        rnum = followers[1 + vindex][1];
	if (lnum == -1 && rnum == -1) {
		return;    // Nothing to do.
	}
	const int dir4 = dir / 2;    // 0-3 now.
	Actor*    lnpc = (lnum == -1 || static_cast<unsigned>(lnum) >= validcnt)
							 ? nullptr
							 : valid[lnum];
	Actor*    rnpc = (rnum == -1 || static_cast<unsigned>(rnum) >= validcnt)
							 ? nullptr
							 : valid[rnum];
	int       ldir = -1;
	int       rdir = -1;
	// Have each take a step.
	if (lnpc) {
		ldir
				= step(lnpc, npc, dir,
					   pos
							   + Tile_coord(
									   left_offsets[dir4][0],
									   left_offsets[dir4][1], 0));
	}
	if (rnpc) {
		rdir
				= step(rnpc, npc, dir,
					   pos
							   + Tile_coord(
									   right_offsets[dir4][0],
									   right_offsets[dir4][1], 0));
	}
	if (ldir >= 0 && !lnpc->is_dead()) {
		move_followers(lnpc, lnum, ldir);
	}
	if (rdir >= 0 && !rnpc->is_dead()) {
		move_followers(rnpc, rnum, rdir);
	}
}

/*
 *  Get tile to step to, given destination tile (possibly more than 1
 *  step away), and the party's direction.
 */

inline Tile_coord Get_step_tile(
		const Tile_coord& pos,     // Current pos.
		const Tile_coord& dest,    // Desired dest.
		int               dir      // Dir. party is moving (0-7).
) {
	ignore_unused_variable_warning(dir);
	int dx = dest.tx - pos.tx;
	int dy = dest.ty - pos.ty;
	if (dx < -1) {
		dx = -1;    // Limit to 1 tile.
	} else if (dx > 1) {
		dx = 1;
	}
	if (dy < -1) {
		dy = -1;
	} else if (dy > 1) {
		dy = 1;
	}
	return pos + Tile_coord(dx, dy, 0);
}

/*
 *  Find the party member occupying a given tile, starting with a given
 *  party #.
 *  Note:   Maybe it should check a rectangle of tiles someday if we want
 *      to have NPC's bigger than 1 tile.
 */

static Actor* Find_member_blocking(
		Tile_coord pos,     // Position to check.
		int        first    // Party ID to start with.
) {
	Game_window*   gwin  = Game_window::get_instance();
	Party_manager* pman  = gwin->get_party_man();
	const int      count = pman->get_count();

	for (int i = first; i < count; i++) {
		Actor* npc = gwin->get_npc(pman->get_member(i));
		assert(npc != nullptr);
		pos.tz = npc->get_lift();    // Use NPC's, since it might be up/dn
		//   by a step.
		if (npc->blocks(pos)) {
			return npc;    // Found.
		}
	}
	return nullptr;
}

/*
 *  Get the direction from a tile to NPC's position.
 */

inline int Get_dir_from(Actor* npc, Tile_coord& from) {
	const Tile_coord pos = npc->get_tile();
	return Get_direction(from.ty - pos.ty, pos.tx - from.tx);
}

/*
 *  Is the straight path to the leader clear, and less than 5 tiles?
 */

inline bool Clear_to_leader(
		Actor* npc, Actor* leader,
		Tile_coord from    // Start from here.
) {
	const Tile_coord dest = leader->get_tile();
	int              dist = leader->distance(from);
	if (dist > 4) {
		return false;    // Too far.
	}
	while (--dist) {    // Check tiles up to there.
		const int  dir  = Get_dir_from(leader, from);
		Tile_coord next = from.get_neighbor(dir);
		if (npc->is_blocked(next, &from)) {
			Actor* bnpc = Find_member_blocking(next, 0);
			if (!bnpc) {
				return false;    // Blocked by non-party-member.
			}
			next.tz = bnpc->get_lift();
		}
		from = next;
	}
	const int difftz = from.tz - dest.tz;    // Check diff. in z-coords.
	return difftz * difftz <= 1;             // Can't be more than 2.
}

/*
 *  Get a notion of 'cost' for stepping to a particular tile.
 *
 *  Output: Currently, 10000 if blocked, or (dist)**2.
 */

const int max_cost = 10000;
#ifdef U7_FIRST_PERSON
extern bool u7_fp_avoid_field(Actor* follower, const Tile_coord& to);
#endif

static int Get_cost(
		Actor*     npc,                       // NPC to take the step.
		Actor*     leader,                    // NPC he's following.
		Tile_coord to,                        // Tile to step to.
		Actor**    find_blocking = nullptr    // Returns blocking party member.
) {
	int cost = 0;
	if (find_blocking) {
		*find_blocking = nullptr;
	}
	if (npc->is_blocked(to)) {    // (To.tz is updated.)
		// Can't go there.
		if (find_blocking) {
			// Find member we can swap with.
			*find_blocking = Find_member_blocking(to, 1 + npc->get_party_id());
			if (!*find_blocking) {
				return max_cost;
			}
			to.tz = (*find_blocking)->get_lift();
			cost += 1;    // Assess one point to swap.
		} else {
			return max_cost;
		}
	}
	const Tile_coord lpos   = leader->get_tile();
	const int        difftz = to.tz - lpos.tz;
#ifdef U7_FIRST_PERSON
	// Step out of formation to skirt a field. Keep the step available
	// if the only way out of a hazard is across another affected tile.
	if (u7_fp_avoid_field(npc, to)) cost += 128;
#endif
	const int    // Measure closeness.
			diffty
			= Tile_coord::delta(to.ty, lpos.ty);
	const int difftx = Tile_coord::delta(to.tx, lpos.tx);
	// Get dist**2 in x-y plane.
	const int xydist2 = diffty * diffty + difftx * difftx;
	cost += difftz * difftz + xydist2;
	if (xydist2 > 2) {    // More than 1 tile away?
		// Check 1 more tile towards leader.
		if (!Clear_to_leader(npc, leader, to)) {
			cost += 16;    // If blocked, try to avoid.
		}
	}
	return cost;
}

/*
 *  Take best step to follow the leader.
 *
 *  Output: True if a step taken.
 */

static bool Take_best_step(
		Actor* npc, Actor* leader,
		Tile_coord& pos,      // Current pos.
		int         frame,    // Frame to show.
		int         dir       // Direction we want to go.
) {
	static const int deltadir[] = {0, 1, 7, 2, 6, 3, 5};

	int        best_cost = max_cost + 8;
	Tile_coord best(-1, -1, -1);
	Actor*     best_in_way = nullptr;
	for (const int i : deltadir) {
		const int        diri = (dir + i) % 8;
		const Tile_coord to   = pos.get_neighbor(diri);
		Actor*           in_way;    // Fudge cost with diff. in dir.
		const int        cost = Get_cost(npc, leader, to, &in_way);
		if (cost < best_cost) {
			best_cost   = cost;
			best_in_way = in_way;
			best        = to;
		}
	}
	if (best_cost >= max_cost) {
		return false;
	}
	if (!best_in_way) {    // Nobody in way?
		return npc->step(best, frame);
	}
	best = best_in_way->get_tile();    // Swap positions.
	Game_object_shared npc_keep;
	Game_object_shared best_keep;
	npc->remove_this(&npc_keep);
	best_in_way->remove_this(&best_keep);
	npc->change_frame(frame);    // Appear to take a step.
	npc->move(best);
	best_in_way->move(pos);
	return true;
}

/*
 *  See if a step is reasonable.  This is the first test made.
 */

inline bool Is_step_okay(
		Actor*     npc,       // NPC to take the step.
		Actor*     leader,    // NPC he's following.
		Tile_coord to         // Tile to step to.
) {
	if (npc->is_pos_invalid()
		|| npc->is_blocked(to)) {    // (To.tz is updated.)
		return false;
	}
#ifdef U7_FIRST_PERSON
	if (u7_fp_avoid_field(npc, to)) return false;
#endif
	int difftz = to.tz - leader->get_lift();
	difftz *= difftz;    // Deltaz squared.
	if (difftz > 4) {    // More than 2?
		return false;    // We'll want to find best dir.
	}
	// How close in XY?
	const int dist = leader->distance(to);
	if (dist == 1) {
		return difftz <= 1;    // 1 tile away, so want dz <= 1.
	}
	return Clear_to_leader(npc, leader, to);    // Couldn't take a 2nd step.
}

/*
 *  Move one follower to its destination (if possible).
 *
 *  Output: Direction (0-7) moved (or given 'dir' if we don't move).
 */

int Party_manager::step(
		Actor*            npc,
		Actor*            leader,    // Who NPC is following.
		int               dir,       // Direction we're walking (0-7).
		const Tile_coord& dest       // Destination tile.
) {
	Tile_coord       pos = npc->get_tile();    // Current position.
	const Tile_coord to  = Get_step_tile(pos, dest, dir);
	if (to.tx == pos.tx && to.ty == pos.ty) {
		check_lag(npc, leader, false);
		return dir;    // Not moving.
	}
	// TEST:
	if (npc->in_queue() || npc->is_moving()) {
		cout << npc->get_name() << " shouldn't be stepping!" << endl;
	}
	Frames_sequence* frames     = npc->get_frames(dir);
	int&             step_index = npc->get_step_index();
	if (!step_index) {    // First time?  Init.
		step_index = frames->find_unrotated(npc->get_framenum());
	}
	// Get next (updates step_index).
	const int frame = frames->get_next(step_index);
	// Want dz<=1, dx<=2, dy<=2.
	if (Is_step_okay(npc, leader, to) && npc->step(to, frame))
		;
	// Could have died from stepping on
	//   something.
	else if (
			npc->is_dead()
			|| !Take_best_step(
					npc, leader, pos, frame, npc->get_direction(dest))) {
		// Failed to take a step.
		cout << npc->get_name() << " failed to take a step" << endl;
		frames->decrement(step_index);
		if (!npc->is_dead()) {
			check_lag(npc, leader, true);
		}
		return dir;
	}
	const int stepped = Get_dir_from(npc, pos);
	check_lag(npc, leader, false);
	return stepped;
}

/*
 *  Keeping up with the leader.
 *
 *  Stepping in formation is greedy: each member takes whichever single step
 *  brings him nearest his leader.  That is cheap and looks right in the
 *  open, but it cannot go round anything.  Follow_avatar_schedule::pursue
 *  does that (see schedule.cc); these helpers are shared with it.
 */

/*
 *  Members keep closer the earlier they stand in the party.
 */

int Party_manager::follow_rank(const Actor* npc) {
	Party_manager* pman   = Game_window::get_instance()->get_party_man();
	Actor*         avatar = pman->leader_for(npc);
	int            rank   = 0;
	for (int i = 0; i < pman->get_count(); ++i) {
		Actor* member
				= Game_window::get_instance()->get_npc(pman->get_member(i));
		if (member == npc) {
			break;
		}
		if (pman->follows_avatar(member, avatar)) {
			++rank;
		}
	}
	return rank;
}

/*
 *  A companion makes way for his leader, and for companions ahead of him
 *  following the same leader, even while walking; else he holds up his own
 *  leader in every doorway, and two companions can block each other for
 *  good.  The order is total, so nobody waits on anybody in a circle.
 */

bool Party_manager::yields_to(const Actor* npc, const Actor* other) const {
	Actor* leader = leader_for(npc);
	if (!leader || !other || other == npc) {
		return false;
	}
	if (other == leader) {
		return true;
	}
	return other->get_party_id() >= 0 && follows_avatar(other, leader)
		   && follow_rank(other) < follow_rank(npc);
}

/*
 *  Who of the party (Avatar included) stands on a tile, other than 'except'?
 */

Actor* Party_manager::member_at(const Actor* except, const Tile_coord& tile) {
	Game_window*   gwin  = Game_window::get_instance();
	Party_manager* pman  = gwin->get_party_man();
	const int      count = pman->get_count();
	for (int i = -4; i < count; i++) {
		Actor* member = i < 0 ? gwin->get_online_avatar(i + 4)
							  : gwin->get_npc(pman->get_member(i));
#ifdef U7_FIRST_PERSON
		if (!member && i < 0) member = u7_fp_guest_actor(i + 4);
#endif
		if (!member || member == except
			|| member->get_map() != except->get_map()) {
			continue;
		}
		Tile_coord spot = tile;    // He may be up or down a step.
		spot.tz         = member->get_lift();
		if (member->blocks(spot)) {
			return member;
		}
	}
	return nullptr;
}

/*
 *  Could 'npc' take the step 'from' to 'to'?  ('to.tz' is updated.)
 *  Companions and the Avatar do not count as obstacles: they step aside or
 *  swap places (Actor::move_aside).
 */

static bool Party_step_open(Actor* npc, Tile_coord& from, Tile_coord& to) {
	if (!npc->is_blocked(to, &from)) {
#ifdef U7_FIRST_PERSON
		if (u7_fp_avoid_field(npc, to)) return false;
#endif
		return true;
	}
	const Actor* in_way = Party_manager::member_at(npc, to);
	if (!in_way) {
		return false;
	}
	// He will make room, but only if where he stands is a step from here,
	// not a storey up or down.
	const int rise = in_way->get_lift() - from.tz;
	if (rise < -1 || rise > 1) {
		return false;
	}
	to.tz = in_way->get_lift();
	return true;
}

bool Party_manager::walk_line_clear(
		Actor* npc, Tile_coord from, const Tile_coord& goal, int maxdist) {
	if (from.distance_2d(goal) > maxdist) {
		return false;
	}
	Zombie line;
	if (line.NewPath(from, goal, nullptr)) {
		Tile_coord tile;
		bool       done = false;
		while (line.GetNextStep(tile, done)) {
			tile.tz = from.tz;    // Walk from the lift we are on.
			if (!Party_step_open(npc, from, tile)) {
				return false;
			}
			from = tile;
			if (done) {
				break;
			}
		}
	}
	// One lift is a step; more is a wall, a roof or a cliff.
	return std::abs(from.tz - goal.tz) <= 1;
}

/*
 *  Called for each member on each formation step: is he still with his
 *  leader?  'Failed' means he could not step at all.  After a few steps
 *  out of touch, stop nudging him at the obstacle and have his schedule
 *  find the way round.
 */

void Party_manager::check_lag(Actor* npc, Actor* leader, bool failed) {
	const int lag_reach = 8;    // Tiles.  Formation spacing is 2-3.
	const int lag_limit = 3;
	const int id        = npc->get_party_id();
	if (id < 0 || id >= EXULT_PARTY_MAX
		|| npc->get_schedule_type() != Schedule::follow_avatar) {
		return;    // Only those who are ours to send after the Avatar.
	}
	if (!failed
		&& walk_line_clear(
				npc, npc->get_tile(), leader->get_tile(), lag_reach)) {
		lag[id] = 0;
		return;
	}
	lag[id] += failed ? 2 : 1;
	if (lag[id] < lag_limit) {
		return;
	}
	lag[id] = 0;
	// Leave the formation: his schedule looks for a path once this step
	// has been shown (Follow_avatar_schedule::pursue).
	npc->set_action(nullptr);
	npc->start(gwin->get_std_delay(), gwin->get_std_delay() / 2);
	npc->set_frame_time(0);    // Waiting, not walking: may step aside.
}
