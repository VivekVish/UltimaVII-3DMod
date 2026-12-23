import * as T from 'three';
import {mergeGeometries} from './lib/utils/BufferGeometryUtils.js';

// The bend lies in the Y/Z plane before the wrist turns outwards.
// Sweep a flattened section around the bend, narrowing into a polished point.
function iron(){
  const path=[
    [-52,0,19,0x393536],[-67,0,18,0x515256],[-75,0,17,0x717780],
    [-95,-1,15,0x989fa6],[-131,-6,16,0x858c94],[-157,-8,17,0x747d86],
    [-176,-5,17,0x818991],[-191,2,17,0x929ba4],[-204,13,17,0x989fa7],
    [-213,27,16,0xa6acb2],[-219,44,16,0x9aa3ac],[-220,61,15,0x929ba4],
    [-216,79,14,0x919ba6],[-208,94,14,0x9da8b1],[-196,106,13,0xadb8c1],
    [-182,113,12,0xbec7d0],[-167,115,11,0xcad4dd],[-154,114,9,0xd9e2ea],
    [-139,109,6,0xdfe7ed],[-126,100,3,0xe4edf2],[-114,88,0,0xf8fbff]
  ];
  const p=[],colors=[],index=[],n=12;
  for(const [i,[y,z,r,tint]] of path.entries()){
    const a=path[i-1]||path[i],b=path[i+1]||path[i];
    const dy=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dy,dz);
    for(let j=0;j<n;j++){
      const t=2*Math.PI*j/n,d=r*Math.sin(t)/len;
      p.push(.81*r*Math.cos(t),y-dz*d,z+dy*d);
      const bevel=j===9?1.22:j===3?.76:1;
      new T.Color(tint).multiplyScalar(bevel).toArray(colors,colors.length);
      if(i){
        const s=n*i+j,e=n*i+(j+1)%n;
        index.push(s-n,s,e,e,e-n,s-n);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g.rotateY(-.71);
}

export function pirateHook(){
  const group=new T.Group();
  // Radii and wrist heights in millimetres. Keep each finish to one draw.
  const turn=profile=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),24);
  const add=(geometry,color,metalness,roughness)=>{
    const mat=new T.MeshStandardMaterial({color,metalness,roughness,vertexColors:!!geometry.attributes.color});
    const mesh=new T.Mesh(geometry.scale(.001,.001,.001),mat);
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  };
  add(turn([[0,-36],[51,-36],[56,-30],[56,-10],[55,-7],[56,0],[59,27],
    [61,42],[60,48],[63,81],[64,93],[63,98],[67,112],[68,130],[66,135],
    [62,137],[55,136],[53,128]]),0x583023,.04,.79);
  const bronze=[
    turn([[64,106],[67,106],[69,110],[69,125],[68,128],[66,129]]),
    turn([[53,-36],[57,-34],[58,-30],[58,-13],[57,-10],[54,-10]]),
    turn([[21,-65],[25,-64],[26,-60],[25,-56],[21,-55]])
  ];
  for(let i=0;i<8;i++){
    const a=Math.PI*i/4;
    for(const [r,y] of [[68,117],[57,-22]]){
      bronze.push(new T.SphereGeometry(4.4,8,5).translate(r*Math.sin(a),y,r*Math.cos(a)));
    }
  }
  add(mergeGeometries(bronze),0xbc8241,.52,.36);
  bronze.forEach(g=>g.dispose());
  add(turn([[0,-62],[21,-62],[23,-54],[33,-51],[44,-44],[51,-39],[54,-35],[54,-31]]),0x606066,.58,.4);
  add(iron(),0xffffff,.47,.29);
  group.userData.dispose=()=>{
    for(const mesh of group.children){mesh.geometry.dispose();mesh.material.dispose();}
  };
  return group;
}
