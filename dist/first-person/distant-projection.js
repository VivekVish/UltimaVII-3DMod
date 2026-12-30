// The backdrop has its own depth buffer. Use the aerial landscape's
// uniform scale for terrain, mountains, trees and buildings alike.
// Scaling by vertex distance bends wide walls across their narrower panes.
export const distantProjection=`
  vec4 projectDistant(vec3 point){
    vec3 ray=point-cameraPosition;
    return projectionMatrix*vec4(mat3(viewMatrix)*ray*.2,1.);
  }`;
