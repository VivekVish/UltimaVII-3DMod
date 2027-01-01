// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once

class Actor;
class Game_object;

extern "C" int u7_fp_talking(int slot);
bool u7_fp_cooperative();
int u7_fp_begin_talk(int slot, Actor* player, Game_object* target);
void u7_fp_talk_tick(int slot, bool cancel);
void u7_fp_clear_talks();
int u7_fp_talk_context();
bool u7_fp_reserved_speaker(Game_object* actor);
int u7_fp_talk_wait(bool speech);
