import {BufferAttribute,MathUtils,Vector3} from 'three';

const {smoothstep}=MathUtils;

// The two dental arches and the tongue share one draw call. Their indices
// are interleaved, but the arches are disconnected even where they touch.
function fitTeeth(g,center,right,width,blackTooth,front){
  const {position:p,color}=g.attributes,[jaw,,,smile]=g.morphAttributes.position;
  const parent=Uint16Array.from({length:p.count},(_,i)=>i);
  function root(i){
    while(parent[i]!==i)i=parent[i]=parent[parent[i]];
    return i;
  }
  const t=g.index.array;
  for(let i=0;i<t.length;i+=3){
    const a=root(t[i]);
    parent[root(t[i+1])]=a;
    parent[root(t[i+2])]=a;
  }
  let top=0,bottom=0,chin=0;
  for(let i=1;i<p.count;i++){
    if(p.getY(i)>p.getY(top))top=i;
    if(p.getY(i)<p.getY(bottom))bottom=i;
    if(jaw.getY(i)<jaw.getY(chin))chin=i;
  }
  const upper=root(top),lower=root(bottom),drop=new Vector3().fromBufferAttribute(jaw,chin);
  const point=new Vector3();
  // Enamel cannot stretch with the lips. Anchor the upper row and move
  // the lower one as a unit. Leave the flexible tissue its original pose.
  smile.array.fill(0);
  for(let i=0;i<p.count;i++){
    const row=root(i);
    if(row===upper)jaw.setXYZ(i,0,0,0);
    else if(row===lower)jaw.setXYZ(i,drop.x,drop.y,drop.z);
    else{
      color.setXYZ(i,.035,.004,.006);
      continue;
    }
    const x=point.fromBufferAttribute(p,i).sub(center).dot(right)/width;
    const side=Math.abs(x);
    // Blacktooth bares the upper arch when introducing himself. Stain one
    // central incisor and let the light catch the enamel on either side.
    if(blackTooth&&row===upper){
      point.add(center).addScaledVector(front,.135*width*(1-smoothstep(side,.45,1)));
      p.setXYZ(i,point.x,point.y,point.z);
      if(x>.02&&x<.39)color.setXYZ(i,.041,.045,.049);
      else{
        const light=.9-.83*smoothstep(side,.31,1);
        color.setXYZ(i,light,.84*light,.61*light);
      }
      continue;
    }
    const light=(row===upper?.8:.34)*(1-.85*smoothstep(side,.12,.84));
    color.setXYZ(i,light*color.getX(i),light*color.getY(i),light*color.getZ(i));
  }
}

// Work in the actor's own mouth frame. The exports differ in scale, head
// angle and topology. The widest smile displacements mark the corners,
// and the full chin displacement gives the direction of the jaw hinge.
export function fitSpeech(parts,blackTooth=false){
  const face=parts.find(part=>part.slot==='face')?.geometry;
  if(!face?.morphAttributes.position)return;
  const p=face.attributes.position,[jaw,,,smile]=face.morphAttributes.position;
  let left=0,right=0,chin=0;
  for(let i=1;i<p.count;i++){
    if(smile.getX(i)<smile.getX(left))left=i;
    if(smile.getX(i)>smile.getX(right))right=i;
    if(jaw.getY(i)<jaw.getY(chin))chin=i;
  }
  const center=new Vector3().fromBufferAttribute(p,left);
  const across=new Vector3().fromBufferAttribute(p,right).sub(center);
  const down=new Vector3().fromBufferAttribute(jaw,chin);
  const width=across.length()/2,travel=down.length();
  if(!width||!travel)return;
  center.addScaledVector(across,.5);
  across.normalize();
  down.normalize();
  const front=new Vector3().crossVectors(down,across).normalize();
  const point=new Vector3(),delta=new Vector3();
  for(const {slot,geometry:g} of parts){
    if(slot==='teeth')fitTeeth(g,center,across,width,blackTooth,front);
    if(slot!=='face'&&slot!=='beard')continue;
    const {position,uv,color}=g.attributes,[open]=g.morphAttributes.position;
    const spread=new BufferAttribute(new Float32Array(position.count*3),3);
    const contact=new BufferAttribute(new Float32Array(position.count*3),3);
    g.morphAttributes.position.push(spread,contact);
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).sub(center);
      const x=point.dot(across)/width,y=point.dot(down)/width;
      // The two outer islands along the top of the face atlas are the
      // inside of the cheeks. Keep the cavity in shadow as the lips part.
      if(slot==='face'&&y>-1&&uv.getY(i)>.924&&Math.abs(uv.getX(i)-.5)>.39)
        color.setXYZ(i,.12*color.getX(i),.08*color.getY(i),.08*color.getZ(i));
      const side=Math.abs(x);
      if(side>=1.6||Math.abs(y)>=.85)continue;
      const mask=(1-smoothstep(Math.abs(y),.12,.85))*smoothstep(point.dot(front)/width,-.45,0);
      if(!mask)continue;
      // Let both lips meet at each corner instead of pulling the whole
      // lower lip straight down. Roll the upper lip up over the incisors.
      const arch=1-smoothstep(side,.15,1.04);
      const rim=mask*(1-smoothstep(side,1,1.6));
      delta.fromBufferAttribute(open,i);
      const lower=delta.dot(down)/travel;
      const move=.2+(lower-.35)*arch;
      delta.addScaledVector(down,(move-lower)*travel*rim)
        .addScaledVector(across,-.09*width*x*rim);
      open.setXYZ(i,delta.x,delta.y,delta.z);
      if(blackTooth){
        // Draw the moustache up with the lip and spread both corners.
        const grin=g.morphAttributes.position[3];
        const lift=(1-smoothstep(lower,.1,.77))*(1-smoothstep(side,.48,1.1));
        const corner=smoothstep(side,.45,1.1);
        delta.fromBufferAttribute(grin,i).addScaledVector(down,-width*rim*(.35*lift+.21*corner))
          .addScaledVector(across,.13*width*x*rim);
        grin.setXYZ(i,delta.x,delta.y,delta.z);
      }
      // A separate, signed shape draws the lips forward and together for
      // rounded vowels, or spreads them without turning speech into a grin.
      delta.copy(across).multiplyScalar(.26*x).addScaledVector(front,-.16*arch)
        .multiplyScalar(width*rim);
      spread.setXYZ(i,delta.x,delta.y,delta.z);
      // F/V tuck the lower lip under the incisors and lift the upper
      // edge. Reverse the roll to press the lips together for M/B/P.
      const roll=width*mask*arch*(1-smoothstep(Math.abs(y),.14,.65));
      delta.copy(front).multiplyScalar(-.02-.15*lower)
        .addScaledVector(down,.115*lower-.10).multiplyScalar(roll);
      contact.setXYZ(i,delta.x,delta.y,delta.z);
    }
  }
}
