import {BufferGeometry,Float32BufferAttribute} from 'three';

// The coif is fitted in portrait space. Each section runs from the left
// temple around the back to the right. The lower edge tucks into the cowl.
const sections=[
  // height, width radius, depth radius, opening, folds
  [1.012,.001,.001,0,0],[1.002,.123,.15,0,.002],[.97,.223,.263,0,.006],
  [.91,.31,.38,0,.009],[.83,.41,.49,0,.014],[.76,.48,.56,0,.016],
  [.718,.509,.596,0,.018],[.692,.519,.609,.34,.02],
  [.635,.544,.632,.591,.021],[.556,.565,.657,.803,.024],
  [.463,.578,.673,.996,.026],[.351,.585,.68,1.129,.031],
  [.229,.577,.686,1.228,.033],[.108,.568,.684,1.271,.04],
  [-.06,.552,.673,1.313,.058],[-.228,.54,.661,1.348,.076],
  [-.418,.558,.677,1.385,.103],[-.589,.594,.711,1.41,.117],
  [-.788,.629,.75,1.443,.116]
];

export function linenVeil(){
  const vertices=[],colors=[],uv=[],indices=[],steps=84;
  const {sin,cos,PI}=Math;
  for(const [row,[y,w,d,start,fold]] of sections.entries()){
    for(let i=0;i<=steps;i++){
      const t=i/steps,angle=start+t*(2*PI-2*start);
      const pleat=.6*cos(12*angle+.97*y)+.27*sin(19*angle-.8*y)+.13*sin(26*angle);
      const rim=start?Math.min(i,steps-i):steps;
      const hem=rim===0?.021:rim===2?.012:0;
      const r=1+fold*pleat+hem;
      vertices.push(w*r*sin(angle),y+fold*.21*sin(angle*5),d*r*cos(angle)-.057);
      const light=(.96+.19*pleat+.06*sin(angle*5+2*y))*(rim===1?.64:rim===0?1.22:1);
      colors.push(light,light,light*(rim===2?.78:1));
      uv.push(t*4,2*y);
      const k=vertices.length/3-1;
      if(i&&row)indices.push(k-steps-2,k-1,k,k-steps-2,k,k-steps-1);
    }
  }
  const mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(vertices,3));
  mesh.setAttribute('color',new Float32BufferAttribute(colors,3));
  mesh.setAttribute('uv',new Float32BufferAttribute(uv,2));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}
