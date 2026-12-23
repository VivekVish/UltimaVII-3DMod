import * as T from 'three';

const {smoothstep}=T.MathUtils;
const finishes=new WeakMap();

// Take pigment directly from the roots in the source texture. Leave
// skin, lips and gaps in the beard exposed. One material per source map.
function hair(map,silver){
  if(finishes.has(map))return finishes.get(map);
  const m=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.72,side:T.DoubleSide,
    transparent:true,opacity:silver ? .54 : .74,forceSinglePass:true,depthWrite:false});
  m.customProgramCacheKey=()=>silver?'silver-whiskers':'dark-whiskers';
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 base=diffuseColor.rgb;
      ${silver?`if(base.g<.21||base.g<base.r*.62)discard;`:
        `if(base.r>.085||base.r>base.g*2.2)discard;
        diffuseColor.rgb+=vec3(.016,.012,.009);`}
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;
    `);
  };
  finishes.set(map,m);
  return m;
}

// Form the softer edge of a full beard with tapering guard hairs. Use
// the fitted geometry after the lip cut so roots follow the exact jaw.
export function beardFringe(portrait,silver,seed,russet=false){
  const g=portrait.geometry;
  const {position:p,normal:n,color,uv}=g.attributes;
  const [jaw,,,smile]=g.morphAttributes.position;
  const positions=[],normals=[],colors=[],texcoords=[],open=[],lift=[];
  const out=new T.Vector3(),side=new T.Vector3(),root=new T.Vector3(),tip=new T.Vector3();
  let state=1451+seed*191;
  const random=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<p.count;i++){
    root.fromBufferAttribute(p,i);
    const x=Math.abs(root.x),y=root.y,z=root.z;
    // The two busts have different origins, scales and beard lengths.
    if(silver){
      if(y<-.255||z<.24||y>.199-.063*(1-smoothstep(x,.065,.18)))continue;
    }else if(y>-.13+.215*smoothstep(x,.245,.426)||z<.224||y<-.806)continue;
    if(!silver&&x<.215&&y>-.31+.18*smoothstep(x,.09,.215))continue;
    out.fromBufferAttribute(n,i);
    if(out.z<-.125||out.y>.43||random()>.71)continue;
    const sign=Math.sign(root.x),wave=Math.sin(root.x*44+y*7);
    const above=smoothstep(y,silver ? .067 : -.42,silver ? .155 : -.22);
    const len=(silver ? .026 : .033)*(.33+random())*(1-.43*above);
    const k=sign*(.23*wave-.28*smoothstep(x,.11,.41))+.39*(random()-.5);
    tip.set(k,-1,.34*(random()-.56)).addScaledVector(out,.34+random()*.31);
    side.crossVectors(out,tip).normalize().multiplyScalar((silver ? .0021 : .0031)*(.55+random()));
    tip.multiplyScalar(len);
    const light=.58+.68*random()**2;
    for(let j=-1;j<=1;j++){
      const f=j===0?1:0,shade=light*(.72+.68*f);
      const dx=root.x+f*tip.x+j*side.x,dy=y+f*tip.y+j*side.y,dz=z+f*tip.z+j*side.z;
      positions.push(dx,dy,dz);
      if(russet)colors.push(4.4*shade,2.58*shade,1.33*shade);
      else colors.push(color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade);
      texcoords.push(uv.getX(i),uv.getY(i));
      normals.push(out.x,out.y,out.z);
      open.push(jaw.getX(i),jaw.getY(i),jaw.getZ(i));
      lift.push(smile.getX(i),smile.getY(i),smile.getZ(i));
    }
  }
  const strands=new T.BufferGeometry();
  for(const [key,array,size] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',texcoords,2]])
    strands.setAttribute(key,new T.Float32BufferAttribute(array,size));
  strands.morphTargetsRelative=true;
  strands.morphAttributes.position=[open,lift].map(arr=>new T.Float32BufferAttribute(arr,3));
  const mesh=new T.Mesh(strands,hair(portrait.material[0].map,silver));
  mesh.name='Beard fringe';
  mesh.receiveShadow=true;
  mesh.onBeforeRender=()=>{
    mesh.morphTargetInfluences[0]=portrait.morphTargetInfluences[0];
    mesh.morphTargetInfluences[1]=portrait.morphTargetInfluences[3];
  };
  const detail=new T.LOD();
  detail.addLevel(mesh,0);
  detail.addLevel(new T.Group(),6);
  portrait.add(detail);
  return ()=>strands.dispose();
}
