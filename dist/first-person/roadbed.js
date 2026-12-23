// The old map paints road verges with shapes 23 and 25, sometimes
// leaving strips of the ordinary grass tile (4) between them.
export const tileKey=(x,z)=>x+8192*z;
// A complete scene is 105 tiles across. Leave room for all the samples
// around the first tile, even if it is a corner of the loaded scene.
const stride=256,offsets=[1,stride,stride-1,stride+1];
const samples=[];
for(let z=-6;z<=6;z++)for(let x=-6;x<=6;x++){
  if(x*x+z*z<=36)samples.push({x,z,delta:x+z*stride});
}
function enclosed(index,paint){
  for(const dir of offsets){
    let a=1,b=1;
    while(a<=4&&paint[index-dir*a]!==1)a++;
    while(b<=4&&paint[index+dir*b]!==1)b++;
    if(a+b<=5)return true;
  }
  return false;
}

// Fit against the nearby authored tiles, in world space. The direction of
// a principal axis is ambiguous, so store the vector from the centreline
// instead. It interpolates smoothly even as a bend turns through 90 degrees.
export function roadbed(terrain){
  const field=new Map();
  if(!terrain.length)return field;
  const base=terrain[0].x-128+(terrain[0].y-128)*stride;
  const paint=new Uint8Array(stride*stride),nearby=new Uint8Array(stride*stride);
  let found=false;
  for(const {x,y,shape,water} of terrain)
    if(!water&&(shape===23||shape===25)){
      paint[x+y*stride-base]=1;
      found=true;
    }
  if(!found)return field;
  for(const {x,y,shape,water} of terrain){
    const index=x+y*stride-base;
    if(shape===4&&!water&&enclosed(index,paint))paint[index]=2;
    if(paint[index])for(let dz=-2;dz<=2;dz++){
      const start=index+dz*stride-2;
      nearby.fill(1,start,start+5);
    }
  }
  const line=[];
  for(const tile of terrain){
    const index=tile.x+tile.y*stride-base;
    if(!nearby[index])continue;
    let xx=0,zz=0,xz=0,sx=0,sz=0;
    line.length=0;
    for(const sample of samples){
      if(!paint[index+sample.delta])continue;
      const {x,z}=sample;
      sx+=x;sz+=z;xx+=x*x;zz+=z*z;xz+=x*z;
      line.push(sample);
    }
    const n=line.length;
    if(n<13)continue;
    xx-=sx*sx/n;zz-=sz*sz/n;xz-=sx*sz/n;
    const angle=.5*Math.atan2(2*xz,xx-zz);
    const tx=Math.cos(angle),tz=Math.sin(angle);
    let sum=0,weight=0;
    for(const {x,z} of line){
      const along=x*tx+z*tz;
      const w=Math.max(0,1-along*along/20)**2;
      sum+=w*(z*tx-x*tz);
      weight+=w;
    }
    // Fade individual wheel tracks into trampled ground at junctions.
    const linearity=Math.hypot(xx-zz,2*xz)/(xx+zz);
    const quality=Math.min(1,Math.max(0,(linearity-.1)*2.6),Math.max(0,(n-12)/18));
    const distance=sum/Math.max(.001,weight);
    // Integral of the kernel (1 - t²/20)² over its support is 4.77.
    const width=Math.max(1.42,Math.min(2.68,weight/9.54));
    field.set(tileKey(tile.x,tile.y),{dx:tz*distance,dz:-tx*distance,width,quality,road:!!paint[index]});
  }
  return field;
}
