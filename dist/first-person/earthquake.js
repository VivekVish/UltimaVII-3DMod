// Two impulses through the stonework, then a settling rumble. Short
// footfalls use only the first impulse. All phases are in scene time.
const {sin,exp,min,max}=Math;
function wave(t) {
  return t>0?(1-exp(-t*22))*exp(-t*1.65):0;
}
export function tremorWeight({age,seconds,opening,generator}){
  const tail=min(1,max(0,(seconds-age)*4));
  if(generator)return tail*(.3*wave(age)+.42*wave(age-.8)+.52*wave(age-1.4)+.65*wave(age-2)+wave(age-2.68));
  const shock=wave(age)+.47*wave(age-.57)+.67*wave(age-(opening?2.45:1.38));
  return tail*min(1,seconds*1.4)*(shock+.16*min(1,age*6));
}

// Apply to the render lens only. Scale by field of view so a zoomed
// camera never magnifies a small tremor into a large jump in framing.
export function shakeLens(camera,quake){
  const t=quake.age;
  const a=tremorWeight(quake)*min(1,camera.fov/55);
  camera.rotation.x+=a*(.018*sin(33*t)+.007*sin(52*t)+.012*sin(14*t));
  camera.rotation.y+=a*(.014*sin(23*t)+.005*sin(47*t));
  camera.rotation.z+=a*(.022*sin(12*t)+.007*sin(29*t));
}
