// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "objs.h"

#include <array>
#include <set>
#include <vector>

class Actor;

// The ten native properties (strength through food) and completed Forge boons.
using Guest_stats = std::array<int,11>;
void u7_fp_capture_guest_stats(Actor* guest, Guest_stats& values);
void u7_fp_restore_guest_stats(Actor* guest, const Guest_stats& values);
void u7_fp_stow_guest(int slot, Actor* guest, std::set<int>& pending);
void u7_fp_restore_guest(int slot, Actor* guest, std::set<int>& pending);
std::set<int> u7_fp_guest_followers(int slot);
void u7_fp_forget_offline_follower(int npc);

// Callers must recheck membership at execution, including after an input yield.
std::vector<Game_object_shared> u7_fp_shared_quest_items();
bool u7_fp_is_shared_quest_item(Game_object* item);
Game_object* u7_fp_shared_find(int shape, int quality, int frame);
int u7_fp_offline_transfer(Actor* receiver, Game_object* item, unsigned pack);
constexpr int take_offline_verb = 38;
