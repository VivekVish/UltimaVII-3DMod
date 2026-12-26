import * as T from 'three';
const {PI}=Math;

// Each row follows one seam of the garment. Use the same woven colour
// and normal detail as the other outfits, with actual rolled edges.
export function cloth(rows,point,steps=96){
  const positions=[],colors=[],uv=[],seams=[],indices=[],col=new T.Color();
  let v=0,trim=0;
  for(const [j,row] of rows.entries()){
    trim=row[7]??trim;
    let u=0;
    for(let i=0;i<=steps;i++){
      const a=(i/steps-.5)*2*PI;
      const [x,y,z,light,tint]=point(a,row);
      const k=positions.length/3;
      const length=n=>Math.hypot(x-positions[3*n],y-positions[3*n+1],z-positions[3*n+2]);
      if(i)u+=length(k-1);
      else if(j)v+=length(k-steps-1);
      positions.push(x,y,z);uv.push(u*4.5,v*4.5);
      seams.push(a,trim);
      col.setHex(tint??row[6]??row[5]).multiplyScalar(light);
      colors.push(col.r,col.g,col.b);
      if(i&&j)indices.push(k-steps-2,k-1,k,k-steps-2,k,k-steps-1);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  for(const [key,data,size] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,size));
  g.setAttribute('seam',new T.Float32BufferAttribute(seams,2));
  g.computeVertexNormals();
  return g;
}
