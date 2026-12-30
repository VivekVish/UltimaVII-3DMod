import * as T from 'three';
import {construction,batchGeometry} from './arch-geometry.js';
import {weddingRing} from './arch-skara.js';

// The original fingers, cuff and hammer shaft are one continuous surface.
// Cut below the gauntlet on a private copy. The wrist must no longer
// inherit even a small fraction of the hammer's motion after release.
function releasedBody(source,both=false){
  const geometry=source.clone();
  const {position:p,skinIndex:joints,skinWeight:weights}=geometry.attributes;
  const cut=new Uint8Array(p.count);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(x<.202&&!both)continue;
    const height=y-.45*z;
    for(let j=0;j<4;j++){
      if(joints.getComponent(i,j)!==1||!weights.getComponent(i,j))continue;
      if(both){
        // Remove the head and haft as well as both welded fists. Keep
        // the blended edges of the sleeves on their own forearm joints.
        const head=x<-.48&&y>1.29,shaft=x>-.31&&z>.12;
        if(x<.202?head||shaft||z>.21:height<=.894)cut[i]=1;
        if(x<-.28&&z>.04){
          // Tuck the edge of the cut inside the flared cuff.
          const tuck=.73*T.MathUtils.smoothstep(z,.04,.195);
          p.setXYZ(i,x+(-.42-x)*tuck,y+(1.092-y)*tuck,Math.min(.21,z));
        }
        joints.setComponent(i,j,x<0?12:17);
        continue;
      }
      if(height<=.894)cut[i]=1;
      // Triangles crossing the cut keep one low vertex at the cuff.
      if(x>.24&&height>.78)joints.setComponent(i,j,17);
    }
  }
  const a=geometry.index.array;
  let end=0;
  for(let i=0;i<a.length;i+=3){
    if(cut[a[i]]+cut[a[i+1]]+cut[a[i+2]]>=2)continue;
    a[end++]=a[i];a[end++]=a[i+1];a[end++]=a[i+2];
  }
  geometry.setDrawRange(0,end);
  return geometry;
}

// The haft, glove and articulated fingers share the smith's ghost shader.
// Each construction batch is one rigid joint, all drawn on one skeleton.
function gloveMesh(builder,body,joints){
  const pos=[],normal=[],uv=[],color=[],skin=[],weights=[],indices=[];
  // Put the exposed haft last so the same glove can let go of it.
  const batches=builder.finish().sort((a,b)=>b.finish-a.finish);
  for(const {finish,vertexData:v,indexData} of batches){
    const base=pos.length/3;
    for(const i of indexData)indices.push(base+i);
    for(let i=0;i<v.length;i+=11){
      // Keep the palm clear of the vanishing hem in the spirit shader.
      pos.push(v[i],v[i+1]+(finish>=2?1:0),v[i+2]);
      normal.push(v[i+3],v[i+4],v[i+5]);
      // Sample the leather on the back of the original glove.
      uv.push(.7857,.7846);
      color.push(v[i+8],v[i+9],v[i+10]);
      skin.push(finish,0,0,0);
      weights.push(1,0,0,0);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.userData.handCount=indices.length-(batches.find(b=>b.finish===0)?.indexData.length??0);
  for(const [key,values,n] of [['position',pos,3],['normal',normal,3],['uv',uv,2],
    ['color',color,3],['skinWeight',weights,4]])g.setAttribute(key,new T.Float32BufferAttribute(values,n));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));
  const mesh=new T.SkinnedMesh(g,body.material);
  const inverse=joints.map((_,i)=>new T.Matrix4().makeTranslation(0,i>=2?-1:0,0));
  mesh.bind(new T.Skeleton(joints,inverse),new T.Matrix4());
  mesh.boundingSphere=body.boundingSphere.clone();
  mesh.name='Trent free glove';
  return mesh;
}

function makeGlove(wardrobe,body,side){
  const b=construction(),palm=new T.Bone(),bones=body.skeleton.bones;
  const outside=side<0;
  const joints=[bones[1],bones[outside?12:17],palm],fingers=[];
  palm.matrixAutoUpdate=false;
  const leather=0x94eaff,edge=0x74b1c5,welt=0xc1fff7;
  const turned=rows=>b.primitive(new T.LatheGeometry(rows.map(row=>new T.Vector2(...row)),18));
  // Restore the exposed haft up to the ferrule. The flared cuff follows
  // the forearm even when the palm turns up to receive Rowena's ring.
  if(!outside){
    turned([[.056,0],[.051,.365],[.052,.39],[.045,.407],[.045,.452]])
      (0,leather,.15,.877,.221,1,1,1,-1.954,0,.39);
    turned([[.043,.43],[.054,.448],[.055,.504],[.049,.528],[0,.53]])
      (0,0xd7ffff,.15,.877,.221,1,1,1,-1.954,0,.39);
  }
  const [x,y,z,roll,pitch]=outside?[-.42,1.092,.25,.033,-1.538]:[.422,.855,.065,-.056,-.422];
  turned([[0,-.052],[.075,-.037],[.083,.004],[.087,.026],[.127,.108],
    [.134,.118],[.132,.141],[0,.147]])(1,leather,x,y,z,1,1,1,roll,pitch);
  for(const [h,width] of [[.01,.177],[.023,.184],[.11,.27]]){
    b.cylinder(1,edge,x-Math.sin(roll)*h,y+Math.cos(pitch)*h,z+Math.sin(pitch)*h,width,.008,width,roll,pitch);
  }
  turned([[0,-.032],[.053,-.027],[.071,.019],[.088,.073],[.09,.125],
    [.083,.152],[.061,.163],[0,.165]])(2,leather,0,0,0,1,1,.62);
  b.ball(2,leather,-.047*side,.062,.028,.092,.126,.067,.32*side);
  b.ball(2,leather,.042*side,.088,.028,.082,.116,.054,-.25*side);
  // Three sections per finger, starting at the base of the thumb or
  // a knuckle. Dark creases stay visible even at full extension.
  for(let i=0;i<5;i++){
    const thumb=i===4,chain=[];
    let parent=palm;
    const origin=thumb?[-.063,.047,.031]:[(i-1.5)*.043,.147-.012*Math.abs(i-1),.001];
    origin[0]*=side;
    const size=[.15,.161,.15,.121,.125][i];
    let length=0;
    for(let j=0;j<3;j++){
      const joint=new T.Bone(),id=joints.push(joint)-1;
      joint.position.set(...(j?[0,length,0]:origin));
      parent.add(joint);parent=joint;chain.push(joint);
      length=size*[.47,.30,.23][j];
      const r=(thumb ? .028 : i===3 ? .021 : .023)*(1-.069*j);
      turned([[0,-r*.77],[r*.84,-r*.5],[r,.006],[r*.97,length*.58],
        [r*.91,length],[r*.65,length+.009],[0,length+.014]])(id,leather,0,0,0,1,1,1);
      if(j)b.cylinder(id,edge,0,.004,0,r*2.018,.003,r*2.018);
      else b.ball(id,welt,0,.012,-r*.84,.009,length*.61,.003);
    }
    fingers.push(chain);
  }
  const glove=gloveMesh(b,body,joints);
  if(outside)glove.name='Trent outside glove';
  wardrobe.add(palm,glove);
  function update(matrix,open,holding=false){
    glove.visible=palm.visible=!!matrix;
    if(!matrix)return;
    glove.geometry.setDrawRange(0,holding?Infinity:glove.geometry.userData.handCount);
    palm.matrix.copy(matrix);
    palm.matrixWorldNeedsUpdate=true;
    const grip=1-open;
    for(let i=0;i<4;i++){
      const [first,second,third]=fingers[i];
      first.rotation.set(.04+grip*1.19,0,side*(1.5-i)*.14*open,'ZXY');
      second.rotation.x=.08+grip*1.47;
      third.rotation.x=.07+grip*1.0;
    }
    const [base,middle,tip]=fingers[4];
    base.rotation.set(.37+.93*grip,0,side*(.94-.97*grip),'ZXY');
    middle.rotation.z=side*(-.33-1.04*grip);
    tip.rotation.z=side*(-.16-.72*grip);
  }
  function dispose(){
    palm.removeFromParent();glove.removeFromParent();
    glove.geometry.dispose();glove.skeleton.dispose();
    palm.traverse(m=>m.geometry?.dispose());
  }
  return {palm,update,dispose};
}

export function createTrentHand(wardrobe,body){
  const source=body.geometry;
  const hand=makeGlove(wardrobe,body,1),{palm}=hand;
  let released,unarmed,outside;
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.33});
  function prop(builder,name){
    const group=new T.Group();
    group.name=name;
    for(const batch of builder.finish())group.add(new T.Mesh(batchGeometry(batch),metal));
    palm.add(group);
    return group;
  }
  const band=construction(),ingot=construction();
  weddingRing(band,true,true);
  const ring=prop(band,'Rowena’s ring');
  ring.position.set(0,.103,.052);
  ring.rotation.x=Math.PI/2;
  ring.scale.setScalar(.256);
  ingot.beam('iron',0x728392,0,.096,.09,.41,.072,.063);
  const bar=prop(ingot,'Trent iron bar');
  function update(matrix,open,item,other){
    if(other&&!unarmed){
      unarmed=releasedBody(source,true);
      outside=makeGlove(wardrobe,body,-1);
    }
    body.geometry=other?unarmed:matrix?(released??=releasedBody(source)):source;
    hand.update(matrix,open,!other);
    outside?.update(other,open);
    ring.visible=!!matrix&&item===true;
    bar.visible=!!matrix&&item==='bar';
  }
  function dispose(){
    body.geometry=source;
    hand.dispose();outside?.dispose();
    unarmed?.dispose();released?.dispose();
    metal.dispose();
  }
  update(null);
  return {update,dispose};
}
