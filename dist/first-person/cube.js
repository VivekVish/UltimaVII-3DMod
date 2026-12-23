// Positions come from the four corner objects at 1767..1773,2775..2781
// and the separate raised maze reached by 06d5. A remote view of either
// location must not trigger a warning or advance a journal entry.
export const insideCube=({map,x,y,z})=>map===0&&z===1&&x>=1836&&x<=1874&&y>=2796&&y<=2847;
export const inRetreatCave=({map,x,y,dungeon})=>map===0&&!!dungeon&&
  x>=1712&&x<1808&&y>=2752&&y<2880;
export const inAmbrosia=({map,x,y})=>map===0&&x>=2660&&x<2864&&y>=128&&y<416;

// The six hidden 275/0 records in 7f and 8b place 0x37f fire fields.
// Each pair is the southeast corner of the two-by-two footprint.
export const cubeFireTraps=[[1848,2806],[1851,2806],[1854,2806],[1855,2810],[1871,2801],[1851,2824]];

export function nearCube(s){
  return inRetreatCave(s)&&s.z===0&&!s.wizardEye&&!s.vision&&
    Math.abs(s.x-1767)<=11&&s.y>=2770&&s.y<=2798;
}

// Discovery (06a8) and the first damaging band (06cc) are only one
// step apart. Break the held approach once on that step. Another press
// still lets the player go on, with all damage handled by usecode.
export function reachedNoise(previous,current){
  return !!previous&&nearCube(current)&&!current.locked&&!current.jump&&
    previous.map===current.map&&previous.revision===current.revision&&
    !previous.wizardEye&&!previous.vision&&previous.dungeon&&previous.y>2792&&
    current.y<=2792&&current.y>=2790&&current.companions.some(p=>p.headgear!==638);
}
