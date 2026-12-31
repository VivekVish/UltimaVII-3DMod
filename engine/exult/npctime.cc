/*
 *  Npctime.cc - Timed-even handlers for NPC's.
 *
 *  Copyright (C) 2000-2022  The Exult Team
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

#include "npctime.h"

#include "actors.h"
#include "game.h"
#include "gameclk.h"
#include "gamemap.h"
#include "gamewin.h"
#include "ignore_unused_variable_warning.h"
#include "items.h"
#include "schedule.h"

using std::rand;

extern bool god_mode;

/*
 *  Base class for keeping track of things like poison, protection, hunger.
 */
class Npc_timer : public Time_sensitive, public Game_singletons {
protected:
	Npc_timer_list* list;            // Where NPC stores ->this.
	uint32          get_minute();    // Get game minutes.
public:
	Npc_timer(Npc_timer_list* l, int start_delay = 0);
	~Npc_timer() override;
#ifdef U7_FIRST_PERSON
	bool fp_brief = false;
	void fp_shorten(unsigned duration, uint32& end) {
		// Use the original timer's handler, but wake it at the deadline.
		// The regular flag poll is ten seconds, longer than the whole effect.
		auto* queue = gwin->get_tqueue();
		queue->remove(this);
		end = Game::get_ticks() + duration;
		queue->add(end, this);
		fp_brief = true;
	}
	int fp_delay() const {
		if (!fp_brief) return 0;
		const auto delay = gwin->get_tqueue()->find_delay(this, Game::get_ticks());
		return delay > 0 ? static_cast<int>(delay) : 0;
	}
#endif
};

/*
 *  Handle starvation.
 */
class Npc_hunger_timer : public Npc_timer {
	uint32 last_time;    // Last game minute when penalized.
public:
	Npc_hunger_timer(Npc_timer_list* l) : Npc_timer(l, 5000) {
		last_time = get_minute();
	}

	// Handle events:
	void handle_event(unsigned long curtime, uintptr udata) override;
};

/*
 *  Handle poison.
 */
class Npc_poison_timer : public Npc_timer {
	uint32 end_time;    // Time when it wears off.
#ifdef U7_FIRST_PERSON
	bool party_exposure = false;
#endif
public:
	Npc_poison_timer(Npc_timer_list* l);
	// Handle events:
	void handle_event(unsigned long curtime, uintptr udata) override;
};

/*
 *  Handle sleep.
 */
class Npc_sleep_timer : public Npc_timer {
	friend class Npc_timer_list;
	uint32 end_time;    // Time when it wears off.
public:
	Npc_sleep_timer(Npc_timer_list* l) : Npc_timer(l) {
		// Lasts 5-10 seconds..
		end_time = Game::get_ticks() + 5000 + rand() % 5000;
	}

	// Handle events:
	void handle_event(unsigned long curtime, uintptr udata) override;
};

/*
 *  Invisibility timer.
 */
class Npc_invisibility_timer : public Npc_timer {
	uint32 end_time;    // Time when it wears off.
public:
	Npc_invisibility_timer(Npc_timer_list* l) : Npc_timer(l) {
		// Lasts 60-80 seconds..
		end_time = Game::get_ticks() + 60000 + rand() % 20000;
	}

	// Handle events:
	void handle_event(unsigned long curtime, uintptr udata) override;
};

/*
 *  Protection timer.
 */
class Npc_protection_timer : public Npc_timer {
	uint32 end_time;    // Time when it wears off.
public:
	Npc_protection_timer(Npc_timer_list* l) : Npc_timer(l) {
		// Lasts 60-80 seconds..
		end_time = Game::get_ticks() + 60000 + rand() % 20000;
	}

	// Handle events:
	void handle_event(unsigned long curtime, uintptr udata) override;
};

/*
 *  Handle bleeding.
 */
class Npc_bleed_timer : public Npc_timer {
	uint32 end_time;    // Time when it wears off.
public:
	Npc_bleed_timer(Npc_timer_list* l);
	// Handle events:
	void handle_event(unsigned long curtime, uintptr udata) override;
};

/*
 *  Timer for flags that don't need any other checks.
 */
class Npc_flag_timer : public Npc_timer {
	friend class Npc_timer_list;
	int    flag;        // Flag # in Obj_flags.
	uint32 end_time;    // Time when it wears off.
public:
	Npc_flag_timer(Npc_timer_list* l, int f) : Npc_timer(l), flag(f) {
		// Lasts 60-120 seconds..
		end_time = Game::get_ticks() + 60000 + rand() % 60000;
	}

	// Handle events:
	void handle_event(unsigned long curtime, uintptr udata) override;
};

Npc_timer_list::Npc_timer_list(Actor* n) : npc(n->weak_from_this()) {}

// Needs to be here because Npc_timer is an incomplete type in the header.
Npc_timer_list::~Npc_timer_list() = default;

#ifdef U7_FIRST_PERSON
// Only attack effects enter here. Scripted sleep, schedules, unconscious
// actors and the party's own spells continue through their normal timers.
void Npc_timer_list::fp_combat_effect(Actor* actor, int flag, unsigned duration) {
	if (!duration || actor->is_knocked_out()) {
		actor->set_flag(flag);
		return;
	}
	if (actor->get_flag(Obj_flags::paralyzed) || actor->get_flag(Obj_flags::asleep)
		|| (fp_respite_until && static_cast<int>(fp_respite_until - Game::get_ticks()) > 0)) {
		return;
	}
	actor->set_flag(flag); // Existing gear and innate resistance checks still apply.
	if (!actor->get_flag(flag)) return;
	if (flag == Obj_flags::asleep) {
		if (sleep) sleep->fp_shorten(duration, sleep->end_time);
	} else if (auto it = flags.find(flag); it != flags.end()) {
		it->second->fp_shorten(duration, it->second->end_time);
	}
}

int Npc_timer_list::fp_recovery_ms() const {
	if (sleep && sleep->fp_brief) return sleep->fp_delay();
	auto it = flags.find(Obj_flags::paralyzed);
	return it == flags.end() ? 0 : it->second->fp_delay();
}
#endif

void Npc_timer_list::stop_hunger() {
	hunger.reset();
}

void Npc_timer_list::stop_poison() {
	poison.reset();
}

void Npc_timer_list::stop_sleep() {
#ifdef U7_FIRST_PERSON
	if (sleep && sleep->fp_brief) fp_respite_until = Game::get_ticks() + 3500;
#endif
	sleep.reset();
}

void Npc_timer_list::stop_invisibility() {
	invisibility.reset();
}

void Npc_timer_list::stop_protection() {
	protection.reset();
}

void Npc_timer_list::stop_flag(int flag) {
	auto iter = flags.find(flag);
	if (iter != flags.end()) {
#ifdef U7_FIRST_PERSON
		if (iter->second->fp_brief) fp_respite_until = Game::get_ticks() + 3500;
#endif
		flags.erase(iter);
	}
}

void Npc_timer_list::stop_bleeding() {
	bleed.reset();
}

std::shared_ptr<Actor> Npc_timer_list::get_npc() const {
	std::shared_ptr<Actor> npc_shared
			= std::static_pointer_cast<Actor>(npc.lock());
	return npc_shared;
}

/*
 *  Start hunger (if not already there).
 */

void Npc_timer_list::start_hunger() {
	if (hunger == nullptr) {
		// Not already there?
		hunger = std::make_unique<Npc_hunger_timer>(this);
	}
}

/*
 *  Start poison.
 */

void Npc_timer_list::start_poison() {
	poison = std::make_unique<Npc_poison_timer>(this);
}

/*
 *  Start sleep.
 */

void Npc_timer_list::start_sleep() {
	sleep = std::make_unique<Npc_sleep_timer>(this);
}

/*
 *  Start invisibility.
 */

void Npc_timer_list::start_invisibility() {
	invisibility = std::make_unique<Npc_invisibility_timer>(this);
}

/*
 *  Start protection.
 */

void Npc_timer_list::start_protection() {
	protection = std::make_unique<Npc_protection_timer>(this);
}

void Npc_timer_list::start_flag(int flag) {
	flags[flag] = std::make_unique<Npc_flag_timer>(this, flag);
}

/*
 *  Start might.
 */

void Npc_timer_list::start_might() {
	start_flag(Obj_flags::might);
}

/*
 *  Start curse.
 */

void Npc_timer_list::start_curse() {
	start_flag(Obj_flags::cursed);
}

/*
 *  Start charm.
 */

void Npc_timer_list::start_charm() {
	start_flag(Obj_flags::charmed);
}

/*
 *  Start paralyze.
 */

void Npc_timer_list::start_paralyze() {
	start_flag(Obj_flags::paralyzed);
}

/*
 *  Start bleeding.
 */

void Npc_timer_list::start_bleeding() {
	bleed = std::make_unique<Npc_bleed_timer>(this);
}

/*
 *  Get game minute from start.
 */

uint32 Npc_timer::get_minute() {
	return 60 * gclock->get_total_hours() + gclock->get_minute();
}

/*
 *  Start timer.
 */

Npc_timer::Npc_timer(
		Npc_timer_list* l,
		int             start_delay    // Time in msecs. before starting.
		)
		: list(l) {
	gwin->get_tqueue()->add(Game::get_ticks() + start_delay, this);
}

/*
 *  Be sure we're no longer in the time queue.
 */

Npc_timer::~Npc_timer() {
	if (in_queue()) {
		Time_queue* tq = Game_window::get_instance()->get_tqueue();
		tq->remove(this);
	}
}

/*
 *  Time to penalize for hunger.
 */

void Npc_hunger_timer::handle_event(unsigned long curtime, uintptr udata) {
	ignore_unused_variable_warning(udata);
	Actor_shared npc = list->get_npc();
	if (!npc) {
		list->stop_hunger();
		return;
	}
	const int food = npc->get_property(static_cast<int>(Actor::food_level));
	// No longer a party member? or no longer hungry? or dead? Or (online)
	// waiting in the world for a player who is away: time stands still for
	// them, and the hourly check starts this again once they are back.
	if (!npc->is_in_party() || food > 9 || npc->is_dead()
		|| gwin->online_member_absent(npc.get())) {
		list->stop_hunger();
		return;
	}
	const uint32 minute = get_minute();
	// Once/minute.
	if (minute != last_time) {
		if (!npc->is_knocked_out()) {
			if ((rand() % 3) == 0) {
				npc->say_hunger_message();
			}
			if (food <= 0 && (rand() % 5) < 2) {
				npc->reduce_health(1, Weapon_data::starvation_damage);
			}
		}
		last_time = minute;
	}
	gwin->get_tqueue()->add(curtime + 5000, this);
}

/*
 *  Initialize poison timer.
 */

Npc_poison_timer::Npc_poison_timer(Npc_timer_list* l) : Npc_timer(l, 5000) {
#ifdef U7_FIRST_PERSON
	extern bool u7_fp_classic_mode();
	const auto actor = l->get_npc();
	party_exposure = actor && actor->is_in_party() && !u7_fp_classic_mode();
	if (party_exposure) {
		// A new exposure still restarts this clock. Keep a single
		// accidental step in the marsh to one short encounter.
		end_time = Game::get_ticks() + 25000 + rand() % 10001;
		return;
	}
#endif
	// Lasts 1-3 minutes.
	end_time = Game::get_ticks() + 60000 + rand() % 120000;
}

/*
 *  Time to penalize for poison, or see if it's worn off.
 */

void Npc_poison_timer::handle_event(unsigned long curtime, uintptr udata) {
	ignore_unused_variable_warning(udata);
	Actor_shared npc = list->get_npc();
	if (!npc) {
		list->stop_poison();
		return;
	}
	// Long enough? Or cured? Or dead?
	if (curtime >= end_time || !npc->get_flag(Obj_flags::poisoned)
		|| npc->is_dead()) {
		npc->clear_flag(Obj_flags::poisoned);
		list->stop_poison();
		return;
	}
	int penalty = rand() % 3;
#ifdef U7_FIRST_PERSON
	// Followers choose their own path through swamp tiles. Lingering
	// poison can leave them vulnerable, but cannot finish them off.
	// This does not affect direct hits, scripts, or the player.
	if (party_exposure && npc->is_in_party() && npc.get() != gwin->get_main_actor()) {
		const int hp = npc->get_property(Actor::health);
		if (penalty >= hp) penalty = hp > 1 ? hp - 1 : 0;
	}
#endif
	[[maybe_unused]] const int lost = npc->reduce_health(penalty, Weapon_data::poison_damage);
#ifdef U7_FIRST_PERSON
	// Lightning, starvation and freezing share the poison damage code.
	// Only this timer can identify the HP actually lost to poison.
	if (lost > 0 && npc->is_in_party()) {
		extern void u7_fp_poison_loss(Actor*, int);
		u7_fp_poison_loss(npc.get(), lost);
	}
#endif

	// Check again in 10-20 secs.
	auto next = curtime + 10000 + rand() % 10000;
#ifdef U7_FIRST_PERSON
	if (party_exposure && next > end_time) next = end_time;
#endif
	gwin->get_tqueue()->add(next, this);
}

/*
 *  Time to see if we should wake up.
 */

void Npc_sleep_timer::handle_event(unsigned long curtime, uintptr udata) {
	ignore_unused_variable_warning(udata);
	Actor_shared npc = list->get_npc();
	if (!npc) {
		list->stop_sleep();
		return;
	}
	if (npc->get_property(static_cast<int>(Actor::health)) <= 0) {
		if (npc->is_in_party()
			|| gmap->is_chunk_read(npc->get_cx(), npc->get_cy())) {
			// 1 in 6 every half minute = approx. 1 HP every 3 min.
			if (rand() % 6 == 0) {
				npc->mend_wounds(false);
			}
		} else {
			// If not nearby, and not in party, just set health and mana to
			// full.
			npc->set_property(
					static_cast<int>(Actor::health),
					npc->get_property(static_cast<int>(Actor::strength)));
			npc->set_property(
					static_cast<int>(Actor::mana),
					npc->get_property(static_cast<int>(Actor::magic)));
		}
	}
	// Don't wake up someone beaten into unconsciousness.
	// Long enough?  Or cured?
	if (npc->get_property(static_cast<int>(Actor::health)) >= 1
		&& (curtime >= end_time || !npc->get_flag(Obj_flags::asleep))) {
		// Avoid waking sleeping people.
		if (npc->get_schedule_type() == Schedule::sleep) {
			// This breaks Gorlab Swamp in SI/SS.
			// npc->clear_sleep();
		} else if (!npc->is_dead()) {
			// Don't wake the dead.
			npc->clear_flag(Obj_flags::asleep);
			const int frnum = npc->get_framenum();
			if ((frnum & 0xf) == Actor::sleep_frame &&
				// Slimes don't change.
				!npc->get_info().has_strange_movement()) {
				// Stand up.
				npc->change_frame(Actor::standing | (frnum & 0x30));
			}
		}
		list->stop_sleep();
		return;
	}
	// Check again every half a game minute.
	gwin->get_tqueue()->add(
			curtime + (ticks_per_minute * gwin->get_std_delay()) / 2, this);
}

/*
 *  Check for a given ring.
 */

inline bool Wearing_ring(
		Actor* actor,
		int    shnum,    // Ring shape to look for.
		int    frnum) {
	// See if wearing ring.
	auto is_this_ring = [&](Game_object* ring) {
		return ring != nullptr && ring->get_shapenum() == shnum
			   && ring->get_framenum() == frnum;
	};
	return is_this_ring(actor->get_readied(lfinger))
		   || is_this_ring(actor->get_readied(rfinger));
}

/*
 *  See if invisibility wore off.
 */

void Npc_invisibility_timer::handle_event(
		unsigned long curtime, uintptr udata) {
	ignore_unused_variable_warning(udata);
	Actor_shared npc = list->get_npc();
	if (!npc) {
		list->stop_invisibility();
		return;
	}
	// TODO: de-hard-code this. Works for SI and BG.
	if (Wearing_ring(npc.get(), 296, 0)) {
		// Wearing invisibility ring.
		// Don't need timer.
		list->stop_invisibility();
		return;
	}
	// Long enough?  Or cleared.
	if (curtime >= end_time || !npc->get_flag(Obj_flags::invisible)) {
		npc->clear_flag(Obj_flags::invisible);
		if (!npc->is_dead()) {
			gwin->add_dirty(npc.get());
		}
		list->stop_invisibility();
		return;
	}
	// Check again in 2 secs.
	gwin->get_tqueue()->add(curtime + 2000, this);
}

/*
 *  See if protection wore off.
 */

void Npc_protection_timer::handle_event(unsigned long curtime, uintptr udata) {
	ignore_unused_variable_warning(udata);
	Actor_shared npc = list->get_npc();
	if (!npc) {
		list->stop_protection();
		return;
	}
	// TODO: de-hard-code this. SI has an Amulet.
	if (Wearing_ring(npc.get(), 297, 0)) {
		// Wearing protection ring.
		// Don't need timer.
		list->stop_protection();
		return;
	}
	// Long enough?  Or cleared.
	if (curtime >= end_time || !npc->get_flag(Obj_flags::protection)) {
		npc->clear_flag(Obj_flags::protection);
		if (!npc->is_dead()) {
			gwin->add_dirty(npc.get());
		}
		list->stop_protection();
		return;
	}
	// Check again in 2 secs.
	gwin->get_tqueue()->add(curtime + 2000, this);
}

/*
 *  Initialize bleeding timer.
 */

Npc_bleed_timer::Npc_bleed_timer(Npc_timer_list* l) : Npc_timer(l, 5000) {
	Actor_shared npc = list->get_npc();
	// If this assert ever triggers, we have bigger problems in our hands...
	assert(npc);
	npc->bleed();
	// Lasts 1-3 minutes.
	end_time = Game::get_ticks() + 60000 + rand() % 120000;
}

/*
 *  Time to bleed, or see if it's worn off.
 */

void Npc_bleed_timer::handle_event(unsigned long curtime, uintptr udata) {
	ignore_unused_variable_warning(udata);
	Actor_shared npc = list->get_npc();
	if (!npc) {
		list->stop_bleeding();
		return;
	}
	// Long enough? Or cured? Or dormant? Or dead?
	if (curtime >= end_time || !npc->get_type_flag(Actor::tf_bleeding)
		|| npc->is_dead() || npc->is_dormant()) {
		npc->clear_type_flag(Actor::tf_bleeding);
		list->stop_bleeding();
		return;
	}
	// TODO: Maybe also damage the NPC a bit when bleeding?
	npc->bleed();
	// Check again in .5-1 secs.
	gwin->get_tqueue()->add(curtime + 500 + rand() % 500, this);
}

/*
 *  Might/curse/charm/paralyze wore off.
 */

void Npc_flag_timer::handle_event(unsigned long curtime, uintptr udata) {
	ignore_unused_variable_warning(udata);
	Actor_shared npc = list->get_npc();
	if (!npc) {
		list->stop_flag(flag);
		return;
	}
	// Long enough?  Or cleared.
	if (curtime >= end_time || !npc->get_flag(flag)) {
		npc->clear_flag(flag);
		list->stop_flag(flag);
		return;
	}
	// Check again in 10 secs.
	gwin->get_tqueue()->add(curtime + 10000, this);
}
