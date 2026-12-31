import {MathUtils,Vector3} from 'three';

const {smoothstep}=MathUtils;
const bell=x=>Math.exp(-x*x);

// The fitted head faces slightly to its right in the studio pose. Round
// the cheeks in that frame so both sides fill out equally. Keep the nose,
// eye sockets and the centre of the mouth away from the cheek pads.
function shape(p,x,y,z){
  const u=(x-.113)*.993+(z+.201)*.118;
  const v=(z+.201)*.993-(x-.113)*.118;
  const side=Math.abs(u),front=smoothstep(v,-.026,.083);
  const cheek=bell((y-1.849)/.055),jaw=bell((y-1.789)/.059);
  const neck=bell((y-1.714)/.068);
  const pad=smoothstep(side,.016,.069);
  const fullness=(.219*cheek+.143*jaw)*(.28+.72*pad)*(.32+.68*front);
  const across=u*(1.129+.32*neck+fullness);
  const out=v*(1.114+.184*neck)+front*(pad*(.017*cheek+.012*jaw)+.006*jaw+.047*neck);
  const height=y+.105*(y-1.764)-front*(.005*pad*cheek+.005*jaw);
  return p.set(.113+.993*across-.118*out,height,-.201+.118*across+.993*out);
}

// Fit all the layers together once, at decode time. Deform each expression
// endpoint through the same field as its neutral vertex, then re-express
// it as a displacement for the speech, smile and blink controls.
export function fitMenion(parts,eye){
  const point=new Vector3(),end=new Vector3();
  for(const {slot,geometry} of parts){
    if(slot==='body'||slot==='gear')continue;
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      shape(point,x,y,z);
      p.setXYZ(i,point.x,point.y,point.z);
      for(const delta of geometry.morphAttributes.position??[]){
        if(!delta.getX(i)&&!delta.getY(i)&&!delta.getZ(i))continue;
        shape(end,x+delta.getX(i),y+delta.getY(i),z+delta.getZ(i)).sub(point);
        delta.setXYZ(i,end.x,end.y,end.z);
      }
    }
    if(slot==='face')geometry.computeVertexNormals();
  }
  return shape(point,.113,eye,-.201).y;
}
