/**
 ** Party.h - Manage the party.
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

#ifndef INCL_PARTY_H
#define INCL_PARTY_H 1

#include "singles.h"
#include "tiles.h"

#include <array>
#include <cstddef>
#include <map>
#include <memory>
#include <utility>
#include <vector>

class Actor;
class Game_object;

#define EXULT_PARTY_MAX 8

/*
 *  Manage the party.
 */
class Party_manager : public Game_singletons {
	// NPC #'s of party members.
	std::array<int, EXULT_PARTY_MAX> party;
	// # of NPC's in party.
	size_t party_count;
	// NPC #'s of dead party members.
	std::array<int, 16> dead_party;
	// # of dead NPC's in party.
	size_t dead_party_count;
	// NPC's able to walk with Avatar.
	std::array<Actor*, EXULT_PARTY_MAX> valid;
	// # of valid NPC's in party.
	size_t validcnt;
	// NPC numbers survive saves and roster changes, unlike party positions.
	std::map<int, int> companion_leaders;
#ifdef U7_FIRST_PERSON
	// Temporary players have no NPC number. Track the actual actor, never
	// a reusable connection slot, and leave the saved leader as the host.
	std::map<int, std::weak_ptr<Game_object>> guest_leaders;
#endif
	// Per member: Avatar steps in a row spent out of touch with the leader.
	std::array<unsigned char, EXULT_PARTY_MAX> lag{};
	void record_leader(int number, Actor* avatar);
	// Formation-walking:
	void move_followers(Actor* npc, int vindex, int dir);
	int  step(Actor* npc, Actor* leader, int dir, const Tile_coord& dest);
	void check_lag(Actor* npc, Actor* leader, bool failed);

public:
	Party_manager();

	void set_count(int n) {    // For initializing from file.
		party_count = n;
	}

	void set_member(int i, int npcnum) {
		party[i] = npcnum;
	}

	int get_count() const {    // Get # party members.
		return party_count;
	}

	int get_member(int i) const {    // Get npc# of i'th party member.
		return party[i];
	}

	int get_dead_count() const {    // Same for dead party members.
		return dead_party_count;
	}

	int get_dead_member(int i) const {
		return dead_party[i];
	}

	// Add/remove party member.
	bool add_to_party(Actor* npc);
	bool remove_from_party(Actor* npc);
	int  in_dead_party(Actor* npc) const;
	bool add_to_dead_party(Actor* npc);
	bool remove_from_dead_party(Actor* npc);
	// Update status of NPC that died or
	//   was resurrected.
	void update_party_status(Actor* npc);
	void link_party();    // Set party's id's.
	Actor* leader_for(const Actor* companion) const;
	bool follows_avatar(const Actor* companion, const Actor* avatar) const;
	bool assign_leader(Actor* companion, Actor* avatar);
	Actor* get_leader(const Actor* companion) const { return leader_for(companion); }
	bool follows(const Actor* companion, const Actor* avatar) const {
		return follows_avatar(companion, avatar);
	}
	bool set_leader(Actor* companion, Actor* avatar) {
		return assign_leader(companion, avatar);
	}
	std::vector<std::pair<int, int>> get_leader_assignments() const;
	void restore_leader(int member_npc, int leader_npc);
	void clear_online_state();
	int group_count(const Actor* avatar) const;
	// Formation-walking:
	void get_followers(int dir, Actor* avatar = nullptr);

	// Keeping up with the leader (see Follow_avatar_schedule):
	// Place among the members following the same leader (0 = first).
	static int follow_rank(const Actor* npc);
	// Should companion 'npc' make way for 'other'?  (His leader, or a
	// companion ahead of him following the same leader.)
	bool yields_to(const Actor* npc, const Actor* other) const;
	// Who of the party (an Avatar included) stands on 'tile', but 'except'?
	static Actor* member_at(const Actor* except, const Tile_coord& tile);
	// Can 'npc' walk the straight line?  Companions in the way don't count.
	static bool walk_line_clear(
			Actor* npc, Tile_coord from, const Tile_coord& goal, int maxdist);
};

#endif
