/* Read-only browser HUD status, shared with the actual drag theft check. */
#ifndef INCL_THEFT_STATUS_H
#define INCL_THEFT_STATUS_H

namespace Theft_status {
enum Flag {
	world_available = 1,
	object_selected = 2,
	theft_risk      = 4,
	watched         = 8,
	nearby_npc      = 16,
	dragged_object  = 32,
	immovable       = 64
};

// A successful move must also meet Dragging_info's possible_theft rule:
// another container, or a world object moved farther than two tiles.
inline bool can_be_theft(bool okay_to_take, bool hack_mover, bool in_dungeon) {
	return !okay_to_take && !hack_mover && !in_dungeon;
}
}    // namespace Theft_status

#endif
