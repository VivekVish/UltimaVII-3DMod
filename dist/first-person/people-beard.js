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
  return attach(portrait,strands,hair(portrait.material[0].map,silver),'Beard fringe',open,lift);
}

function attach(portrait,strands,material,name,open,lift){
  strands.morphTargetsRelative=true;
  strands.morphAttributes.position=[open,lift].map(arr=>new T.Float32BufferAttribute(arr,3));
  const mesh=new T.Mesh(strands,material);
  mesh.name=name;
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

const whiskers=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
// Sample the fitted upper lip by triangle area. Each tapered wisp carries
// the jaw and smile of its root, including the ends beyond the cheeks.
export function handlebar(portrait,{lips,width},style,id){
  const {attributes:{position:p},index,groups,morphAttributes}=portrait.geometry;
  const [jaw,,,smile]=morphAttributes.position;
  const color=new T.Color(style.hair),positions=[],colors=[],normals=[],open=[],lift=[],indices=[];
  let seed=id;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<groups[0].count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    if(p.getZ(a)<.34||Math.abs(p.getX(a))>width+.09||Math.abs(p.getY(a)-lips-.06)>.12)continue;
    const area=(p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-(p.getX(c)-p.getX(a))*(p.getY(b)-p.getY(a));
    const count=Math.floor(area*17200+random());
    for(let j=0;j<count;j++){
      const r=Math.sqrt(random()),s=r*random();
      const at=(attr,k)=>attr.array[3*a+k]*(1-r)+attr.array[3*b+k]*(r-s)+attr.array[3*c+k]*s;
      const x=at(p,0),y=at(p,1),z=at(p,2),u=Math.abs(x)/width;
      const h=(y-lips)/width+.28*u*u;
      if(u>1.08||h<.21||h>.59||z<.34)continue;
      const reach=(.37+.22*random())*(.52+.68*u);
      const side=Math.sign(x),radius=.01+.01*random(),light=.24+.58*random()**2;
      for(let k=0;k<=5;k++){
        const t=k/5,arc=Math.sin(t*Math.PI),tip=u*u*t*t;
        const centre=y+width*(-t*(.204+.122*u)+style.handlebar*tip*t);
        const shade=light*(.45+.41*arc+.44*t);
        const base=positions.length/3;
        for(const edge of [-1,1]){
          // Reverse the ribbon on the left so both halves face forward.
          positions.push(x+side*width*t*reach,centre+side*edge*width*radius*(1-t*t),
            z+width*(.131*arc+.05*t-.21*u*t));
          colors.push(color.r*shade,color.g*shade,(color.b+.012)*shade);
          normals.push(side*.36*u,.65-h,.92);
          for(let d=0;d<3;d++){open.push(at(jaw,d));lift.push(at(smile,d));}
        }
        if(k)indices.push(base-2,base,base-1,base-1,base,base+1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  for(const [key,data] of [['position',positions],['normal',normals],['color',colors]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,3));
  return attach(portrait,g,whiskers,'Handlebar moustache',open,lift);
}
