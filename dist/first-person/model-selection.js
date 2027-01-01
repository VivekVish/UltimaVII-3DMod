// Keep these rigs in their original wardrobe at every distance. Keys are
// resolved appearances, not actor handles, dialogue faces or borrowed assets.
// All other supported appearances retain their close-up fitting.
const originals=new Set([
  'npc-001','npc-003','npc-004','npc-008','npc-012','npc-015','npc-016','npc-017',
  'npc-019','npc-023','npc-025','npc-026','npc-027','npc-029','npc-030','npc-034',
  'npc-036','npc-038','npc-041','npc-042','npc-046','npc-051','npc-053','npc-055',
  'npc-057','npc-062','npc-063','npc-067','npc-078','npc-080','npc-083','npc-086',
  'npc-089','npc-094','npc-097','npc-103','npc-104','npc-105','npc-106','npc-108',
  'npc-110','npc-112','npc-114','npc-115','npc-118','npc-119','npc-122','npc-123',
  'npc-126','npc-131','npc-133','npc-137','npc-138','npc-150','npc-157','npc-159',
  'npc-160','npc-161','npc-164','npc-169','npc-170','npc-175','npc-177','npc-179',
  'npc-192','npc-193','npc-196','npc-198','npc-199','npc-200','npc-205','npc-209',
  'npc-220','npc-223','npc-224','npc-229','npc-230','npc-231','npc-232','npc-233',
  'npc-234','npc-235','npc-236','npc-238','npc-242','npc-245','npc-246','npc-248',
  'npc-249','npc-250','npc-251','npc-257','npc-258','npc-263','npc-264','npc-268',
  'npc-269','npc-270','npc-273','npc-288','npc-290','npc-291','npc-301',
  'erethian','time-lord',
  'shape-247','shape-394','shape-720','shape-806','shape-929','shape-965',
  'ghost','gremlin','golem','troll'
]);

export const useOriginalModel=id=>originals.has(id);
