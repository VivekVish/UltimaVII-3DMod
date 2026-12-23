// Black Gate 553 has a brown stave, iron socket and white-hot stone.
// The two streams of fire break around the hand in the carried frames.
// Its quality is the remaining charge count, never a different model.
const {cos,sin,PI}=Math;
const base=-.476,tip=.526;

export function firedoomArt(sculpt,paint){
  const wood=paint(0x80451f),bark=paint(0x422318),wrap=paint(0x613729,.73);
  const iron=paint(0x363238,.49,.39),brass=paint(0xb96624,.37,.47),gold=paint(0xffc257,.28,.42);
  const white=paint(0xfff6cb,.22,.04,1.32),yellow=paint(0xffcf42,.31,0,1.17);
  const orange=paint(0xff6817,.45,0,.98),red=paint(0xc52c0a,.48,0,.72);
  const radial=(a,r,y,w)=>[sin(a)*r,y,cos(a)*r,w];

  function body({axisY,sweep,oval}){
    axisY(wood,[[base+.012,.014],[-.38,.017],[-.16,.015],[.07,.014],[.27,.018],[.43,.016]]);
    // Dark flutes follow the twist of the wood between the ferrules.
    for(let k=0;k<6;k++){
      const a=k*PI/3;
      sweep(bark,[radial(a,.015,-.43,.001),radial(a+.52,.016,-.36,.002),
        radial(a+.94,.0145,-.14,.001),radial(a+1.7,.014,.08,.001),
        radial(a+2.2,.017,.26,.002),radial(a+2.6,.0155,.41,.001)],5);
    }
    axisY(iron,[[base,.009],[base+.008,.017],[-.44,.018],[-.421,.016]]);
    axisY(bark,[[-.099,.018],[.096,.018]]);
    // A single winding grip, tucked into the two brass end stops.
    const winding=(r,dy,w,d)=>Array.from({length:169},(_,i)=>[
      ...radial(i*PI/7,r,-.093+i*.186/168+dy,w),d]);
    sweep(wrap,winding(.018,0,.008,.003),6,[0,1,0]);
    sweep(brass,winding(.02,-.005,.0007,.0007),4,[0,1,0]);
    axisY(iron,[[.381,.017],[.402,.023],[.421,.022],[.447,.027],[.46,.023]]);
    for(const [y,r] of [[-.435,.019],[-.096,.022],[.093,.022],[.38,.021],[.428,.026],[.452,.031]]){
      axisY(brass,[[y-.01,r*.79],[y-.006,r],[y+.004,r],[y+.009,r*.86]]);
      axisY(gold,[[y-.002,r],[y,r+.0015],[y+.003,r]]);
    }
    // Four dark claws leave the light visible from either side.
    for(let i=0;i<4;i++){
      const a=i*PI/2+.63;
      sweep(iron,[radial(a,.019,.41,.006),radial(a,.026,.45,.009),
        radial(a,.037,.477,.006),radial(a,.036,.494,.004),radial(a,.026,.51,.001)],8);
      sweep(gold,[radial(a,.032,.449,.002),radial(a,.042,.477,.0016),
        radial(a,.04,.494,.001),radial(a,.027,.51,.0005)],5);
      oval(gold,sin(a)*.023,.406,cos(a)*.023,.004,.007,.004,6);
    }
  }

  // Draw each tongue as a twisting strip with a raised hot core and
  // darker edges. A closed reverse side keeps it visible on inspection.
  function plume({vertex,index},a,y,length,width,bend){
    let previous;
    for(let i=0;i<=15;i++){
      const t=i/15,r=.012+.059*t,turn=t+.13*sin(PI*t*3.8);
      const w=.014+1.49*sin(PI*t**.71)*(1-t);
      const tint=t<.35?white:t<.62?yellow:t<.82?orange:red;
      const angle=a+bend*turn,x=sin(angle),z=cos(angle);
      const row=[];
      for(const s of [-1,1]){
        const side=s*width*w,h=y+t*length;
        row.push(vertex(x*r+side,h,z*r-x*side*.3,t>.4?red:orange));
        row.push(vertex(x*r+side*x*.2,h,z*r+side*.43,tint));
      }
      if(previous)for(let j=0;j<4;j++){
        const next=(j+1)%4;
        index.push(previous[j],previous[next],row[j],row[j],previous[next],row[next]);
      }
      previous=row;
    }
  }
  function fire(b){
    // Honey-coloured edges catch the light around a white centre.
    for(let i=0;i<8;i++){
      const corner=(k,y,r,tint)=>b.vertex(sin(k*PI/4)*r,y,cos(k*PI/4)*r,tint);
      const foot=corner(i,.444,.018,orange),edge=corner(i,.482,.035,yellow);
      const next=corner(i+1,.482,.035,white),heel=corner(i+1,.444,.018,orange);
      const crown=corner(i,.496,.032,white),high=corner(i+1,.496,.032,white);
      const apex=b.vertex(0,tip,0,yellow);
      b.index.push(foot,heel,edge,edge,heel,next,edge,next,crown,crown,next,high,crown,high,apex);
    }
    for(const [i,y] of [-.431,-.389,-.332,-.256,.104,.158,.197,.263,.315].entries()){
      const length=.13+.033*sin(i*4),bend=i%2?1.41:-1.18;
      // Curl up from the exposed face so the embers clear the floor.
      const angle=(i%2?.2:-.4)-bend*.5+.31*sin(2.26*i);
      plume(b,angle,y,length,.018,bend);
      plume(b,-angle,y+.014,length*.63,.009,-bend*.86);
      const a=angle+bend+.19;
      b.oval(i%2?orange:yellow,sin(a)*.085,y+length+.014,cos(a)*.085,.0025,.005,.0025,5);
    }
  }

  function held(overlay){
    const b=sculpt();
    body(b);fire(b);
    return b.mesh(overlay);
  }

  // Split the luminous vertices only when batching the dropped object.
  // Keep the same orientation and vertex colours on the inventory tile.
  let parts;
  function resting(b){
    if(!parts)parts=[body,fire].map(draw=>{
      const p=sculpt();draw(p);
      const g=p.geometry();
      g.userData.bakedPaint=true;
      return g.rotateX(-PI/2).translate(0,.036,(tip+base)/2);
    });
    for(const [i,g] of parts.entries())
      b.primitive(g)(i?'flame':'polished',0xffffff,0,0,0,1.29,1.29,1.29,0,0,.78);
    b.shade(0,0,0,.89,.89);
  }
  return {held,resting};
}
