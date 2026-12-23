/*
 *  party_trail.h: the Avatar's recent footsteps, for companions to retrace.
 *
 *  Formation and straight-line following are greedy: a companion heads for
 *  the Avatar and stops at the first fence, wall or doorway in between.
 *  The Avatar, however, has just walked a route that is known to be open.
 *  This header records that route and lets a lost companion rejoin it:
 *
 *    Party_trail        ring of the Avatar's last tiles, numbered in order
 *    line_clear()       can the straight line between two tiles be walked?
 *    find_join()        cheapest crumb a companion can walk straight to
 *    Trail_pathfinder   PathFinder that walks to that crumb, then follows
 *                       the (still growing) trail and stops a few crumbs
 *                       behind the Avatar
 *
 *  Nothing here touches engine state; collision questions are asked through
 *  callables.  The compiled regression tests include this file unchanged.
 */

#ifndef PARTY_TRAIL_H
#define PARTY_TRAIL_H

#include "PathFinder.h"
#include "Zombie.h"
#include "tiles.h"

#include <array>
#include <cstdint>
#include <memory>
#include <utility>

class Party_trail {
public:
	using Seq = std::uint32_t;

	// Crumbs kept.  At one crumb per tile this is about three screens.
	constexpr static int capacity = 128;
	// Farthest a companion leaves the trail to reach it, in tiles.
	constexpr static int max_reach = 20;
	// Straight lines tried by one find_join() call.
	constexpr static int max_probes = 16;
	// Stepping back onto one of this many latest crumbs cuts the trail back
	// to it instead of adding to it.
	constexpr static int backtrack = 16;

	enum class Join {
		none,       // No crumb can be reached in a straight line.
		arrived,    // Already close enough, along an open route.
		found       // Walk to 'join', then follow the trail.
	};

private:
	std::array<Tile_coord, capacity> crumbs;
	Seq first = 0;    // Sequence number of the oldest crumb kept.
	Seq next  = 0;    // Sequence number the next crumb will get.

	static int abs_int(int v) {
		return v < 0 ? -v : v;
	}

public:
	bool empty() const {
		return first == next;
	}

	int size() const {
		return static_cast<int>(next - first);
	}

	Seq oldest() const {
		return first;
	}

	Seq newest() const {    // Only meaningful if not empty.
		return next - 1;
	}

	bool has(Seq seq) const {
		return seq - first < next - first;
	}

	const Tile_coord& at(Seq seq) const {
		return crumbs[seq % capacity];
	}

	// Forget everything.  Numbers go on from where they were, so a walker
	// holding an old one finds it gone rather than pointing elsewhere.
	void clear() {
		first = next;
	}

	// One step, as far as walking is concerned?
	static bool adjacent(const Tile_coord& a, const Tile_coord& b) {
		return a.distance_2d(b) <= 1 && abs_int(a.tz - b.tz) <= 1;
	}

	// Note where the Avatar now stands.
	//
	// Anything but a single step (teleport, ladder, barge) starts a new
	// trail: the old one no longer leads here.
	//
	// Stepping back onto a recent crumb cuts the trail back to that crumb.
	// An Avatar pacing to and fro, or dithering in a doorway, would
	// otherwise fill the ring with two tiles and push out the crumbs that
	// lead to where the companions are.  Only recent crumbs are looked at,
	// so a long way round stays on record for whoever is still walking it.
	// A cut hands numbers out again; walkers therefore check that the crumb
	// they hold is where they expect it (see Trail_pathfinder).
	void record(const Tile_coord& tile) {
		if (!empty()) {
			const Tile_coord& last = at(newest());
			if (last == tile) {
				return;
			}
			if (!adjacent(last, tile)) {
				clear();
			} else {
				const int look = size() < backtrack ? size() : backtrack;
				for (int back = 2; back <= look; ++back) {
					if (at(next - back) == tile) {
						next -= back - 1;
						return;
					}
				}
			}
		}
		crumbs[next % capacity] = tile;
		++next;
		if (size() > capacity) {
			++first;
		}
	}

	/*
	 *  Can the straight line from 'from' to 'goal' be walked, goal included?
	 *
	 *  'step_open(Tile_coord& from, Tile_coord& to)' answers for one step
	 *  and may correct to.tz to the lift actually reached.  It is expected
	 *  to let the Avatar and companions pass for open: the goal is usually
	 *  where one of them stands.  A door shut on a crumb does not pass.
	 */
	template <class Step>
	static bool line_clear(
			Tile_coord from, const Tile_coord& goal, int maxdist,
			Step&& step_open) {
		if (from.distance_2d(goal) > maxdist) {
			return false;
		}
		Zombie line;
		if (line.NewPath(from, goal, nullptr)) {
			Tile_coord tile;
			bool       done = false;
			while (line.GetNextStep(tile, done)) {
				tile.tz = from.tz;    // Walk from the lift we are on.
				if (!step_open(from, tile)) {
					return false;
				}
				from = tile;
				if (done) {
					break;
				}
			}
		}
		// One lift is a step; more is a wall, a roof or a cliff.
		return abs_int(from.tz - goal.tz) <= 1;
	}

	/*
	 *  Pick the crumb to rejoin at: the one with the shortest total walk
	 *  (tiles to reach it, plus trail from there to the Avatar) that can
	 *  be walked to in a straight line.
	 *
	 *  'near_enough' is the total walk at which the companion counts as
	 *  being with the Avatar already: its stopping gap, plus room for the
	 *  rest of the party to stand in line ahead of it.
	 *  'clear(from, to)' says if a straight line can be walked.
	 */
	template <class Clear>
	Join find_join(
			const Tile_coord& pos, int near_enough, Clear&& clear,
			Seq& join) const {
		if (empty()) {
			return Join::none;
		}
		const int count = size();
		// Crumbs still to walk from each crumb to the Avatar, cutting
		// across wherever the trail comes back beside itself.  Counting
		// every crumb would make a spot before a detour of the Avatar's
		// look farther than it is.
		std::array<int, capacity> togo{};
		for (int i = count - 2; i >= 0; --i) {
			togo[i] = togo[i + 1] + 1;
			for (int j = i + 2; j < count; ++j) {
				if (togo[j] + 1 < togo[i]
					&& adjacent(at(first + i), at(first + j))) {
					togo[i] = togo[j] + 1;
				}
			}
		}
		std::array<bool, capacity> skip{};
		for (int probe = 0; probe < max_probes; ++probe) {
			int best      = -1;
			int best_cost = 0;
			for (int i = 0; i < count; ++i) {
				if (skip[i]) {
					continue;
				}
				const Seq seq   = first + i;
				const int reach = pos.distance(at(seq));
				if (reach > max_reach) {
					skip[i] = true;
					continue;
				}
				const int cost = reach + togo[i];
				// On a tie take the newer crumb: less trail to walk.
				if (best < 0 || cost <= best_cost) {
					best      = i;
					best_cost = cost;
				}
			}
			if (best < 0) {
				break;
			}
			const Seq seq = first + best;
			if (clear(pos, at(seq))) {
				join = seq;
				return best_cost <= near_enough ? Join::arrived : Join::found;
			}
			// What hides a distant crumb most likely hides its neighbours
			// too: their lines from here are almost the same.  Nearby ones
			// are each worth a look (and cheap).
			skip[best]        = true;
			const int reach   = pos.distance(at(seq));
			const int similar = reach >= 8 ? 2 : reach >= 4 ? 1 : 0;
			for (int i = best - similar; i <= best + similar; ++i) {
				if (i >= 0 && i < count) {
					skip[i] = true;
				}
			}
		}
		return Join::none;
	}

	/*
	 *  The crumbs nearest to 'pos', nearest first, for a short search when
	 *  none is in plain sight.  Picks are kept apart along the trail so
	 *  that they are different places.
	 *
	 *  Output: Number of sequence numbers stored in 'out'.
	 */
	int nearest(const Tile_coord& pos, Seq* out, int max) const {
		const int spacing = 8;
		int       found   = 0;
		while (found < max) {
			int best       = -1;
			int best_reach = 0;
			for (int i = 0; i < size(); ++i) {
				const Seq seq   = first + i;
				const int reach = pos.distance(at(seq));
				if (reach > max_reach) {
					continue;
				}
				bool near_pick = false;
				for (int j = 0; j < found; ++j) {
					const int apart = static_cast<int>(seq - out[j]);
					near_pick       = near_pick || abs_int(apart) < spacing;
				}
				if (!near_pick && (best < 0 || reach <= best_reach)) {
					best       = i;
					best_reach = reach;
				}
			}
			if (best < 0) {
				break;
			}
			out[found++] = first + best;
		}
		return found;
	}
};

/*
 *  Walk to a crumb, then along the trail until 'gap' crumbs behind the
 *  Avatar.  The trail is read live, so the walk goes on while the Avatar
 *  does.
 *
 *  'Walker' stands for the companion:
 *      Tile_coord where() const;        Where it really is now.
 *      bool open(const Tile_coord& from, Tile_coord& to) const;
 *                                       Could it take this one step?
 *
 *  Path_walking_actor_action reuses its pathfinder when told to walk
 *  somewhere else (Actor::walk_to_tile).  NewPath() then turns this into a
 *  plain straight-line walker, which is what that caller expects.
 */
template <class Walker>
class Trail_pathfinder : public PathFinder {
	const Party_trail*          trail;
	Walker                      walker;
	std::unique_ptr<PathFinder> lead;         // Gets us onto the trail.
	Party_trail::Seq            join;         // Crumb where 'lead' ends,
	Tile_coord                  join_tile;    // and the tile it was then.
	Party_trail::Seq            want;         // Next crumb to walk to.
	int                         gap;

	int behind_avatar(Party_trail::Seq seq) const {
		return static_cast<int>(trail->newest() - seq);
	}

	// Steps left: what remains of the lead-in, then the trail from the
	// crumb we are on (or are heading for) to 'gap' short of the Avatar.
	int steps_left() const {
		if (!trail->has(want - 1)) {
			return 0;
		}
		const int lead_in = lead ? lead->get_num_steps() : 0;
		const int steps   = lead_in + behind_avatar(want - 1) - gap;
		return steps > 0 ? steps : 0;
	}

public:
	Trail_pathfinder(
			const Party_trail& t, Walker w, Party_trail::Seq join_at,
			int stop_gap, std::unique_ptr<PathFinder> lead_in)
			: trail(&t), walker(std::move(w)), lead(std::move(lead_in)),
			  join(join_at), want(join_at + 1), gap(stop_gap) {
		src       = walker.where();
		dest      = t.empty() ? src : t.at(t.newest());
		join_tile = t.has(join_at) ? t.at(join_at) : src;
	}

	bool NewPath(
			const Tile_coord& s, const Tile_coord& d,
			const Pathfinder_client* client) override {
		trail = nullptr;    // No longer following the Avatar's steps.
		lead  = std::make_unique<Zombie>();
		src   = s;
		dest  = d;
		return lead->NewPath(s, d, client);
	}

	bool GetNextStep(Tile_coord& n, bool& done) override {
		// The trail is live, so the last step is not known in advance:
		// leave 'done' clear and report the end by returning false.
		done = false;
		if (!trail) {    // Plain walker (see NewPath).
			return lead && lead->GetNextStep(n, done);
		}
		if (trail->empty()) {
			return false;    // Avatar teleported: nothing to follow.
		}
		dest = trail->at(trail->newest());
		if (lead) {
			if (!trail->has(join) || trail->at(join) != join_tile) {
				return false;    // Our crumb is gone: plan again.
			}
			// Near enough already?  (Joining right behind the Avatar.)
			if (steps_left() <= 0) {
				return false;
			}
			bool lead_done = false;
			if (lead->GetNextStep(n, lead_done)) {
				if (lead_done) {
					lead.reset();
				}
				return true;
			}
			lead.reset();
		}
		if (!trail->has(want) || behind_avatar(want) < gap) {
			return false;    // Caught up, or the trail moved on without us.
		}
		const Tile_coord       here  = walker.where();
		const Party_trail::Seq limit = trail->newest() - gap;
		Party_trail::Seq       pick  = want;
		bool ok = Party_trail::adjacent(here, trail->at(want));
		// Where the Avatar doubled back, cut across: take the newest crumb
		// that is one open step from here.
		for (Party_trail::Seq seq = limit; seq != want; --seq) {
			Tile_coord to = trail->at(seq);
			if (Party_trail::adjacent(here, to) && walker.open(here, to)) {
				pick = seq;
				ok   = true;
				break;
			}
		}
		if (!ok) {
			return false;    // Pushed off the trail: plan again.
		}
		n    = trail->at(pick);
		want = pick + 1;
		return true;
	}

	bool following_smart_path() override {
		return trail != nullptr;
	}

	int get_num_steps() override {
		if (!trail) {
			return lead ? lead->get_num_steps() : 0;
		}
		return trail->empty() ? 0 : steps_left();
	}
};

#endif
