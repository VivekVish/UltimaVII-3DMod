import * as T from 'three';
import {roofs} from './arch-roofs.js';
import {isDeck,isStair} from './stairs.js';

// Keep the same shelter boundary for falling drops, impacts and wet
// materials. Exult footprints extend north and west of their anchor.
const side=128;
export const coverUniforms={roofMap:{value:null},roofOrigin:{value:new T.Vector2()}};
export const coverShader=`
  uniform sampler2D roofMap;
  uniform vec2 roofOrigin;
  float roofHeight(vec2 worldXZ){
    vec2 cell=(worldXZ-roofOrigin+.5)/${side}.;
    if(any(lessThan(cell,vec2(0.)))||any(greaterThanEqual(cell,vec2(1.))))return 0.;
    return texture2D(roofMap,cell).r*127.5;
  }
`;

export function createCover(){
  const heightMap=()=>new T.DataTexture(new Uint8Array(side*side),side,side,T.RedFormat);
  const map=heightMap(),floor=heightMap(),origin=new T.Vector2();
  const cover=map.image.data,landing=floor.image.data;
  map.needsUpdate=floor.needsUpdate=true;
  function survey(state,structures){
    origin.set(state.x-side/2,state.y-side/2);
    cover.fill(0);
    landing.fill(0);
    for(const o of structures){
      const deck=isDeck(o),shelter=o.z>=4&&(roofs.has(o.shape)||deck);
      const flat=deck||isStair(o);
      if(!shelter&&!flat)continue;
      const roof=o.z+Math.max(o.h,1),top=o.z+o.h;
      const x=o.x-origin.x,z=o.y-origin.y;
      for(let j=Math.max(0,z-o.d+1);j<=z&&j<side;j++){
        for(let i=Math.max(0,x-o.w+1);i<=x&&i<side;i++){
          const k=j*side+i;
          if(shelter)cover[k]=Math.max(cover[k],roof);
          if(flat)landing[k]=Math.max(landing[k],top);
        }
      }
    }
    map.needsUpdate=floor.needsUpdate=true;
    coverUniforms.roofMap.value=map;
    coverUniforms.roofOrigin.value=origin;
  }
  return {map,floor,origin,survey};
}

// Survey the same planks as the cached vessel mesh, in its local frame.
// During a quarter turn Exult has already moved the tiles to their final
// positions. Follow the interpolated model until it catches up.
export function movingDeck(){
  const size=32;
  const map=new T.DataTexture(new Uint8Array(size*size),size,size,T.RedFormat);
  const pose=new T.Vector4(0,0,0,0),center=new T.Vector2();
  let active=false;
  map.needsUpdate=true;
  function survey(aboard,pivot){
    pose.set(0,0,0,0);
    active=false;
    if(!pivot)return;
    const startX=Math.floor(pivot.x)-size/2,startZ=Math.floor(pivot.z)-size/2;
    center.set(pivot.x-startX+.5,pivot.z-startZ+.5);
    const data=map.image.data;
    data.fill(0);
    for(const o of aboard){
      if(o.shape!==680&&o.shape!==700)continue;
      const x=o.x-startX,z=o.y-startZ;
      for(let j=Math.max(0,z-o.d+1);j<=z&&j<size;++j){
        for(let i=Math.max(0,x-o.w+1);i<=x&&i<size;++i){
          const k=j*size+i;
          data[k]=Math.max(data[k],o.z+1);
          active=true;
        }
      }
    }
    if(active)map.needsUpdate=true;
  }
  function move(vessel){
    if(!active)return;
    const angle=vessel.rotation.y;
    pose.set(vessel.position.x,vessel.position.z,Math.cos(angle),Math.sin(angle));
  }
  return {survey,move,uniforms:{deckMap:{value:map},deckPose:{value:pose},deckCenter:{value:center}}};
}
