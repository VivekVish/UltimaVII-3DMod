// Surface pigments, in the order used by the travel atlas. Black Gate puts
// the floors of its caverns on this same plane, under the mountain roofs.
// Cover both the passages and the void between them (12 and 48) with rock.
export function terrainKinds(){
  const kind=new Uint8Array(1024).fill(1);
  for(const id of [2,7,8,13,14,15,19,20,26,30,64,65,84,112,384,911,985,1008,1009])kind[id]=0;
  for(const id of [10,28,111])kind[id]=2;
  kind.fill(2,118,134);
  kind.fill(3,134,146);
  for(const id of [181,310,328,453,670,674,683,922,932])kind[id]=3;
  kind.fill(4,48,64);
  for(const id of [5,12,180,182,183,195,196,197,331,395,396,931,969,983])kind[id]=4;
  kind[22]=5;kind.fill(5,113,118);
  for(const id of [0,1,17,18,21,24,27,47,150,425])kind[id]=6;
  for(const id of [16,23,25,29,67])kind[id]=7;
  return kind;
}

function seed(){
  let n=27613;
  return ()=>((n=Math.imul(n,1664525)+1013904223)>>>0)/4294967296;
}

const size=1024,count=size*size;
// Each wash covers nine game tiles. Keep the rivers continuous where
// possible, suppress the isolated spray frames in the ocean, and retain
// even narrow roads as a separate layer for the engraver.
function survey(read){
  const kinds=terrainKinds(),samples=new Uint8Array(8);
  const land=new Uint8Array(count),road=new Uint8Array(count),paving=new Uint8Array(count);
  for(let y=0,i=0;y<3072;y+=3)for(let x=0;x<3072;x+=3,i++){
    samples.fill(0);
    let cobbles=0;
    for(let v=y;v<y+3;v++)for(let u=x;u<x+3;u++){
      const shape=read(u,v);
      samples[kinds[shape]]++;
      if(shape===24)cobbles++;
    }
    if(samples[0]>=5)continue;
    let type=1;
    for(let t=2;t<=6;t++)if(samples[t]>samples[type])type=t;
    land[i]=type;
    road[i]=samples[7];
    paving[i]=cobbles;
  }
  return {land,road,paving};
}

// A signed chamfer distance. Only water is positive. Linear interpolation
// across the sign change locates the shoreline between the two samples.
function shoreline(land){
  const field=new Float32Array(count);
  for(let i=0;i<count;i++){
    const x=i%size;
    let d=2048;
    if(x)d=Math.min(d,field[i-1]+10);
    if(i>=size){
      d=Math.min(d,field[i-size]+10);
      if(x)d=Math.min(d,field[i-size-1]+14);
      if(x<size-1)d=Math.min(d,field[i-size+1]+14);
    }
    const bank=(x&&!!land[i]!==!!land[i-1])||(x<size-1&&!!land[i]!==!!land[i+1])||
      (i>=size&&!!land[i]!==!!land[i-size])||(i<count-size&&!!land[i]!==!!land[i+size]);
    field[i]=bank?5:d;
  }
  for(let i=count-1;i>=0;i--){
    const x=i%size;
    let d=field[i];
    if(x<size-1)d=Math.min(d,field[i+1]+10);
    if(i<count-size){
      d=Math.min(d,field[i+size]+10);
      if(x)d=Math.min(d,field[i+size-1]+14);
      if(x<size-1)d=Math.min(d,field[i+size+1]+14);
    }
    field[i]=d;
  }
  for(let i=0;i<count;i++)if(land[i])field[i]=-field[i];
  return field;
}

// Blend the pigment around each patch before drawing individual trees
// and ridges. A small sliding box keeps the cost independent of radius.
function wash(values,r){
  const temp=new Int32Array(count),result=new Float32Array(count);
  for(let y=0;y<count;y+=size){
    let sum=values[y]*(r+1);
    for(let x=0;x<r;x++)sum+=values[y+x];
    for(let x=0;x<size;x++){
      sum+=values[y+Math.min(size-1,x+r)]-values[y+Math.max(0,x-r-1)];
      temp[y+x]=sum;
    }
  }
  for(let x=0;x<size;x++){
    let sum=temp[x]*(r+1);
    for(let y=0;y<r;y++)sum+=temp[x+y*size];
    for(let y=0;y<size;y++){
      sum+=temp[x+Math.min(size-1,y+r)*size]-temp[x+Math.max(0,y-r-1)*size];
      result[x+y*size]=sum;
    }
  }
  return result;
}

function pigment(land){
  // The wash crosses the pen line on either side of a river. Lay the
  // water over it in a separate pass so the two banks remain readable.
  const palette=[[219,191,134],[206,185,119],[227,192,125],[129,148,86],
    [175,152,110],[124,152,105],[224,174,107]];
  const v=new Uint8Array(count);
  return [0,1,2].map(channel=>{
    for(let i=0;i<count;i++)v[i]=palette[land[i]][channel];
    const p=wash(v,4);
    for(let i=0;i<count;i++)p[i]/=81;
    return p;
  });
}

function sample(f,i,s,t){
  const a=f[i],b=f[i+size];
  return (a+(f[i+1]-a)*s)*(1-t)+(b+(f[i+size+1]-b)*s)*t;
}
function dye(ctx,terrain,coast,rand){
  const w=ctx.canvas.width,scale=size/w;
  const ink=ctx.createImageData(w,w),rgba=ink.data;
  const [red,green,blue]=pigment(terrain.land),routes=wash(terrain.road,1);
  const soft=wash(coast,1),fields=wash(terrain.road,4);
  // Noise at three scales. The largest pools of colour show through the
  // hatching. The two finer bands vary the width of every engraved line.
  const paper=new Float32Array(count);
  for(let i=0;i<count;i++)paper[i]=rand()-.5;
  const warp=new Float32Array(w),weft=new Float32Array(w);
  for(let i=0;i<w;i++){
    warp[i]=2.8*Math.sin(i*2.56)+4*(rand()-.5);
    weft[i]=2.6*Math.sin(i*2.69)+4*(rand()-.5);
  }
  let p=0;
  for(let y=0;y<w;y++){
    const v=Math.max(0,Math.min(size-1.001,(y+.5)*scale-.5)),b=v|0,t=v-b;
    const row=(b>>2)*size+371,thread=weft[y];
    for(let x=0;x<w;x++){
      const u=Math.max(0,Math.min(size-1.001,(x+.5)*scale-.5)),a=u|0,s=u-a;
      const i=a+b*size;
      const stain=sample(paper,(a>>5)+(b>>5)*size,u/32-(a>>5),v/32-(b>>5));
      const bloom=sample(paper,(a>>2)+row,u/4-(a>>2),v/4-(b>>2));
      const grain=rand()-.5;
      const texture=(stain+.5*bloom)*21+grain*22+thread+warp[x]+((x^y)&1?2:-2);
      const shore=sample(coast,i,s,t),d=shore*.065+sample(soft,i,s,t)*(.035/9)+bloom*.77+grain*.32;
      let r,g,l;
      if(d>0){
        const depth=Math.min(1,d*.024),light=(1-depth)*(1-depth);
        const band=d+.15*grain+.24*bloom;
        const ring=Math.abs(band-2.2)<.28||Math.abs(band-4.3)<.26||Math.abs(band-7.1)<.24;
        const shallow=Math.max(0,1-d*.53);
        const stipple=grain<-.464&&d<12?-34:0;
        const fleck=ring?-46:stipple;
        r=78+light*58+shallow*72+fleck;
        g=122+light*46+shallow*34+fleck;
        l=125+light*28+shallow*19+fleck;
      }else{
        const seam=Math.max(0,1+d*.4),j=i+(t>.5?size:0)+(s>.5?1:0);
        const road=sample(routes,i,s,t),path=road>9&&d<-.7;
        r=sample(red,i,s,t)+seam*17;
        g=sample(green,i,s,t)-seam*4;
        l=sample(blue,i,s,t)-seam*10;
        if(terrain.paving[j]){
          const cobbles=terrain.paving[j]/9;
          r+=(238-r)*cobbles;g+=(207-g)*cobbles;l+=(132-l)*cobbles;
        }else if(path){
          if(fields[j]>210){
            const furrow=(x+2*y)%8<3?-17:5;
            if(terrain.road[j]){
              r=191+furrow;g=141+furrow;l=71+furrow;
            }
          }else{
            const density=Math.min(1,(road-9)*.035);
            r+=(154-r)*density;g+=(75-g)*density;l+=(41-l)*density;
          }
        }
      }
      const line=Math.max(0,Math.min(1,(.67-Math.abs(d))*1.92));
      rgba[p++]=r+(71-r)*line+texture;
      rgba[p++]=g+(57-g)*line+texture;
      rgba[p++]=l+(39-l)*line+texture;
      rgba[p++]=255;
    }
  }
  ctx.putImageData(ink,0,0);
}

// The chart uses a small set of woodcut impressions. Draw them at twice
// their largest printed size so the same plate works at any zoom.
const nut='#59412a',pine='#37402a';
function stroke(c,pts,weight=.8,color=nut,fill){
  c.beginPath();
  c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  if(fill){c.fillStyle=fill;c.fill();}
  if(weight){c.strokeStyle=color;c.lineWidth=weight;c.stroke();}
}
function peak(c,r,index){
  // Two asymmetric spurs meet under a broken snow cap. The dark face
  // is engraved with a broken fan of hatch strokes that follows its slope.
  const x=r()*7-3.5,h=12+r()*16,w=15+r()*6;
  const left=[-w,.5,-w*.68,-h*.24,-w*.55,-h*(.26+.22*r()),-w*.36,-h*(.54+.17*r()),
    -w*.25,-h*.55,x-2,-h*(.8+.08*r()),x,-h];
  const right=[x,-h,x+2.8,-h*.77,x+3.6,-h*.79,w*.46,-h*.47,
    w*.54,-h*(.43+.22*r()),w*.77,-h*.24,w*.88,-h*.14,w,0];
  const ridge=[x+2,-h*.69,x+.7,-h*.55,x+3,-h*.41,x+2,-h*.35,x+5,-h*.16,x+6,-h*.04];
  const edge=left.concat(right);
  stroke(c,[...edge,w*.63,.75,w*.34,-1,w*.19,.9,-w*.1,2,-w*.29,-1.7,
    -w*.37,.4,-w*.68,1,-w*.81,-.9],0,nut,index%3?'#dac38b':'#d4af74');
  const face=right.slice();
  for(let i=ridge.length-2;i>=0;i-=2)face.push(ridge[i],ridge[i+1]);
  stroke(c,face,0,nut,index%3?'#977854':'#8e765b');
  for(let i=0;i<13;i++){
    const t=i/14,dx=x+(w-x)*t;
    const y=-(1-t)*h*.81;
    const l=1+(1-t)*h*(.14+.47*r());
    stroke(c,[dx,y,dx+.5*l,y+l*.52,dx+.49*l,y+l*.65,dx+.94*l,y+l],.73,'#523722eb');
  }
  stroke(c,[x,-h,...ridge],.75,'#68482d');
  if(h>18){
    stroke(c,[x-5,-h*.68,x-2,-h*.86,x,-h,x+2.8,-h*.77,x+3.6,-h*.79,
      x+4.8,-h*.63,x+2,-h*.72,x+1,-h*.61,x-.4,-h*.76,x-3,-h*.56,x-2,-h*.73],
      0,nut,'#f4e1b3');
  }
  for(let j=0;j<6;j++){
    const dx=x-r()*w*.53,dy=-h*(.16+r()*.42);
    const l=1+r()*3.6;
    stroke(c,[dx,dy,dx-.42*l,dy+l*.7,dx-l,dy+l],.6,'#815530b8');
  }
  stroke(c,edge,1.08);
  // Let a little of the linen wash show through at the foothills.
  const fade=c.createLinearGradient(0,-6,0,1.3);
  fade.addColorStop(0,'#fff0');fade.addColorStop(1,'#ffff');
  c.globalCompositeOperation='destination-out';
  c.fillStyle=fade;c.fillRect(-23,-6,46,9);
  c.globalCompositeOperation='source-over';
  for(let j=0;j<6;j++){
    const dx=2*(r()-.5)*w,dy=-2+r()*4;
    stroke(c,[dx-2,dy+1,dx,dy,dx+3*r(),dy+.5],.61,'#7451349c');
  }
}

function tree(c,r,index){
  const tall=index%3===0,w=3.1+r()*1.3,h=8+r()*3;
  const leaf=['#919950','#aaad62','#839451','#6b8448'][index%4];
  stroke(c,[-w,-.6,w+1.8,.2],.93,'#51432980');
  stroke(c,[0,0,.3,-5],1.1,nut);
  if(tall){
    stroke(c,[-w,-2,-1.3,-h*.62,-w*.65,-h*.53,.2,-h-1,w*.77,-h*.55,
      1.5,-h*.56,w,-2,1,-2.3,-w,-2],.88,pine,leaf);
    stroke(c,[0,-h,w*.82,-2.4,-.4,-2],0,nut,'#33432aec');
  }else{
    c.beginPath();c.moveTo(0,-2);
    c.bezierCurveTo(-w*1.2,-1.6,-w*1.2,-h*.54,-w*.85,-h*.65);
    c.bezierCurveTo(-w*.96,-h*.85,-1.5,-h,.1,-h);
    c.bezierCurveTo(1.8,-h,w,-h*.8,w*.79,-h*.56);
    c.bezierCurveTo(w*1.31,-h*.43,w*.93,-1.7,0,-2);
    c.fillStyle=leaf;c.fill();
    c.lineWidth=.88;c.strokeStyle=pine;c.stroke();
    stroke(c,[.35,-2,.1,-h*.7,1,-h*.42,2,-h*.75,2.2,-h*.45,w*.85,-h*.53,w*.65,-2.9],
      0,pine,'#384329ce');
    stroke(c,[-w*.62,-h*.55,-w*.55,-h*.72,-.35,-h*.85],.9,'#ebcd85');
  }
}

function tufts(c,r,index){
  if(index<3){
    stroke(c,[-6,0,-1,-2.1,3,-1.2,7,.2],.68,'#865228b3');
    stroke(c,[-5,1.3,-1,.2,1,.3],.64,'#8f5f2e83');
    return;
  }
  const n=index<6?4:2;
  for(let i=-n;i<=n;i+=2){
    stroke(c,[i*.42,0,i*.65,-1,i,-1.5-r()*n],.66,'#5a532cd1');
  }
  if(index<6)stroke(c,[-6,.5,-1,.2,5,.7],.77,'#495343cd');
}

function blocks(ctx,rand){
  const edge=96;
  const plate=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(edge*8,edge*6)
    :ctx.canvas.ownerDocument.createElement('canvas');
  plate.width=edge*8;plate.height=edge*6;
  const c=plate.getContext('2d');
  c.lineJoin=c.lineCap='round';
  for(let i=0;i<48;i++){
    c.save();
    c.translate((i%8+.5)*edge,((i>>3)+.85)*edge);
    const scale=i<16?2:5;
    c.scale(scale,scale);
    if(i<16)peak(c,rand,i);
    else if(i<40)tree(c,rand,i);
    else tufts(c,rand,i-40);
    c.restore();
  }
  return (i,x,y,k)=>{
    const d=edge*k/(i<16?2:5);
    ctx.drawImage(plate,i%8*edge,(i>>3)*edge,edge,edge,x-d*.5,y-d*.85,d,d);
  };
}

function engrave(ctx,{land,road},coast,rand){
  const stamp=blocks(ctx,rand),woods=new Uint8Array(count),crags=new Uint8Array(count);
  for(let i=0;i<count;i++){
    woods[i]=+(land[i]===3);
    crags[i]=+(land[i]===4);
  }
  const shade=wash(woods,4),rock=wash(crags,5);
  const paths=wash(road,2);
  // North to south, so the lower slopes disappear behind the next row.
  for(let row=3;row<size-1;row+=3){
    for(let col=2;col<size-2;col+=3){
      const i=(row+(rand()*3|0)-1)*size+col+(rand()*3|0)-1;
      if(!land[i]||coast[i]>-12||paths[i]>9)continue;
      const x=(i%size)*2+rand(),y=(i>>10)*2+rand();
      if(rock[i]>30){
        // The burnt ruins of Skara Brae are stone ground in the game
        // data, but do not belong to the mainland mountain chain.
        if(x>72&&x<302&&y>874&&y<1167)continue;
        if(row%6||(col-2+(row/6%2)*6)%12||(coast[i]>-40&&land[i]!==4)||rand()<.31)continue;
        const k=(.36+rock[i]*.0055)*(.67+.76*rand());
        const ridge=Math.min(k,.19-coast[i]/115);
        stamp(rand()*16|0,x+(rand()*8-4)*ridge,y,ridge);
      }else if(shade[i]>13&&rand()<(shade[i]+10)/112){
        stamp(16+(rand()*24|0),x,y,.65+.45*rand());
      }else if(land[i]===5&&rand()<.42){
        stamp(43+(rand()*3|0),x,y,.9+rand()*.35);
      }else if(land[i]===2&&rand()<.032){
        stamp(40+(rand()*3|0),x,y,.78+rand()*.66);
      }else if(land[i]===1&&rand()<.034){
        stamp(46+(rand()*2|0),x,y,.64+rand()*.3);
      }
    }
  }
}

export function paintGeography(ctx,read){
  const rand=seed(),terrain=survey(read),coast=shoreline(terrain.land);
  dye(ctx,terrain,coast,rand);
  ctx.save();
  ctx.setTransform(ctx.canvas.width/2048,0,0,ctx.canvas.height/2048,0,0);
  engrave(ctx,terrain,coast,rand);
  ctx.restore();
}
