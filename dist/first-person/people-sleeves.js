import * as T from 'three';
import {mergeGeometries} from './lib/utils/BufferGeometryUtils.js';

// These outfits include props in the same GLB primitive as the wearer.
// Put the removable triangles at the end of the actor's private index
// buffer once. No asset mutation or index uploads on equipment changes.
function separate(geometry,warrior){
  const p=geometry.attributes.position,index=geometry.index,ids=index.array;
  let end=ids.length;
  for(let i=0;i<end;){
    const a=ids[i],b=ids[i+1],c=ids[i+2];
    const x=(p.getX(a)+p.getX(b)+p.getX(c))/3;
    const y=(p.getY(a)+p.getY(b)+p.getY(c))/3;
    const z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
    const prop=warrior?
      z>.211||y>.175&&y<.523&&Math.abs(x)>.193&&z>-.128||y>.13&&y<.309&&z>0:
      y>.687&&z<-.11&&Math.abs(x+.38*y-.124)<.065;
    if(prop){
      end-=3;
      ids.copyWithin(i,end,end+3);
      ids[end]=a;ids[end+1]=b;ids[end+2]=c;
    }else i+=3;
  }
  index.needsUpdate=true;
  return end;
}

// The donor warrior's hands and forearms are welded across the front
// of the breastplate. Replace the folded sleeves with articulated ones
// under the original fur mantle when the actor joins the party.
function sleeves(trunk,sides){
  const steel=0x2c3544,edge=0x81888e,trim=0xb99154,leather=0x483229,hide=0x291e1a;
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.57});
  const meshes=[],pieces=[];
  function add(g,tint){
    const c=new T.Color(tint),n=g.attributes.position.count,colors=new Float32Array(3*n);
    for(let i=0;i<n;i++)c.toArray(colors,3*i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    pieces.push(g);
  }
  function oval(c,x,y,z,w,h,d,tilt=0){
    add(new T.SphereGeometry(1,12,8).scale(w,h,d).rotateZ(tilt).translate(x,y,z),c);
  }
  function sleeve(bone){
    const g=mergeGeometries(pieces);
    g.translate(-bone.pivot.x,-bone.pivot.y,-bone.pivot.z);
    const item=new T.Mesh(g,material);
    item.name='Articulated sleeve';
    item.castShadow=item.receiveShadow=true;
    bone.add(item);meshes.push(item);pieces.length=0;
  }
  // Close the formerly occluded gap between the belt and breastplate.
  function girdle(c,y,w,r,d,h){
    add(new T.CylinderGeometry(w,r,h,36).scale(1,1,d/w).translate(0,y,0),c);
  }
  girdle(hide,.351,.235,.226,.131,.22);
  girdle(leather,.228,.223,.232,.178,.15);
  for(const y of [.174,.23,.286]){
    girdle(hide,y,.232,.234,.189,.025);
    girdle(leather,y+.007,.233,.234,.19,.007);
    for(const k of [-1,1])oval(trim,.136*k,y,.156,.007,.007,.007);
  }
  girdle(leather,.115,.229,.238,.186,.084);
  for(const y of [.079,.15])girdle(hide,y,.239,.239,.195,.014);
  for(const y of [.083,.148])add(new T.BoxGeometry(.102,.01,.02).translate(0,y,.197),trim);
  for(const k of [-1,1]){
    add(new T.BoxGeometry(.009,.068,.02).translate(k*.047,.115,.197),trim);
    for(let j=0;j<3;j++){
      const a=.41+.194*j;
      oval(trim,.235*k*Math.sin(a),.116,.189*Math.cos(a),.009,.009,.009);
    }
  }
  sleeve(trunk);
  for(const {k,upper,fore} of sides){
    const x=.316*k;
    function band(c,y,z,w,r,h){
      add(new T.CylinderGeometry(w,r,h,20).rotateX(-.24).translate(x,y,z),c);
    }
    oval(hide,x,.39,.013,.078,.191,.076);
    oval(steel,x,.492,.001,.098,.074,.105);
    for(let j=0;j<3;j++){
      const y=.365+.048*j,z=.023-.01*j;
      band(steel,y,z,.089,.098,.066);
      band(edge,y-.026,z+.006,.099,.1,.008);
      oval(trim,x+.094*k,y-.008,z,.006,.01,.01);
    }
    oval(steel,.309*k,.27,.023,.089,.087,.091);
    oval(trim,.392*k,.268,.022,.012,.032,.036);
    oval(hide,.402*k,.268,.022,.007,.019,.022);
    sleeve(upper);
    band(leather,.219,.039,.073,.067,.125);
    band(steel,.132,.063,.077,.056,.17);
    for(const y of [.057,.191]){
      const z=.098-.263*y,r=y>.1?.078:.062;
      band(hide,y,z,r+.002,r,.035);
      band(trim,y,z,r+.003,r+.003,.009);
      oval(edge,x+k*r,y,z,.008,.011,.011);
    }
    band(hide,.02,.094,.062,.053,.051);
    oval(leather,.341*k,-.041,.1,.044,.067,.063);
    for(let j=0;j<4;j++){
      const y=.008-j*.03;
      oval(hide,.318*k,y,.146,.04,.017,.025);
      oval(steel,.34*k,y,.159,.019,.015,.016);
    }
    oval(leather,.282*k,-.021,.104,.022,.043,.028,.59*k);
    sleeve(fore);
  }
  return {meshes,material};
}

export function freeSleeves(trunk,sides,body){
  const warrior=body==='warrior';
  if(!warrior&&body!=='archer')return;
  let count,arms,cut=false;
  function pose(outfit){
    const hide=!!outfit;
    if(hide===cut)return;
    const geometry=trunk.parent?.parent?.geometry;
    if(!geometry)return;
    cut=hide;
    count??=separate(geometry,warrior);
    geometry.setDrawRange(0,hide?count:Infinity);
    if(warrior){
      arms??=sleeves(trunk,sides);
      for(const mesh of arms.meshes)mesh.visible=hide;
    }
  }
  return {pose,dispose(){
    pose(null);
    if(!arms)return;
    for(const item of arms.meshes){item.removeFromParent();item.geometry.dispose();}
    arms.material.dispose();
    arms=null;
  }};
}
