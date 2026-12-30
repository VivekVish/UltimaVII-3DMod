import {Group,Mesh,MeshBasicMaterial,Vector3,SphereGeometry,TubeGeometry,CatmullRomCurve3,MathUtils,AdditiveBlending} from 'three';

// Positions in the fitted head's bind pose. Follow the lower lid, the
// rise of the cheek and the edge of the beard before breaking free.
const path=new CatmullRomCurve3([
  new Vector3(.039,1.913,.094),new Vector3(.041,1.891,.096),
  new Vector3(.045,1.868,.099),new Vector3(.047,1.85,.102),
  new Vector3(.046,1.832,.106),new Vector3(.044,1.81,.106)
]);

export function createTear(wardrobe){
  const group=new Group(),sphere=new SphereGeometry(1,16,12);
  group.name='Trent tear';
  wardrobe.add(group);
  const glow=color=>new MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:AdditiveBlending});
  function bead(color,order){
    const mesh=new Mesh(sphere,glow(color));
    mesh.renderOrder=order;
    group.add(mesh);
    return mesh;
  }
  const drop=bead(0x6de4ff,4),glint=bead(0xf5ffff,5),heat=bead(0xff7636,2);
  drop.name='Falling tear';
  const wet=new Mesh(new TubeGeometry(path,24,.0017,6),glow(0xace9ff));
  wet.matrixAutoUpdate=false;
  wet.renderOrder=3;
  group.add(wet);
  const release=new Vector3(),end=new Vector3();
  let falling=false;
  function update(p,head,strike,working){
    group.visible=p?.drop!=null;
    if(!group.visible){falling=false;return;}
    const {drop:u,fall,contact,lean}=p;
    wet.matrix.copy(head);
    wet.matrixWorldNeedsUpdate=true;
    wet.geometry.setDrawRange(0,Math.floor(24*u)*36);
    wet.material.opacity=.54*(1-MathUtils.smoothstep(fall,.13,1));
    end.copy(strike);
    end.x*=1-.48*lean;
    end.z*=1-.48*lean;
    heat.visible=working;
    heat.position.copy(end);
    heat.scale.set(.065,.014,.037);
    heat.material.opacity=.7*MathUtils.smoothstep(u,.05,.7)*(1-MathUtils.smoothstep(contact,0,.85));
    if(!working)end.y=-.1;
    drop.visible=glint.visible=fall<1;
    if(!fall){
      falling=false;
      path.getPointAt(u,drop.position).applyMatrix4(head);
    }else{
      // Once clear of his face the drop no longer follows his breathing.
      if(!falling)path.getPointAt(1,release).applyMatrix4(head);
      falling=true;
      drop.position.lerpVectors(release,end,fall);
      drop.position.y=MathUtils.lerp(release.y,end.y,fall*fall);
    }
    const r=.009*MathUtils.smoothstep(p.tear,0,.38)*(1+.23*u);
    drop.scale.set(r,r*(1.24+.62*fall),r);
    drop.material.opacity=.54;
    glint.scale.set(r*.46,r*.62,r*.44);
    glint.position.copy(drop.position);
    glint.position.x+=r*.48;
    glint.position.y+=r*.4;
    glint.position.z+=r*.72;
  }
  function dispose(){
    group.removeFromParent();
    for(const child of group.children)child.material.dispose();
    wet.geometry.dispose();
    sphere.dispose();
  }
  return {update,dispose};
}
