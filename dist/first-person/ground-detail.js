import * as T from 'three';

// The ground cache recentres after eight tiles on either axis. Keep a
// margin for the last stride and for the stones and plants off tile centre.
// Rounding the corners avoids building a full diagonal buffer on every side.
export function detailRange(x,z){
  return Math.hypot(Math.max(0,Math.abs(x)-9),Math.max(0,Math.abs(z)-9));
}

// Keep the tall meadow plants and a scattering of grass out to the same
// distance. Extra blades fill the gaps closer to the player.
export const meadowEnd=32;

// Measure from the interpolated player so turning, zooming, or drawing a
// shadow from the sun's camera cannot change which details are present.
export const groundFocus={value:new T.Vector2()};
export function fadeDetail(shader,from=8,to=12){
  shader.uniforms.groundFocus=groundFocus;
  shader.vertexShader='uniform vec2 groundFocus;\n'+shader.vertexShader.replace(
    '#include <project_vertex>',`
    transformed*=1.-smoothstep(${from}.,${to}.,distance(instanceMatrix[3].xz,groundFocus));
    #include <project_vertex>`);
}
