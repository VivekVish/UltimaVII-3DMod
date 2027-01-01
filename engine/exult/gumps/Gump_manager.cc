/*
 *  Gump_manager.cc - Object that manages all available gumps
 *
 *  Copyright (C) 2001-2024  The Exult Team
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

#include "Gump_manager.h"

#include "Actor_gump.h"
#include "Audio.h"
#include "CombatStats_gump.h"
#include "Configuration.h"
#include "Gump.h"
#include "Jawbone_gump.h"
#include "Paperdoll_gump.h"
#include "ShortcutBar_gump.h"
#include "Slider_gump.h"
#include "Spellbook_gump.h"
#include "Stats_gump.h"
#include "Yesno_gump.h"
#include "actors.h"
#include "exult.h"
#include "game.h"
#include "gamewin.h"
#include "gump_utils.h"
#include "jawbone.h"
#include "npcnear.h"
#include "spellbook.h"
#include "touchui.h"

#ifdef __GNUC__
#	pragma GCC diagnostic push
#	pragma GCC diagnostic ignored "-Wold-style-cast"
#endif    // __GNUC__
static const Uint32 EXSDL_TOUCH_MOUSEID = SDL_TOUCH_MOUSEID;
#ifdef __GNUC__
#	pragma GCC diagnostic pop
#endif    // __GNUC__

#include <vector>
#ifdef U7_FIRST_PERSON
#	include <emscripten.h>
#endif

using std::cout;
using std::endl;

Gump_manager::Gump_manager() {
	std::string str;
	config->value("config/gameplay/right_click_closes_gumps", str, "yes");
	if (str == "no") {
		right_click_close = false;
	}
	config->set("config/gameplay/right_click_closes_gumps", str, true);

	config->value("config/gameplay/gumps_dont_pause_game", str, "no");
	dont_pause_game = str == "yes";
	config->set(
			"config/gameplay/gumps_dont_pause_game",
			dont_pause_game ? "yes" : "no", true);
}

/*
 *  The player whose view is current, while a network room is open.
 *
 *  Output: -1 offline (every gump is visible).
 */

int Gump_manager::view_slot() const {
	if (!gwin->has_online_session()) {
		return -1;
	}
	const int slot = gwin->get_online_slot(gwin->get_main_actor());
	return slot < 0 ? 0 : slot;
}

bool Gump_manager::is_visible(const Gump* gump) const {
	const int slot = view_slot();
	return slot < 0 || gump->get_online_owner() < 0
		   || gump->get_online_owner() == slot;
}

int Gump_manager::focus_slot() const {
	const int slot = view_slot();
	return slot < 0 ? 0 : slot;
}

bool Gump_manager::gumps_dont_pause_game() const {
	return dont_pause_game || gwin->has_online_session();
}

/*
 *  Showing gumps.
 */

bool Gump_manager::showing_gumps(bool no_pers) const {
	// Any gump at all, or unless no_pers, any non-persistent one.
	for (Gump_list* gump = open_gumps; gump; gump = gump->next) {
		if (!is_visible(gump->gump)) {
			continue;
		}
		if (!no_pers || !gump->gump->is_persistent()) {
			return true;
		}
	}

	return false;
}

bool Gump_manager::gump_mode() const {
	if (view_slot() < 0) {    // Fast check.
		return non_persistent_count > 0;
	}
	for (Gump_list* gump = open_gumps; gump; gump = gump->next) {
		if (!gump->gump->is_persistent() && is_visible(gump->gump)) {
			return true;
		}
	}
	return false;
}

/*
 *  Find the highest gump that the mouse cursor is on.
 *
 *  Output: ->gump, or null if none.
 */

Gump* Gump_manager::find_gump(
		int x, int y,    // Pos. on screen.
		bool pers        // Persistent?
) {
	close_orphaned_gumps();
	Gump_list* gmp;
	Gump*      found = nullptr;    // We want last found in chain.
	for (gmp = open_gumps; gmp; gmp = gmp->next) {
		Gump* gump = gmp->gump;
		if (is_visible(gump) && gump->has_point(x, y)
			&& (pers || !gump->is_persistent())) {
			found = gump;
		}
	}
	return found;
}

/*
 *  Find gump containing a given object.
 */

Gump* Gump_manager::find_gump(const Game_object* obj) {
	// Get container object is in.
	const Game_object* owner = obj->get_owner();
	if (!owner) {
		return nullptr;
	}
	// Look for container's gump: the current player's first, then anyone's,
	// so callers asking whether the object is open anywhere are told so.
	Gump* elsewhere = nullptr;
	for (Gump_list* gmp = open_gumps; gmp; gmp = gmp->next) {
		if (gmp->gump->get_container() == owner) {
			if (is_visible(gmp->gump)) {
				return gmp->gump;
			}
			if (!elsewhere) {
				elsewhere = gmp->gump;
			}
		}
	}

	Gump* dragged = gwin->get_dragging_gump();
	if (dragged && dragged->get_container() == owner) {
		return dragged;
	}

	return elsewhere;
}

/*
 *  Find gump with a given owner & shapenum.
 */

Gump* Gump_manager::find_gump(
		const Game_object* owner,
		int                shapenum    // May be c_any_shapenum
) {
	Gump_list* gmp;    // See if already open (for this player).
	for (gmp = open_gumps; gmp; gmp = gmp->next) {
		if (is_visible(gmp->gump) && gmp->gump->get_owner() == owner
			&& (shapenum == c_any_shapenum
				|| gmp->gump->get_shapenum() == shapenum)) {
			return gmp->gump;
		}
	}

	Gump* dragged = gwin->get_dragging_gump();
	if (dragged && dragged->get_owner() == owner
		&& (shapenum == c_any_shapenum
			|| dragged->get_shapenum() == shapenum)) {
		return dragged;
	}

	return nullptr;
}

/*
 *  Add a gump to the end of a chain.
 */

void Gump_manager::add_gump(Gump* gump) {
	auto* g = new Gump_list(gump);

	if (gump->get_online_owner() < 0) {    // Belongs to whoever opened it.
		gump->set_online_owner(focus_slot());
	}
	set_kbd_focus(gump);
	if (!open_gumps) {
		open_gumps = g;    // First one.
	} else {
		Gump_list* last = open_gumps;
		while (last->next) {
			last = last->next;
		}
		last->next = g;
	}
	if (!gump->is_persistent()) {    // Count 'gump mode' gumps.
		// And pause the game, if we want it
		non_persistent_count++;
		if (!gumps_dont_pause_game()) {
			gwin->get_tqueue()->pause(Game::get_ticks());
			g->paused_queue = true;
		}
	}
}

/*
 *  Close a gump and delete it
 */

bool Gump_manager::close_gump(Gump* gump) {
	// Whatever any player lifted out of it goes back in first.
	gwin->cancel_drags_from(gump);
	const bool ret     = remove_gump(gump);
	Gump*      dragged = gwin->get_dragging_gump();
	if (dragged == gump) {
		gwin->stop_dragging();
	}
	delete gump;
	if (touchui != nullptr && non_persistent_count == 0) {
		touchui->showGameControls();
	}
	return ret;
}

/*
 *  Remove a gump from the chain
 */

bool Gump_manager::remove_gump(Gump* gump) {
	for (auto& focus : kbd_focus) {
		if (focus == gump) {
			focus = nullptr;
		}
	}
	if (open_gumps) {
		bool paused;
		if (open_gumps->gump == gump) {
			Gump_list* p = open_gumps->next;
			paused       = open_gumps->paused_queue;
			delete open_gumps;
			open_gumps = p;
		} else {
			Gump_list* p = open_gumps;    // Find prev. to this.
			while (p->next != nullptr && p->next->gump != gump) {
				p = p->next;
			}

			if (p->next) {
				Gump_list* g = p->next->next;
				paused       = p->next->paused_queue;
				delete p->next;
				p->next = g;
			} else {
				return true;
			}
		}
		if (!gump->is_persistent()) {    // Count 'gump mode' gumps.
			if (non_persistent_count > 0) {
				non_persistent_count--;
			}
			// Resume only a pause this gump took.
			if (paused) {
				gwin->get_tqueue()->resume(Game::get_ticks());
			}
		}
	}

	return false;
}

/*
 *  Pause or resume for each open gump when pausing is turned on or off (by
 *  the option, or by a network room opening or closing).
 */

void Gump_manager::refresh_gump_pauses() {
	const bool pause = !gumps_dont_pause_game();
	for (Gump_list* entry = open_gumps; entry; entry = entry->next) {
		// Modal gumps hold their own pause for as long as they run.
		if (entry->gump->is_persistent() || entry->gump->is_modal()
			|| entry->paused_queue == pause) {
			continue;
		}
		if (pause) {
			gwin->get_tqueue()->pause(Game::get_ticks());
		} else {
			gwin->get_tqueue()->resume(Game::get_ticks());
		}
		entry->paused_queue = pause;
	}
}

/*
 *  Show a gump.
 */

void Gump_manager::add_gump(
		Game_object* obj,         // Object gump represents.
		int          shapenum,    // Shape # in 'gumps.vga'.
		bool         actorgump    // If showing an actor's gump
) {
	bool paperdoll = false;

	// overide for paperdolls
	if (actorgump
		&& (sman->can_use_paperdolls() && sman->are_paperdolls_enabled())) {
		paperdoll = true;
	}

	Gump* dragged = gwin->get_dragging_gump();

	// If we are dragging the same, just return
	if (dragged && dragged->get_owner() == obj
		&& dragged->get_shapenum() == shapenum) {
		return;
	}

	static int cnt = 0;    // For staggering them.
	Gump_list* gmp;        // See if already open (for this player).
	for (gmp = open_gumps; gmp; gmp = gmp->next) {
		if (is_visible(gmp->gump) && gmp->gump->get_owner() == obj
			&& gmp->gump->get_shapenum() == shapenum) {
			break;
		}
	}

	if (gmp) {    // Found it?
		// Move it to end.
		Gump* gump = gmp->gump;
		if (gmp->next) {
			remove_gump(gump);
			add_gump(gump);
		} else {
			set_kbd_focus(gump);
		}
		gwin->paint();
		return;
	}

	int x = (1 + cnt) * gwin->get_width() / 10;
	int y = (1 + cnt) * gwin->get_height() / 10;

	const ShapeID s_id(shapenum, 0, paperdoll ? SF_PAPERDOL_VGA : SF_GUMPS_VGA);
	Shape_frame*  shape = s_id.get_shape();

	if (x + shape->get_xright() > gwin->get_width()
		|| y + shape->get_ybelow() > gwin->get_height()) {
		cnt = 0;
		x   = gwin->get_width() / 10;
		y   = gwin->get_width() / 10;
	}

	Gump* new_gump = nullptr;
	if (obj) {
		Actor* npc = obj->as_actor();
		if (npc && paperdoll) {
			new_gump = new Paperdoll_gump(npc, x, y, npc->get_npc_num());
		} else if (npc && actorgump) {
			new_gump = new Actor_gump(npc, x, y, shapenum);
		} else if (shapenum == game->get_shape("gumps/statsdisplay")) {
			new_gump = Stats_gump::create(obj, x, y);
		} else if (shapenum == game->get_shape("gumps/spellbook")) {
			new_gump = new Spellbook_gump(static_cast<Spellbook_object*>(obj));
		} else if (shapenum == game->get_shape("gumps/jawbone")) {
			new_gump
					= new Jawbone_gump(static_cast<Jawbone_object*>(obj), x, y);
		} else if (shapenum == game->get_shape("gumps/spell_scroll")) {
			new_gump = new Spellscroll_gump(obj);
		}
		// If we have an object, we can force a container gump.
		if (!new_gump && obj->as_container()) {
#ifdef U7_FIRST_PERSON
			extern bool u7_fp_open_container(Game_object*);
			if (u7_fp_open_container(obj)) {
				return;
			}
#endif
			new_gump = new Container_gump(obj->as_container(), x, y, shapenum);
		}
	} else if (
			Game::get_game_type() == SERPENT_ISLE
			&& shapenum >= game->get_shape("gumps/cstats/1")
			&& shapenum <= game->get_shape("gumps/cstats/6")) {
		new_gump = new CombatStats_gump(x, y);
	}

	if (!new_gump) {
		// We failed; so bail out (we did nothing but waste time)
		CERR("Failed to create gump: " << obj << ", " << shapenum << ", "
									   << actorgump);
		return;
	}

	// Paint new one last.
	add_gump(new_gump);
	if (touchui != nullptr && !gumps_dont_pause_game()) {
		touchui->hideGameControls();
	}
	if (++cnt == 8) {
		cnt = 0;
	}
	const int sfx = Audio::game_sfx(14);
	Audio::get_ptr()->play_sound_effect(sfx);    // The weird noise.
	gwin->paint();                               // Show everything.
}

/*
 *  End gump mode.
 */

void Gump_manager::close_all_gumps(bool pers) {
	finish_closing(close_gumps(pers, Close_scope::visible));
}

void Gump_manager::close_every_gump(bool pers) {
	finish_closing(close_gumps(pers, Close_scope::everyone));
}

void Gump_manager::close_player_gumps(int player) {
	// Their face stats or shortcut bar too: nobody else can see them.
	if (close_gumps(true, Close_scope::player, player)) {
		gwin->set_all_dirty();
	}
}

/*
 *  Close the selected gumps, except modal ones (whose loop owns them) and,
 *  unless 'pers', persistent ones.
 *
 *  Output: true if any closed.
 */

bool Gump_manager::close_gumps(bool pers, Close_scope scope, int player) {
	std::vector<Gump*> doomed;
	for (Gump_list* entry = open_gumps; entry; entry = entry->next) {
		Gump*      gump     = entry->gump;
		const bool selected = scope == Close_scope::everyone
							  || (scope == Close_scope::visible
										  ? is_visible(gump)
										  : gump->get_online_owner() == player);
		if (selected && (!gump->is_persistent() || pers) && !gump->is_modal()) {
			doomed.push_back(gump);
		}
	}
	bool removed = false;
	for (Gump* gump : doomed) {
		// Putting back a lifted object can run usecode, which might close
		// gumps too; only close what is still open.
		bool open = false;
		for (Gump_list* entry = open_gumps; entry && !open;
			 entry            = entry->next) {
			open = entry->gump == gump;
		}
		if (!open) {
			continue;
		}
		gwin->cancel_drags_from(gump);
		remove_gump(gump);
		delete gump;
		removed = true;
	}
	// Recount: loads could leave it off (it "gets messed up upon load").
	non_persistent_count = 0;
	for (Gump_list* entry = open_gumps; entry; entry = entry->next) {
		if (!entry->gump->is_persistent()) {
			++non_persistent_count;
		}
	}
	return removed;
}

void Gump_manager::finish_closing(bool removed) {
	gwin->get_npc_prox()->wait(4);    // Delay "barking" for 4 secs.
	if (removed) {
		gwin->paint();
	}
	if (touchui != nullptr && !modal_gump_count && non_persistent_count == 0
		&& !gwin->is_in_exult_menu()) {
		touchui->showGameControls();
	}
}

/*
 *  Close every player's gumps showing an object, e.g. when usecode closes
 *  a container.
 */

void Gump_manager::close_gumps_for(const Game_object* obj) {
	std::vector<Gump*> doomed;
	for (Gump_list* entry = open_gumps; entry; entry = entry->next) {
		if (entry->gump->get_owner() == obj && !entry->gump->is_modal()) {
			doomed.push_back(entry->gump);
		}
	}
	for (Gump* gump : doomed) {
		close_gump(gump);
	}
}

/*
 *  Close gumps whose containers were deleted while they were open. Nobody
 *  else may touch those containers: nothing about them is valid now.
 */

void Gump_manager::close_orphaned_gumps() {
	std::vector<Gump*> orphans;
	for (Gump_list* entry = open_gumps; entry; entry = entry->next) {
		if (entry->gump->container_gone()) {
			orphans.push_back(entry->gump);
		}
	}
	for (Gump* gump : orphans) {
		gwin->cancel_drags_from(gump);
		remove_gump(gump);
		delete gump;    // (Its destructor leaves the dead container alone.)
		gwin->set_all_dirty();
	}
}

/*
 *  Set the keyboard focus to a given gump.
 */

void Gump_manager::set_kbd_focus(Gump* gump    // May be nullptr.
) {
	// Each player types into their own gump.
	const int slot = gump && gump->get_online_owner() >= 0
							 ? gump->get_online_owner()
							 : focus_slot();
	if (gump && gump->can_handle_kbd()) {
		kbd_focus[slot] = gump;
	} else {
		kbd_focus[slot] = nullptr;
	}
}

/*
 *  Handle a double-click.
 */

bool Gump_manager::double_clicked(
		int x, int y,    // Coords in window.
		Game_object*& obj) {
	Gump* gump = find_gump(x, y);

	if (gump) {
		// If avatar cannot act, a double-click will only close gumps, and
		// nothing else.
		if (!gwin->main_actor_can_act()) {
			if (gwin->get_double_click_closes_gumps()) {
				gump->close();
				gwin->paint();
			}
			return true;
		}
		// Find object in gump.
		obj = gump->find_object(x, y);
		if (!obj) {    // Maybe it's a spell.
			Gump_button* btn = gump->on_button(x, y);
			if (btn) {
				btn->double_clicked(x, y);
			} else if (gwin->get_double_click_closes_gumps()) {
				gump->close();
				gwin->paint();
			}
		}
		return true;
	}

	return false;
}

/*
 *  Send kbd. event to gump that has focus.
 *  Output: true if handled here.
 */
bool Gump_manager::handle_kbd_event(void* ev) {
	Gump* focus = kbd_focus[focus_slot()];
	return focus ? focus->handle_kbd_event(ev) : false;
}

/*
 *  Update the gumps
 */
void Gump_manager::update_gumps() {
	for (Gump_list* gmp = open_gumps; gmp; gmp = gmp->next) {
		gmp->gump->update_gump();
	}
}

/*
 *  Paint the gumps
 */
void Gump_manager::paint(bool modal) {
	if (!modal) {
		close_orphaned_gumps();
	}
	if (modal && background) {
		background->paint();
	}
	for (Gump_list* gmp = open_gumps; gmp; gmp = gmp->next) {
		if (gmp->gump->is_modal() == modal && is_visible(gmp->gump)) {
			gmp->gump->paint();
		}
	}
}

/*
 *  Verify user wants to quit.
 *
 *  Output: true to quit.
 */
bool Gump_manager::okay_to_quit(Paintable* paint) {
	// Online, quitting the engine ends everyone's game: only the host may.
	if (gwin->is_online() && gwin->get_online_slot(gwin->get_main_actor()) > 0) {
		return false;
	}
	// Prevent reentering this function
	static bool inthis = false;
	if (inthis) {
		return false;
	}
	inthis = true;
	if (Yesno_gump::ask("Do you really want to quit?", paint)) {
		quitting_time = QUIT_TIME_YES;
	}
	inthis = false;
	return quitting_time != QUIT_TIME_NO;
}

static Gump_Base::MouseButton SDL_MouseButton_to_Gump(Uint8 sdlbutton) {
	switch (sdlbutton) {
	case 1:
		return Gump_Base::MouseButton::Left;
	case 2:
		return Gump_Base::MouseButton::Middle;
	case 3:
		return Gump_Base::MouseButton::Right;
	}
	return Gump_Base::MouseButton::Unknown;
}

bool Gump_manager::handle_modal_gump_event(Modal_gump* gump, SDL_Event& event) {
	//  Game_window *gwin = Game_window::get_instance();
	// int scale_factor = gwin->get_fastmouse() ? 1
	//          : gwin->get_win()->get_scale();
	static bool rightclick;

	int    gx;
	int    gy;
	Uint16 keysym_unicode = 0;

	switch (event.type) {
	case SDL_FINGERDOWN: {
		if ((!Mouse::use_touch_input) && (event.tfinger.fingerId != 0)) {
			Mouse::use_touch_input = true;
			gwin->set_painted();
		}
		break;
	}
	case SDL_MOUSEBUTTONDOWN:
		gwin->get_win()->screen_to_game(
				event.button.x, event.button.y, gwin->get_fastmouse(), gx, gy);

#ifdef DEBUG
		cout << "(x,y) rel. to gump is (" << (gx - gump->get_x()) << ", "
			 << (gy - gump->get_y()) << ")" << endl;
#endif
		if (g_shortcutBar && g_shortcutBar->handle_event(&event)) {
			break;
		}
		if (event.button.button == 1) {
			gump->mouse_down(
					gx, gy, SDL_MouseButton_to_Gump(event.button.button));
		} else if (event.button.button == 2) {
			if (!gump->mouse_down(
						gx, gy, SDL_MouseButton_to_Gump(event.button.button))
				&& gwin->get_mouse3rd()) {
				gump->key_down(SDLK_RETURN);
				gump->character_input(SDLK_RETURN, SDLK_RETURN, false);
			}
		} else if (event.button.button == 3) {
			rightclick = true;
			gump->mouse_down(
					gx, gy, SDL_MouseButton_to_Gump(event.button.button));
		} else {
			gump->mouse_down(
					gx, gy, SDL_MouseButton_to_Gump(event.button.button));
		}
		break;
	case SDL_MOUSEBUTTONUP:
		gwin->get_win()->screen_to_game(
				event.button.x, event.button.y, gwin->get_fastmouse(), gx, gy);
		if (g_shortcutBar && g_shortcutBar->handle_event(&event)) {
			break;
		}
		if (event.button.button != 3) {
			gump->mouse_up(
					gx, gy, SDL_MouseButton_to_Gump(event.button.button));
		} else if (rightclick) {
			rightclick = false;
			if (!gump->mouse_up(
						gx, gy, SDL_MouseButton_to_Gump(event.button.button))
				&& gumpman->can_right_click_close()) {
				return false;
			}
		}
		break;
	case SDL_FINGERMOTION: {
		gwin->get_win()->screen_to_game(
				event.button.x, event.button.y, gwin->get_fastmouse(), gx, gy);
		static int  numFingers = 0;
		SDL_Finger* finger0    = SDL_GetTouchFinger(event.tfinger.touchId, 0);
		if (finger0) {
			numFingers = SDL_GetNumTouchFingers(event.tfinger.touchId);
		}
		if (numFingers > 1) {
			if (event.tfinger.dy < 0) {
				if (!gump->mouse_down(
							gx, gy,
							SDL_MouseButton_to_Gump(event.button.button))) {
					gump->mousewheel_up(
							Mouse::mouse->get_mousex(),
							Mouse::mouse->get_mousey());
				}
			} else if (event.tfinger.dy > 0) {
				if (!gump->mouse_down(
							gx, gy,
							SDL_MouseButton_to_Gump(event.button.button))) {
					gump->mousewheel_down(
							Mouse::mouse->get_mousex(),
							Mouse::mouse->get_mousey());
				}
			}
		}
		break;
	}
	// Mousewheel scrolling with SDL2.
	case SDL_MOUSEWHEEL: {
		if (event.wheel.y > 0) {
			gump->mousewheel_up(
					Mouse::mouse->get_mousex(), Mouse::mouse->get_mousey());
		} else if (event.wheel.y < 0) {
			gump->mousewheel_down(
					Mouse::mouse->get_mousex(), Mouse::mouse->get_mousey());
		}
		break;
	}
	case SDL_MOUSEMOTION:
		if (Mouse::use_touch_input
			&& event.motion.which != EXSDL_TOUCH_MOUSEID) {
			Mouse::use_touch_input = false;
		}
		gwin->get_win()->screen_to_game(
				event.motion.x, event.motion.y, gwin->get_fastmouse(), gx, gy);

		Mouse::mouse->move(gx, gy);
		Mouse::mouse_update = true;
		// Dragging with left button?
		if (event.motion.state & SDL_BUTTON(1)) {
			gump->mouse_drag(gx, gy);
		}
		break;
	case SDL_QUIT:
		if (okay_to_quit()) {
			return false;
		}
		break;
	case SDL_KEYDOWN:
	case SDL_TEXTINPUT:
		if (event.type == SDL_TEXTINPUT) {
			keysym_unicode       = event.text.text[0];
			event.key.keysym.sym = SDLK_UNKNOWN;
		}
		{
			if ((event.key.keysym.sym == SDLK_s)
				&& (event.key.keysym.mod & KMOD_ALT)
				&& (event.key.keysym.mod & KMOD_CTRL)) {
				make_screenshot(true);
				return true;
			}
			// Alt-x for quit
			if ((event.key.keysym.sym == SDLK_x)
				&& (event.key.keysym.mod & KMOD_ALT
					|| event.key.keysym.mod & KMOD_GUI)) {
				if (okay_to_quit()) {
					return false;
				}
			}

			if (event.key.keysym.sym > +'~') {
				keysym_unicode = event.key.keysym.sym;
			}
			translate_numpad(
					event.key.keysym.sym, keysym_unicode, event.key.keysym.mod);
			gump->key_down(event.key.keysym.sym);
			bool handled = gump->character_input(
					event.key.keysym.sym, keysym_unicode,
					(event.key.keysym.mod & (KMOD_SHIFT | KMOD_CAPS)) != 0);

			// we'll allow the gump to handle escape first
			// before closing the gump
			if (!handled)
			{
				if (event.key.keysym.sym == SDLK_ESCAPE) {
					return false;
				}
			}

			break;
		}
	default:
		if (event.type == TouchUI::eventType) {
			if (event.user.code == TouchUI::EVENT_CODE_TEXT_INPUT) {
				if (event.user.data1 != nullptr) {
					const char* text
							= static_cast<const char*>(event.user.data1);
					if (text) {
						gump->text_input(text);
					}
					free(event.user.data1);
				}
			}
		}
		break;
	}
	return true;
}

void Gump_manager::translate_numpad(
		SDL_Keycode& code, uint16& unicode, uint16 mod) {
	const bool numlock_active = (mod & KMOD_NUM) != 0;
	unicode                   = 0;
	switch (code) {
	case SDLK_KP_0:
		if (numlock_active) {
			code    = SDLK_0;
			unicode = '0';
		}
		break;
	case SDLK_KP_1:
		if (numlock_active) {
			code    = SDLK_1;
			unicode = '1';
		} else {
			code = SDLK_END;
		}
		break;
	case SDLK_KP_2:
		if (numlock_active) {
			code    = SDLK_2;
			unicode = '2';
		} else {
			code = SDLK_DOWN;
		}
		break;
	case SDLK_KP_3:
		if (numlock_active) {
			code    = SDLK_3;
			unicode = '3';
		} else {
			code = SDLK_PAGEDOWN;
		}
		break;
	case SDLK_KP_4:
		if (numlock_active) {
			code    = SDLK_4;
			unicode = '4';
		} else {
			code = SDLK_LEFT;
		}
		break;
	case SDLK_KP_5:
		if (numlock_active) {
			code    = SDLK_5;
			unicode = '5';
		}
		break;
	case SDLK_KP_6:
		if (numlock_active) {
			code    = SDLK_6;
			unicode = '6';
		} else {
			code = SDLK_RIGHT;
		}
		break;
	case SDLK_KP_7:
		if (numlock_active) {
			code    = SDLK_7;
			unicode = '7';
		} else {
			code = SDLK_HOME;
		}
		break;
	case SDLK_KP_8:
		if (numlock_active) {
			code    = SDLK_8;
			unicode = '8';
		} else {
			code = SDLK_UP;
		}
		break;
	case SDLK_KP_9:
		if (numlock_active) {
			code    = SDLK_9;
			unicode = '9';
		} else {
			code = SDLK_PAGEUP;
		}
		break;
	default:
		break;
	}
}

/*
 *  Handle a modal gump, like the range slider or the save box, until
 *  the gump self-destructs.
 *
 *  Output: false if user hit ESC.
 */

bool Gump_manager::do_modal_gump(
		Modal_gump*         gump,     // What the user interacts with.
		Mouse::Mouse_shapes shape,    // Mouse shape to use.
		Paintable*          paint     // Paint this over everything else.
) {
	modal_gump_count++;

	//  Game_window *gwin = Game_window::get_instance();

	// maybe make this selective? it's nice for menus, but annoying for sliders
	//  gwin->end_gump_mode();

	// Pause the game
	gwin->get_tqueue()->pause(SDL_GetTicks());

	const Mouse::Mouse_shapes saveshape = Mouse::mouse->get_shape();
	if (shape != Mouse::dontchange) {
		Mouse::mouse->set_shape(shape);
	}
	bool escaped = false;
	background   = dynamic_cast<BackgroundPaintable*>(paint);
	if (background) {
		paint = nullptr;
	}
	add_gump(gump);
	gump->run();
	gwin->paint();    // Show everything now.
	if (paint) {
		paint->paint();
	}
	Mouse::mouse->show();
	gwin->show();
	if (touchui != nullptr) {
		touchui->hideGameControls();
	}
	do {
		Delay();                 // Wait a fraction of a second.
		Mouse::mouse->hide();    // Turn off mouse.
		Mouse::mouse_update = false;
		SDL_Event event;
		while (!escaped && !gump->is_done() && SDL_PollEvent(&event)) {
			escaped = !handle_modal_gump_event(gump, event);
		}

		if (gump->run() || gwin->is_dirty()) {
			gwin->paint();    // Paint each cycle.
			if (paint) {
				paint->paint();
			}
		}
		gwin->rotatecolours();
		Mouse::mouse->show();         // Re-display mouse.
		if (!gwin->show() &&          // Blit to screen if necessary.
			Mouse::mouse_update) {    // If not, did mouse change?
			Mouse::mouse->blit_dirty();
		}
	} while (!gump->is_done() && !escaped && quitting_time == QUIT_TIME_NO);
	Mouse::mouse->hide();
	remove_gump(gump);
	Mouse::mouse->set_shape(saveshape);
	// Leave mouse off.
	gwin->paint();
	gwin->show(true);
	// Resume the game
	gwin->get_tqueue()->resume(SDL_GetTicks());

	modal_gump_count--;
	if (touchui != nullptr) {
		if (!gwin->is_in_exult_menu()) {
			touchui->showButtonControls();
		}
		if ((non_persistent_count == 0 || gumpman->gumps_dont_pause_game())
			&& !modal_gump_count && !gwin->is_in_exult_menu()) {
			touchui->showGameControls();
		}
	}
	background = nullptr;
	return !escaped;
}

/*
 *  Prompt for a numeric value using a slider.
 *
 *  Output: Value, or 0 if user hit ESC.
 */

int Gump_manager::prompt_for_number(
		int minval, int maxval,    // Range.
		int        step,
		int        defval,    // Default to start with.
		Paintable* paint      // Should be the conversation.
) {
#ifdef U7_FIRST_PERSON
	// A conversation's question is normally painted behind the slider.
	// Keep Exult's modal event loop but allow the 3D UI to show both.
	const bool number_form = paint && maxval >= minval && EM_ASM_INT({
		return Module.fpNumber($0, $1, $2, $3);
	}, minval, maxval, step, defval);
	extern int u7_fp_talk_context();
	extern int u7_fp_talk_wait(bool);
	if (number_form && u7_fp_talk_context() >= 0) {
		const int key = u7_fp_talk_wait(false);
		const int value = EM_ASM_INT({ return Module.fpFinishNumber(); });
		if (key == SDLK_ESCAPE || value < minval || value > maxval
			|| (step > 1 && (value - minval) % step)) return 0;
		return value;
	}
#endif
	auto* slider = new Slider_gump(minval, maxval, step, defval);
#ifdef U7_WEB_QA
	EM_ASM({ Module.u7QaNumberSerial=(Module.u7QaNumberSerial||0)+1; Module.u7QaNumber=({min:$0,max:$1,step:$2,value:$3,serial:Module.u7QaNumberSerial}); },minval,maxval,step,slider->get_val());
#endif
	const bool ok     = do_modal_gump(slider, Mouse::hand, paint);
	int ret = !ok ? 0 : slider->get_val();
#ifdef U7_FIRST_PERSON
	if (number_form) {
		const int answer = EM_ASM_INT({ return Module.fpFinishNumber(); });
		if (ok && answer >= minval && answer <= maxval
				&& (step <= 1 || (answer - minval) % step == 0)) {
			ret = answer;
		}
	}
#endif
#ifdef U7_WEB_QA
	EM_ASM({ Module.u7QaLastNumber=({...Module.u7QaNumber,result:$0,accepted:!!$1}); Module.u7QaNumber=null; },ret,ok);
#endif
	delete slider;
	return ret;
}

/*
 *  Show a number.
 */

void Gump_manager::paint_num(
		int                   num,
		int                   x,    // Coord. of right edge of #.
		int                   y,    // Coord. of top of #.
		std::shared_ptr<Font> font) {
	//  Shape_manager *sman = Shape_manager::get_instance();
	char buf[20];
	snprintf(buf, sizeof(buf), "%d", num);
	if (font == nullptr) {
		font = sman->get_font(2);
	}
	sman->paint_text(font, buf, x - font->get_text_width(buf), y);
}

/*
 *
 */
void Gump_manager::set_gumps_dont_pause_game(bool p) {
	// Don't do anything if they are the same
	if (dont_pause_game == p) {
		return;
	}

	dont_pause_game = p;
	// Pause or resume for each open gump.
	refresh_gump_pauses();
}

#ifdef U7_FIRST_PERSON
// Report the rectangles in logical game coordinates. Keep SDL's own
// hit testing and keyboard focus, including nested modal dialogs.
std::string u7_fp_panels(Game_window* window) {
	auto* manager = window->get_gump_man();
	if (!manager->gump_mode() && !manager->modal_gump_mode()) {
		return {};
	}
	std::string result = ",\"panelWidth\":" + std::to_string(window->get_width())
			+ ",\"panelHeight\":" + std::to_string(window->get_height())
			+ ",\"panels\":[";
	for (auto* entry = manager->open_gumps; entry; entry = entry->next) {
		auto* panel = entry->gump;
		if (panel->is_persistent() || !manager->is_visible(panel)) {
			continue;
		}
		const auto rect = panel->get_rect();
		if (rect.w <= 0 || rect.h <= 0) {
			continue;
		}
		if (result.back() != '[') {
			result += ',';
		}
		result += "[" + std::to_string(rect.x) + "," + std::to_string(rect.y)
				+ "," + std::to_string(rect.w) + "," + std::to_string(rect.h) + "]";
	}
	return result + ']';
}
#endif
