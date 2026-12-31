import * as T from 'three';
import {construction,batchGeometry} from './arch-geometry.js';
import {offering} from './arch-offerings.js';
import {smithy,bellowsGrip} from './arch-smithy.js';

// The smith's source primitive has the forearms, tool, apron and gloves
// welded together. Keep the original off duty. On shift, substitute the
// working sleeves below the shoulder and cover the cut with a leather bib.
function separate(geometry,zorn){
  const p=geometry.attributes.position,index=geometry.index,a=index.array;
  let end=a.length;
  for(let i=0;i<end;){
    const l=a[i],m=a[i+1],r=a[i+2];
    const x=(p.getX(l)+p.getX(m)+p.getX(r))/3;
    const y=(p.getY(l)+p.getY(m)+p.getY(r))/3;
    const z=(p.getZ(l)+p.getZ(m)+p.getZ(r))/3;
    const width=Math.abs(x-.107);
    if(zorn&&width>.272&&y>.095 || width>.35&&y<.415&&y>-.4 || x<-.423 || z>.139&&y<.525 ||
        y>-.269&&y<.107&&z>-.059 || y<.272&&width>.263&&y>-.011 ||
        y<.17&&y>-.31&&Math.abs(y+.293*x+.035)<.125&&z>.013-.26*x ||
        x>.417&&y<.29&&y>-.33&&z>-.23){
      end-=3;
      a.copyWithin(i,end,end+3);
      a[end]=l;a[end+1]=m;a[end+2]=r;
    }else i+=3;
  }
  index.needsUpdate=true;
  return end;
}

const {PI,sin,cos}=Math;
const down=new T.Vector3(0,-1,0);
const up=new T.Vector3(0,1,0);
const dark=0x281b18, leather=0x593726, welt=0x815037, stitch=0xb88352;
const brass=0xb79258, shirt=0x1d1b1a, rolled=0x403835, linen=0xada48f;

function apron(b){
  const band=(c,y,w,d,h,taper=1)=>{
    b.primitive(new T.CylinderGeometry(.5,taper*.5,1,36))('iron',c,.102,y,-.208,w,h,d);
  };
  band(0x362622,-.106,.568,.542,.447,1.18);
  band(0x452f26,-.11,.574,.551,.413,1.18);
  band(dark,.029,.609,.591,.124);
  band(0x5d3926,.029,.616,.598,.091);
  for(const s of [-1,1]){
    b.beam('iron',brass,.102,.029+s*.048,.098,.132,.016,.022);
    b.beam('iron',brass,.102+s*.059,.029,.098,.015,.102,.022);
    band(welt,.029+s*.042,.617,.601,.004);
    for(let j=0;j<4;j++){
      const a=.43+j*.137;
      b.ball('iron',j?dark:brass,.102+s*.307*sin(a),.029,.298*cos(a)-.208,.014,.014,.014);
    }
    b.beam('iron',dark,.102+s*.091,.029,.085,.028,.125,.023,0,0,s*.27);
    b.beam('iron',leather,.102+s*.091,.029,.089,.022,.115,.023,0,0,s*.27);
  }
  b.beam('iron',brass,.077,.029,.103,.084,.01,.014);
  // Patch pocket under the girdle, with an inset row of stitching.
  b.beam('iron',dark,.143,-.173,.09,.282,.207,.063,0,-.13);
  b.beam('iron',leather,.143,-.172,.096,.268,.192,.063,0,-.13);
  b.beam('iron',welt,.143,-.095,.117,.276,.015,.016);
  for(let j=0;j<13;j++)b.block('iron',stitch,.021+j*.0202,-.25,.139,.012,.003,.002);
  for(const s of [-1,1])b.ball('iron',brass,.143+s*.117,-.117,.121,.014,.014,.01);
}

// Unit-length segments have their local -Y axis along the arm. Rolled
// linen at the elbow covers the seam through the full pumping stroke.
function upperArm(b,zorn){
  const ring=(c,y,w,h)=>b.cylinder('iron',c,0,-y,0,w,h,w);
  if(zorn){
    // Fit the rounded cap beneath the new shoulder cloth. Work in the
    // arm's scaled coordinates so a raised hammer pulls up the seam.
    const profile=[[.126,-.593],[.132,-.56],[.128,-.532],[.14,-.506],[.142,-.487],
      [.136,-.438],[.149,-.394],[.143,-.363],[.154,-.302],[.151,-.227],
      [.146,-.142],[.14,-.058],[.13,.029],[.107,.12],[.079,.183],[.043,.222],[0,.23]];
    const shape=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),32);
    const p=shape.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const fold=.024*sin(81*x-43*z+4*y)+.021*sin(24*y+7*z);
      p.setXYZ(i,x*(1+fold),y+.08*z,z*(1+fold));
    }
    shape.computeVertexNormals();
    b.primitive(shape)('iron',0x211a17,0,0,0,1,1,1);
  }else{
    b.ball('iron',shirt,0,-.31,0,.323,1.18,.343);
    ring(shirt,.498,.294,.413);
  }
  ring(dark,.633,.321,.196);
  ring(rolled,.621,.331,.145);
  ring(0x69594b,.685,.332,.033);
  ring(linen,.814,.248,.251);
  b.ball('iron',linen,0,-.952,0,.233,.596,.232);
}

function forearm(b,k){
  b.ball('iron',linen,0,-.189,0,.24,.896,.243);
  const gauntlet=b.primitive(new T.CylinderGeometry(.138,.071,.563,18));
  gauntlet('iron',leather,0,-.55,0,1,1,1);
  for(const [pos,w,c] of [[.276,.277,dark],[.306,.289,welt],[.346,.279,leather],
    [.68,.199,dark],[.719,.196,welt],[.758,.185,dark]]){
    b.cylinder('iron',c,0,-pos,0,w,.05,w);
  }
  for(let i=0;i<4;i++)b.ball('iron',stitch,k*(.119-.008*i),-.394-i*.069,0,.012,.035,.013);
  b.ball('iron',brass,.099*k,-.72,0,.019,.046,.019);
}

function glove(b,k){
  b.ball('iron',leather,0,.025,-.009,.183,.145,.142);
  for(let i=0;i<4;i++){
    const x=k*(.058-i*.039);
    b.ball('iron',dark,x,-.016,.036,.043,.105,.064);
    b.ball('iron',leather,x,-.006,.043,.04,.085,.055);
    b.ball('iron',welt,x,.029,.041,.039,.035,.041);
  }
  b.ball('iron',leather,-k*.067,.005,-.05,.066,.117,.074,-k*.67);
}

const smithCloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.79});
const shoulderPoint=(v,k)=>v.set(.104+.388*k,.472,-.247);
function workClothes(root,trunk,zorn,group,cloth=smithCloth){
  function piece(name,draw,parent=group){
    const b=construction();
    draw(b);
    const g=batchGeometry(b.finish()[0]);
    const mesh=new T.Mesh(g,cloth);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.name=name;
    parent?.add(mesh);
    return mesh;
  }
  const bib=piece('Work apron',apron,root);
  bib.position.copy(root.pivot).negate();
  const lining=piece('Sleeve lining',b=>{
    b.ball('iron',zorn?0x221b18:shirt,.105,.321,-.215,.746,.561,.497);
    b.cylinder('iron',0x362622,.105,.195,-.213,.553,.273,.501);
  },trunk);
  lining.position.copy(trunk.pivot).negate();
  const arms=[-1,1].map(k=>({
    k,upper:piece('Rolled sleeve',b=>upperArm(b,zorn)),fore:piece('Leather cuff',b=>forearm(b,k)),
    hand:piece('Work glove',b=>glove(b,k))
  }));
  return {bib,lining,arms,piece};
}

// A body never needs the original hammer again. Trim its own index so
// the hidden tool cannot prop up the smith when measuring floor contact.
export function fallenSmith(skin,root,trunk,sides,zorn){
  const g=skin.geometry,count=separate(g,zorn);
  g.setIndex(new T.BufferAttribute(g.index.array.subarray(0,count),1));
  const {bib,lining,arms}=workClothes(root,trunk,zorn);
  const pieces=[bib,lining];
  for(const {k,upper,fore} of sides){
    const arm=arms[k>0?1:0];
    shoulderPoint(upper.position,k).sub(trunk.pivot);
    fore.position.set(0,-.368,0);
    upper.add(arm.upper);
    fore.add(arm.fore,arm.hand);
    arm.upper.scale.y=.368;
    arm.fore.scale.y=.414;
    arm.hand.position.y=-.414;
    arm.hand.rotation.set(.12,k*1.1,0);
    pieces.push(arm.upper,arm.fore,arm.hand);
  }
  // The scan stands behind its origin to leave room for the hammer.
  // Centre the skin and fittings on the hip, knee and ankle pivots.
  const offset=.2;
  g.translate(0,0,offset);
  bib.position.z+=offset;
  for(const part of trunk.children)if(part.isMesh||part.children.length)part.position.z+=offset;
  return pieces;
}

export function smithRig(skin,root,trunk,zorn=false){
  const count=separate(skin.geometry,zorn);
  const group=new T.Group(),cloth=smithCloth.clone();
  skin.add(group);
  const {bib,lining,arms,piece}=workClothes(root,trunk,zorn,group,cloth);
  // Keep the handheld models identical to the corresponding world objects.
  // Their painted batches can share a single draw on a moving worker.
  function prop(shape,frame,grip){
    return piece('Workshop '+shape,b=>{
      b.origin(grip,-.043,0);
      const one=draw=>(_,...args)=>draw('iron',...args);
      const tool={...b,primitive:g=>one(b.primitive(g)),shade(){}};
      for(const fn of ['tower','beam','cylinder','block','box','ball','ring'])tool[fn]=one(b[fn]);
      const o={shape,frame};
      if(shape===623)offering(tool,o);
      else smithy(tool,o,1,.5,1);
    });
  }
  const hammer=prop(623,3,.299),tongs=prop(994,3,.279);
  const stock=new T.Group(),hot=new T.MeshBasicMaterial({vertexColors:true});
  // Keep the tongs and iron rigid across the smiths' different body scales.
  // The opposing jaws are .38 along the tool, .279 beyond the grip origin.
  const handle=new T.Group(),size=.895,jaws=.279+.38,blank=jaws+.455;
  group.add(handle);
  handle.add(tongs);
  hot.color.setRGB(2.7,2.7,2.7);
  group.add(stock);
  let stockFrame=0;
  function carry(frame){
    stock.visible=frame>0;
    if(!frame||stockFrame===frame)return;
    stockFrame=frame;
    for(const m of stock.children)m.geometry.dispose();
    stock.clear();
    const b=construction();
    smithy(b,{shape:668,frame:frame-1},1,.5,1);
    for(const batch of b.finish()){
      const steel=new T.Mesh(batchGeometry(batch),batch.finish==='flame'?hot:cloth);
      steel.name='Workpiece';
      stock.add(steel);
    }
  }
  const shoulder=new T.Vector3(),elbow=new T.Vector3(),axis=new T.Vector3(),pole=new T.Vector3();
  const point=new T.Vector3(),grip=new T.Vector3();
  const orient=new T.Quaternion(.5,.5,.5,-.5);
  function align(mesh,a,b){
    mesh.position.copy(a);
    axis.subVectors(b,a);
    mesh.scale.y=axis.length();
    mesh.quaternion.setFromUnitVectors(down,axis.normalize());
  }
  // The elbow follows the intersection of two spheres. A small outward
  // pole keeps the bent elbow clear of the apron and prevents flips.
  function solve(arm){
    const {k,hand}=arm;
    shoulderPoint(shoulder,k).sub(trunk.pivot)
      .applyQuaternion(trunk.quaternion).add(trunk.position).add(root.position);
    axis.subVectors(hand.position,shoulder);
    const d=Math.max(.04,axis.length());
    axis.normalize();
    const along=(d*d+.368*.368-.414*.414)/(2*d);
    const radius=Math.sqrt(Math.max(0,.368*.368-along*along));
    pole.set(k*.52,-.73,-.86);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(pole,radius);
    align(arm.upper,shoulder,elbow);
    align(arm.fore,elbow,hand.position);
  }
  function pose(m,context,step,framed,soles){
    const actor=context?.actor,s=m.smith;
    const active=!!s&&!m.sitting&&!m.kneel&&m.sleep<.2&&!context.battle;
    group.visible=bib.visible=lining.visible=active;
    skin.geometry.setDrawRange(0,active?count:Infinity);
    trunk.position.y=trunk.pivot.y-root.pivot.y;
    // The donor's feet are offset from the origin because the original
    // prop extends far to the side. Centre the working stance over its
    // tile to reach the handle without lengthening the forearms.
    skin.position.x=active?-.102*skin.scale.x:0;
    skin.position.z=active?.196*skin.scale.z:0;
    if(!active)return;
    for(const sole of soles){
      sole.x+=skin.position.x;
      sole.z+=skin.position.z;
    }
    const {pump,press,lift,hit,work,reach,bend,dip}=s;
    const over=T.MathUtils.smoothstep(dip,0,.51),lower=T.MathUtils.smoothstep(dip,.35,1);
    const bath=dip&&context.station?.shape===719?context.station:null;
    let extension=0;
    if(bath){
      const {x,y,w,d}=bath;
      const dx=Math.max(0,actor.x-x,x-w+1-actor.x);
      const dz=Math.max(0,actor.y-y,y-d+1-actor.y);
      extension=T.MathUtils.clamp(Math.hypot(dx,dz)-.54,.46,.884);
    }
    trunk.rotation.x+=.85*bend;
    trunk.rotation.y+=-.161*lift+.128*hit;
    trunk.position.y-=.418*bend;
    const tool=actor.tool;
    hammer.visible=tool===623&&!framed;
    tongs.visible=tool===994&&!framed;
    carry(framed?0:actor.stock||0);
    if(pump>.001)bellowsGrip(press,grip);
    for(const arm of arms){
      const {k,hand}=arm;
      const right=k<0;
      // The two grips are computed in the smith's ground frame, then
      // converted back through the individual actor's height and girth.
      const sway=step*k;
      point.set(.476*k,.765+.032*sway,.102-.205*sway);
      if(right&&(tongs.visible||stock.visible))point.set(-.334,1.072,.253);
      point.x+=reach*(right?.183:-.071);
      point.y+=reach*(right?.13:.058)-lower*(right?0:.095);
      point.z+=reach*(right?.39:.25);
      if(right&&tongs.visible&&stock.visible){
        point.y+=.102;
        point.lerp(grip.set(-.083,1.575,extension),over);
      }
      if(work>.001){
        point.x+=(right?-.208+.264*hit-.073*lift-point.x:-.065)*work;
        point.y+=(right?1.05+.64*lift-.331*hit-point.y:.176)*work;
        point.z+=(right?.363-.15*lift+.192*hit-point.z:.345)*work;
      }
      if(pump>.001){
        // The native schedule plants the worker two tiles east of the
        // final tile of the two-tile bellows, facing the handle.
        point.x+=(.119*k-point.x)*pump;
        point.y+=(grip.y-point.y)*pump;
        point.z+=(2.5-grip.x-point.z)*pump;
      }
      hand.position.copy(point).sub(skin.position).divide(skin.scale);
      hand.rotation.set(.31-.56*pump-.54*lift,k*(1-pump)*1.31,0);
      solve(arm);
    }
    const hand=arms[0].hand;
    if(hammer.visible){
      const angle=-.52-1.013*lift+.52*hit;
      hammer.position.copy(hand.position);
      hammer.rotation.set(angle,0,0);
      hammer.quaternion.multiply(orient);
      hammer.scale.setScalar(.69);
      hand.rotation.set(angle,-PI/2,0);
    }else if(tongs.visible){
      let angle=stock.visible?.035:.21+.215*reach,yaw=0;
      if(bath){
        // Use the real bath footprint, including diagonal approaches.
        // Aim through a point inside both wooden rails. Hold the iron
        // above the rim until the hand has cleared the near corner.
        const {x,y,z,w,d}=bath;
        const inset=(p,n,v)=>T.MathUtils.clamp(v,p-n+1.38,p-.38);
        point.set(inset(x,w,actor.x),z*.5+Math.max(.39,.2*s.level),inset(y,d,actor.y));
        skin.parent.worldToLocal(point);
        grip.copy(hand.position).multiply(skin.scale).add(skin.position);
        point.sub(grip);
        yaw=over*Math.atan2(point.x,point.z);
        const slope=Math.asin(T.MathUtils.clamp(-point.y/((blank+.715)*size),0,.84));
        angle+=(slope-angle)*lower;
      }
      handle.position.copy(hand.position);
      handle.scale.setScalar(size).divide(skin.scale);
      tongs.rotation.set(angle,yaw,0,'YXZ');
      tongs.quaternion.multiply(orient);
      hand.rotation.set(angle,0,0);
      hand.rotateY(-PI/2);
      hand.rotateOnWorldAxis(up,yaw);
    }
    if(stock.visible){
      if(tongs.visible){
        if(stock.parent!==handle)handle.add(stock);
        stock.scale.setScalar(1);
        stock.position.set(0,0,0);
        stock.quaternion.copy(tongs.quaternion);
        stock.translateX(blank);
        stock.translateY(-.034);
        if(bath?.steamAt){
          const surface=bath.z*.5+.22+.2*s.level;
          stock.localToWorld(point.set(.715,.034,0));
          hand.getWorldPosition(grip);
          if(point.y<surface&&grip.y>surface)
            bath.steamAt(point.lerp(grip,(surface-point.y)/(grip.y-point.y)));
        }
      }else{
        if(stock.parent!==group)group.add(stock);
        stock.scale.setScalar(.79);
        stock.position.copy(hand.position);
        stock.rotation.set(.128,-.74,0);
        stock.translateX(.213);
        stock.translateY(-.027);
      }
    }
  }
  return {pose,dispose(){
    for(const mesh of [bib,lining,tongs,...group.children,...stock.children])mesh.geometry?.dispose();
    group.removeFromParent();bib.removeFromParent();lining.removeFromParent();
    cloth.dispose();hot.dispose();
  }};
}
