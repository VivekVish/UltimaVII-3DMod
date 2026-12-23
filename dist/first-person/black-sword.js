import {etherMaterial,offeredGem} from './ether-gem.js';

// The ornate dark hilt already exists when Erethian gives the Avatar
// the rough piece. 029C changes the metal, and only 06F6 creates 707.
// Keep the socket on both versions at the same place in the hand.
const y=.096,z=.027,r=.029,top=.911,base=-.179;
const signs=[-1,1],Z=[0,0,1];
const heat=[0x720914,0xa61923,0xe93125,0xff5743,0xff9392];
export const isleBlank=(shape,frame)=>shape===668&&(frame&31)>=8&&(frame&31)<=15;

// Interpolate the elliptical sections with their centreline. The
// inlaid veins stay on the metal even around the tight outer curves.
function curve(rows){
  const points=[rows[0]];
  for(let i=0;i<rows.length-1;i++){
    const a=rows[i-1]??rows[i],b=rows[i],c=rows[i+1],d=rows[i+2]??c;
    for(const t of [1/3,2/3,1]){
      points.push(b.map((v,j)=>v+.5*t*(c[j]-a[j]+t*(2*a[j]-5*v+4*c[j]-d[j]+
        t*(3*(v-c[j])+d[j]-a[j])))));
    }
  }
  return points;
}

// The glove, the small pack view and the scene share this sculpt.
// Stage 15 can be reached before the binding. Its socket stays empty.
export function swordArt(sculpt,paint){
  const night=paint(0x11101d,.41,.21),black=paint(0x222338,.32,.38),
    indigo=paint(0x353756,.23,.36),silver=paint(0xc2d1e8,.26,.43),
    rim=paint(0x798eb2,.27,.43),gold=paint(0xd89c58,.29,.48),
    gilt=paint(0xffda98,.33,.29),brass=paint(0x79503b,.4,.42),
    ice=paint(0x509dff,.26,.23,.56),dusk=paint(0x233c80,.3,.29,.42);

  function figure({axisY,sweep,oval},bound){
    const glow=bound?ice:brass;
    axisY(night,[[base,.002],[-.158,.021],[-.135,.03],[-.106,.019],[-.078,.015],
      [.033,.016],[.051,.021],[.096,.03],[.147,.014]],14);
    for(let i=0;i<10;i++){
      const h=i*.0115-.078;
      axisY(i%2?black:indigo,[[h,.015],[h+.004,.018],[h+.009,.017],[h+.0115,.015]],10);
    }
    for(const h of [-.103,-.089,.038,.049])
      axisY(gold,[[h-.004,.016],[h,.022],[h+.003,.019]],12);
    axisY(black,[[-.163,.018],[-.152,.026],[-.135,.032],[-.124,.029],[-.112,.021]],14);
    for(const [a,w] of [[-.152,.027],[-.119,.027]])
      axisY(gold,[[a-.002,w-.001],[a,w+.001],[a+.002,w]],14);
    for(const s of signs){
      // Three nested thorns sweep around an open loop. The star-shaped
      // facets and a thin gold vein catch light from either side.
      const arc=(tone,rows,n=8)=>sweep(tone,curve(rows).map(([u,v,w,d,a=0])=>[s*u,v,a,d,w]),n,Z);
      arc(black,[[.017,.092,.027,.019],[.053,.081,.023,.017],[.093,.076,.017,.015],
        [.122,.085,.02,.014],[.143,.11,.016,.011],[.149,.142,.011,.009],
        [.143,.169,.007,.005],[.134,.185,.0008,.0008]],12);
      arc(indigo,[[.03,.099,.014,.009],[.055,.103,.011,.009],[.076,.118,.01,.009],
        [.091,.144,.008,.007],[.092,.168,.005,.005],[.086,.184,.001,.001]]);
      arc(night,[[.054,.085,.01,.011],[.083,.098,.012,.01],
        [.106,.102,.008,.009],[.126,.125,.001,.001]]);
      arc(indigo,[[.031,.082,.016,.011],[.048,.066,.011,.009],
        [.083,.053,.007,.006],[.098,.037,.0006,.0006]]);
      for(const side of signs){
        const line=(tone,rows)=>arc(tone,rows.map(([u,v,a,w])=>[u,v,w,w,a*side]),6);
        line(gold,[[.026,.085,.02,.003],[.053,.078,.017,.003],[.091,.072,.014,.0025],
          [.124,.082,.013,.0025],[.145,.11,.011,.002],[.151,.142,.009,.0015],[.143,.168,.005,.0005]]);
        line(rim,[[.039,.102,.011,.001],[.055,.104,.009,.002],
          [.077,.118,.009,.002],[.09,.143,.007,.002],[.092,.164,.005,.0006]]);
        line(gold,[[.024,.117,.02,.003],[.041,.132,.007,.003],
          [.039,.156,.007,.002],[.019,.188,.01,.0004]]);
        line(glow,[[.023,.126,.021,.0025],[.029,.147,.008,.003],[.024,.163,.01,.001]]);
        line(rim,[[.032,.071,.015,.002],[.048,.064,.009,.002],
          [.082,.053,.006,.001],[.095,.04,.001,.0006]]);
        line(gold,[[0,-.17,.009,.001],[.017,-.139,.026,.003],[0,-.107,.017,.001]]);
        oval(gilt,s*.12,.094,side*.012,.004,.005,.0035,7);
      }
    }
    // Faceted disk and radiating filigree around the recessed setting.
    const ring=(tone,rows)=>sweep(tone,rows.map(([a,w])=>[0,y,a,w]),24);
    ring(black,[[-.024,.031],[-.019,.044],[0,.054],[.019,.044],[.024,.031]]);
    for(const side of signs){
      ring(gold,[[.018,.041],[.021,.043],[.023,.04],[.024,.036]].map(([a,w])=>[side*a,w]));
      ring(indigo,[[.022,.037],[.026,.034],[.026,.029],[.022,.026]].map(([a,w])=>[side*a,w]));
      for(let i=0;i<12;i++){
        const a=Math.PI*i/6,x=Math.sin(a),v=Math.cos(a);
        const at=(q,w,d)=>[x*q,y+q*v,side*d,w,w];
        sweep(i%3?brass:gilt,[at(.032,.0017,.026),at(.039,.0037,.024),at(.05,.0006,.013)],5,Z);
      }
      oval(night,0,y,side*.022,.028,.028,.003,14);
      oval(gold,0,-.136,side*.029,.01,.015,.005,8);
      oval(bound?dusk:night,0,-.136,side*.031,.008,.0125,.006,8);
      oval(glow,0,-.136,side*.036,.003,.008,.002,7);
    }
  }

  function body({vertex,index,sweep},frame,bound){
    const hot=heat[frame-8],raw=frame===13,worked=frame===14;
    const flat=raw?paint(0x4c4141,.72):worked?paint(0x514657,.48):black;
    const edge=raw?paint(0x706363,.61):worked?rim:silver;
    const rows=[[.1,.032,.86],[.138,.046,1],[.185,.062,.96],[.22,.049,.89],
      [.29,.043,.96],[.397,.042,.82],[.475,.042,1],[.68,.038,.87],[.762,.033,.84],[.846,.019,.59],
      [top,.0005,.025]];
    const bands=[[0,.015,edge,1],[.056,.014,edge,.73],[.063,.014,flat,1],
      [.19,.011,flat,.52],[.2,.011,bound?ice:rim,.8],[.234,.011,bound?dusk:black,1],
      [.25,.011,indigo,.88],[.66,.007,flat,.8],[.79,.006,black,.59],
      [.806,.006,bound?dusk:rim,.74],[.927,.002,rim,.84],[.937,.002,edge,1.13],[1,0,edge,.96]];
    const fire=hot&&paint(hot,.35,.04,.86);
    for(const s of signs)for(const face of signs){
      let previous;
      for(const [i,[h,w,d]] of rows.entries()){
        const rough=raw?.008:worked?.0028:0;
        const width=w+Math.sin(15*i+11*s)*rough*d;
        const row=bands.map(([u,a,tone,k])=>{
          const relief=d*(1+rough*34*Math.cos(u*6+i*5+face));
          const thermal=Math.min(1,(h-.09)*4.2)*(.74+.26*Math.sin(8*h));
          const value=fire?thermal*(1.23-.68*u)*(.62+.44*k):k*(1+.073*Math.cos(9*h+s));
          return vertex(u*width*s,h,face*a*relief,fire||tone,value);
        });
        if(previous)for(let j=1;j<row.length;j++){
          const a=previous[j-1],b=previous[j],c=row[j-1],d=row[j];
          if(s*face>0)index.push(a,b,c,b,d,c);
          else index.push(a,c,b,b,c,d);
        }
        previous=row;
      }
      if(hot||raw)continue;
      // Twin tendrils echo the converging spirals inside the gem.
      const filigree=(tone,rows)=>sweep(tone,curve(rows).map(([x,h,q,a])=>[s*x,h,face*q,a,a]),5,Z);
      filigree(bound?ice:rim,[[.013,.155,.011,.0004],[.031,.192,.009,.0019],
        [.026,.214,.008,.001],[.015,.207,.009,.0007],[.018,.191,.01,.0003]]);
      filigree(bound?dusk:indigo,[[.027,.201,.009,.0004],[.017,.236,.009,.0018],
        [.019,.271,.009,.0013],[.029,.292,.007,.0005],[.012,.382,.009,.0002]]);
      filigree(rim,[[.017,.233,.009,.0006],[.022,.233,.009,.001],
        [.032,.216,.008,.0008],[.036,.19,.008,.0002]]);
    }
  }
  function held(bound,frame,overlay){
    const b=sculpt();
    figure(b,bound);
    body(b,frame,bound);
    const item=b.mesh(overlay);
    if(bound){
      const stone=offeredGem();
      stone.name='Bound Ether Gem';
      stone.material=etherMaterial(true);
      stone.scale.setScalar(r);
      stone.rotation.x=Math.PI/2;
      stone.position.set(0,y,z);
      item.add(stone);
    }
    return item;
  }
  const parts=new Map(),scale=1.43/(top-base),mid=(top+base)/2,half=Math.PI/2;
  function resting(b,bound,frame){
    const key=bound?707:frame;
    if(!parts.has(key)){
      const relief=sculpt(),metal=sculpt();
      figure(relief,bound);
      body(metal,frame,bound);
      const elements=[relief.geometry(),metal.geometry()];
      for(const piece of elements){
        piece.userData.bakedPaint=true;
        piece.rotateX(-half).rotateY(-half).translate(-mid,0,0);
      }
      for(const piece of elements)piece.computeBoundingBox();
      const lift=-Math.min(...elements.map(o=>o.boundingBox.min.y));
      parts.set(key,{elements,lift});
    }
    const {elements,lift}=parts.get(key);
    const a=bound?.78:0;
    for(const [i,g] of elements.entries())
      b.primitive(g)(i&&heat[frame-8]?'flame':'polished',0xffffff,0,lift*scale,0,scale,scale,scale,0,0,a);
    if(bound){
      const x=(y-mid)*scale,size=r*scale;
      b.primitive(offeredGem().geometry)('boundGem',0xffffff,x*Math.cos(a),(lift+z)*scale,-x*Math.sin(a),size,size,size);
    }
    b.shade(0,0,0,bound?.89:1.41,bound?.89:.37);
  }
  return {held,resting};
}
