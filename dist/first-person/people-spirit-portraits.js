import {Color,Float32BufferAttribute,MathUtils} from 'three';
import {mouthCurve} from './people-mouth.js';

const {abs,cos,sin,PI,exp}=Math;
const {smoothstep,lerp,clamp,damp}=MathUtils;
const sides=[-1,1];
const ink=0x0b0b20,pale=0xd2e6f1;
const mix=(a,b,u)=>new Color(a).lerp(new Color(b),u).getHex();

// FACES.VGA portraits in NPC order. Horance uses the restored portrait.
//                     skin,     hair,     eyes,     coat,     collar
const portraits=new Map([
  [140,[0xac7e64,0x261d26,0x9751de,0x612541,0xe9a248]],
  [141,[0xc4a78d,0xafb9ce,0x97dbf7,0x2b3950,0x8593b7]],
  [142,[0xc29b83,0x262333,0x174fa7,0x514553,0x9b8788]],
  [143,[0xb09e9d,0xadb6ce,0xffa443,0x351d44,0xbf496a]],
  [144,[0xd5a090,0xcb2744,0xb24ee0,0x151320,0x292432]],
  [145,[0xdc9767,0x2e2331,0x64bdbb,0x50163c,0x963548]],
  [146,[0xc5c5c8,0xa2a8ba,0xc3deff,0x596372,0xccd5da]],
  [147,[0xb48266,0x553331,0x8d42d3,0x46243b,0xb4792e]],
  [247,[0xc08a75,0x823b28,0xbe49fa,0x4b2c39,0x92a3b0]]
]);

export function isSpirit(id,shape){
  return portraits.has(id)&&shape===(id>=143&&id<=145?299:317);
}

export function spiritCostume(c){
  if(!isSpirit(c.id,c.s))return;
  const colors=portraits.get(c.id);
  [c.complexion,c.locks,c.iris,c.coat,c.trim]=colors;
  c.spectral=true;
}

function bell(x,w){return exp(-(x*x)/(w*w));}

// Smooth horizontal sections of the skull. The bridge, orbital hollows,
// cheekbones, philtrum and chin are relief in the same unbroken surface.
function features(id){
  const old=id===143||id===141,caine=id===247,round=caine||id===140||id===147;
  const width=round?1.09:id===143?.946:id===144||id===145?.95:1;
  const jaw=round?1.12:old?.915:1;
  const rings=[[1575,22,77,58],[1584,50,125,43],[1596,71,143,32],[1616,87,151,23],
    [1642,104,146,16],[1672,117,148,12],[1707,129,144,7],[1741,138,145,3],
    [1770,136,141,1],[1805,139,151,0],[1833,139,148,-3],[1886,132,133,-6],
    [1926,110,103,-9],[1951,75,69,-10],[1966,26,19,-11],[1968,2,-9,-11]];
  function section(y){
    let j=1;
    while(j<rings.length-1&&rings[j][0]<y)j++;
    const a=rings[j-1],b=rings[j],u=clamp((y-a[0])/(b[0]-a[0]),0,1);
    const w=lerp(a[1],b[1],u)*width*lerp(jaw,1,smoothstep(y,1600,1740));
    return [w,lerp(a[2],b[2],u),lerp(a[3],b[3],u)];
  }
  const bridge=old?52:round?39:44;
  function relief(x,y){
    const a=abs(x);
    const hollow=bell(a-57,33)*bell(y-1771,24);
    const nose=bell(x,17+.006*abs(y-1720))*bell(y-1742,52);
    const tip=bell(x,21)*bell(y-1715,14);
    const wing=bell(a-23,11.5)*bell(y-1709,9);
    const brow=bell(a-51,40)*bell(y-1803+.0013*(a-51)**2,15);
    const cheek=bell(a-84,29)*bell(y-1731,26);
    const line=bell(a-34-(1700-y)*.39,6)*bell(y-1677,28);
    const mouth=bell(x,53)*bell(y-1661,26);
    const chin=bell(x,43)*bell(y-1611,15);
    const split=bell(x,5)*bell(y-1684,11);
    const z=bridge*nose+17*tip+23*wing+13*brow+16*cheek+9*mouth+7*chin-16*hollow-
      (old?8:3)*line-3*split-(old?12:3)*bell(a-92,31)*bell(y-1678,31);
    const light=.86-.73*hollow+.24*cheek-.35*line+.17*brow-.2*split+.11*chin+
      .33*tip-.38*bell(a-19,17)*bell(y-1699,6)-.22*bell(a-26,9)*bell(y-1742,28);
    return [z,light];
  }
  function face(x,y){
    const [w,f,c]=section(y),curve=Math.max(0,1-(x/w)**2);
    return c+(f-c)*curve**.397+relief(x,y)[0]*smoothstep(curve,0,.31);
  }
  return {width,section,relief,face};
}

export function spiritPortrait(rig,c,trunk){
  if(!c.spectral)return;
  const {bone,bind,sheet,oval,path}=rig;
  const {id,complexion:skin,locks:hair,iris}=c;
  const caine=id===247,mordra=id===143,elder=mordra||id===141;
  const {width,section,relief,face}=features(id);
  const shade=mix(skin,ink,.66),crease=mix(skin,ink,.78);
  const dark=mix(hair,ink,.62),light=mix(hair,pale,elder?.25:.057);
  const mixWeights=[],zones=[];
  function area(role,fn){
    const start=rig.count;
    fn();
    zones.push([start,rig.count,role]);
  }
  const head=bone(trunk,0,1595,5);
  const lip=bone(head,0,1654,150),eye=bone(head,0,1770,143);
  const brow=[],lids=[];
  const jaw=bone(head,0,1660,45);
  jaw.name='jaw';
  lip.name='lowerLip';
  eye.name='gaze';
  const mouthWidth=caine?54:mordra?42:47;
  const smile=id===140?12:caine?-5:mordra?2:1;
  bind(head);
  area(1,()=>{
    // Concentrate samples on the front hemisphere and across the eyes.
    sheet(skin,64,54,(u,v)=>{
      const a=(u-.5)*2,angle=1.29*a+(PI-1.29)*a**5;
      const y=v<.71?1575+v*341:1817.11+(v-.71)*520.31;
      const [w,f,c]=section(y),x=w*sin(angle),cosine=cos(angle);
      if(cosine<=0)return [x,y,c+(f-c)*cosine,.76];
      const [offset,lum]=relief(x,y);
      const z=c+(f-c)*cosine**.794+offset*smoothstep(cosine*cosine,0,.31);
      const weight=(1-smoothstep(y,1610,1658))*bell(x,86);
      if(weight>.01)mixWeights.push([rig.count,jaw,weight]);
      return [x,y,z,lum*(.68+.32*smoothstep(y,1577,1623))];
    });
    for(const s of sides){
      oval(skin,s*136*width,1741,0,21,49,29,12);
      oval(shade,s*148*width,1744,14,11,34,17,10);
      const x=s*21;
      oval(crease,x,1703,face(x,1703)+1,7.2,2.9,3.5,10);
      path(shade,[[x*.65,1700,face(x*.65,1700),1],[x,1705,face(x,1705),2.5],
        [s*29,1706,face(s*29,1706),.8]],6);
    }
    if(elder){
      for(let j=0;j<3;j++){
        const row=[];
        for(let i=-7;i<=7;i++){
          const x=i*(10-j),y=1831+10*j+3*cos(x*.053+j*.53)+sin(i*1.39);
          row.push([x,y,face(x,y)+.32,.18+.74*(1-(i/7)**2)]);
        }
        path(mix(skin,ink,.41),row,4);
      }
    }
  });
  area(2,()=>{
    const lips=mix(skin,c.woman?0x73354c:0x5f303c,.73);
    function lipRow(u){
      const t=u*2-1,x=t*mouthWidth,y=1660+smile*t*t;
      return [x,y,face(x,y)+.89,1-t*t];
    }
    // Pin the corners, let the inside of the mouth follow the jaw.
    sheet(ink,22,4,(u,v)=>{
      const [x,y,z,w]=lipRow(u);
      mixWeights.push([rig.count,lip,w*(1-v)]);
      return [x,y+(v-.5)*3*w,z+2.4*w,.75+.25*v];
    });
    sheet(0x9aa6ac,16,2,(u,v)=>{
      const [x,y,z,w]=lipRow(.19+u*.62);
      mixWeights.push([rig.count,lip,w*.14]);
      return [x,y+(v*3-3.4)*w,z+3*w,.47+.31*v];
    });
    for(const s of sides){
      sheet(lips,24,6,(u,v)=>{
        const [x,y,z,w]=lipRow(u);
        if(s<0)mixWeights.push([rig.count,lip,w*(1-.37*v)]);
        const h=s>0?6+3*bell(abs(x)-11,8):9;
        return [x,y+s*w*(1.4+v*h),z+w*(4+4*sin(v*PI)-4*v),s>0?.75:1.1];
      },s<0);
    }
  });
  for(const s of sides){
    const cx=s*(caine?61:57),cy=1770;
    const span=caine?30:29,top=elder?8.7:9.3,bottom=7.6;
    const lens=(x,y)=>141-s*x*.319-.014*x*x-.014*y*y;
    const lid=bone(head,cx,cy,124);
    lid.name=s>0?'lidL':'lidR';
    lids.push(lid);
    const browJoint=bone(head,s*60,1804,128);
    browJoint.name=s>0?'browL':'browR';
    brow.push(browJoint);
    bind(head);
    area(2,()=>{
      sheet(0x838992,24,6,(u,v)=>{
        const x=span*(2*u-1),w=(4*u*(1-u))**.82;
        const y=w*lerp(-bottom,top,v)-s*x*.048;
        return [cx+x,cy+y,lens(x,y),.42+.57*w-.31*v];
      });
      bind(eye);
      const disk=(color,radius,z)=>{
        sheet(color,16,2,(u,v)=>{
          const x=radius*v*cos(u*PI*2),y=radius*v*sin(u*PI*2);
          return [cx+x,cy+y,lens(x,y)+z,1.21-.36*v-.24*sin(u*PI*2)];
        },true);
      };
      disk(ink,12.3,.65);
      area(3,()=>disk(iris,10.3,1.14));
      disk(ink,6.4,1.67);
      oval(0xfffbea,cx-3,cy+3,lens(-3,3)+2.4,2.14,2.14,1.22,6);
      bind(head);
    });
    area(1,()=>{
      for(const upper of [true,false]){
        // The edge travels over the cornea while the crease stays put.
        const edge=[],fold=[];
        for(let j=0;j<=24;j++){
          const u=j/24,x=span*(2*u-1),w=(4*u*(1-u))**.82;
          const y=w*(upper?top:-bottom)-s*x*.048,z=lens(x,y)+.69;
          const f=cy+y+(upper?8:-12);
          edge.push([cx+x,cy+y,z,1.26+.76*w]);
          fold.push([cx+x,f,face(cx+x,f)+1.25,.27+.77*w]);
        }
        const start=rig.count;
        path(upper?ink:crease,edge,5);
        if(upper)for(let i=start;i<rig.count;i++){
          const u=Math.floor((i-start)/5)/24;
          mixWeights.push([i,lid,(4*u*(1-u))**.82]);
        }
        path(shade,fold,4);
        sheet(skin,24,6,(u,v)=>{
          const x=(u*2-1)*span,w=(4*u*(1-u))**.82;
          if(upper)mixWeights.push([rig.count,lid,(1-v)*w]);
          const boundary=edge[Math.round(24*u)],y=boundary[1]+v*(upper?19:-17);
          const z=lerp(boundary[2]+.25,face(cx+x,y)-.36,v)+(upper?3.2:.68)*sin(v*PI);
          return [cx+x,y,z,.48+.29*sin(v*PI)-.17*v];
        },!upper);
      }
      if(elder||caine)for(let i=0;i<3;i++){
        const crease=[];
        for(let j=0;j<=6;j++){
          const x=s*(89+4.8*j),y=1767-i*3+(1-i*1.3)*j;
          crease.push([x,y,face(x,y)+.27,.15+.72*sin(PI*j/6)]);
        }
        path(mix(skin,ink,.54),crease,4);
      }
    });
    area(4,()=>{
      bind(browJoint);
      const browLine=[];
      for(let i=0;i<=12;i++){
        const u=i/12,x=s*(15+89*u);
        const y=1798+11*sin(PI*u)+(caine?10:mordra?-4:0)*(1-u)+2*s;
        browLine.push([x,y,face(x,y)+3,(c.woman?6:9)*(.4+.64*sin(.6+3*u))]);
      }
      path(elder?shade:dark,browLine,7,.69);
      for(let i=0;i<11;i++){
        const [x,y,z,r]=browLine[i],p=browLine[i+1];
        path(elder?mix(skin,ink,.47):light,[[x,y-r*.68,z+4.8,1.1],[p[0],p[1]+r*.56,p[2]+4,1.57],
          [p[0]+s*4,p[1]+r*.47,p[2]+1,.41]],4);
      }
      bind(head);
    });
  }
  area(4,()=>coiffure(rig,c,head,face,width));
  bind(trunk);
  regalia(rig,c);
  let last,talk=0,focus=0,turn=0,gather=0,spread=0,expression;
  return {head,eye,lip,
    sculpt(actor){
      expression=mouthCurve(actor,1.66,mouthWidth*.001,.116,head,lip);
      const {skinIndex,skinWeight,position}=actor.geometry.attributes;
      for(const [i,joint,w] of mixWeights){
        skinIndex.setXY(i,head.userData.index,joint.userData.index);
        skinWeight.setXY(i,1-w,w);
      }
      const region=new Float32Array(position.count);
      // Nested areas (the iris within the eye) take precedence.
      for(const [start,end,n] of zones.reverse())region.fill(n,start,end);
      actor.geometry.setAttribute('spiritPart',new Float32BufferAttribute(region,1));
      mixWeights.length=zones.length=0;
    },
    perform(time,walking,speaking,framed,context,f,limbs){
      const dt=clamp(time-(last??time),0,.13);last=time;
      const t=time+id*.673,asleep=f===13&&!walking;
      talk=damp(talk,asleep?0:speaking||0,14,dt);
      focus=damp(focus,framed&&!asleep?1:0,6,dt);
      turn=damp(turn,framed||walking||asleep?0:clamp(context?.watch||0,-1,1)*.32,6,dt);
      const beat=sin(t*4.2+sin(t*1.84)),cue=asleep?null:context?.delivery;
      const smile=cue?.smile||0,wink=cue?.wink||0,raise=cue?.brow||0;
      const laugh=cue?.laugh||0,sob=cue?.sob||0,sigh=cue?.sigh||0,bow=cue?.bow||0;
      const blink=asleep?1:Math.max(cue?.blink||0,
        (1-wink)*(1-smoothstep(abs((t+.23*sin(t))%4.13-2),.036,.126)));
      expression(smile);
      const voice=Math.max(talk*(.48+.24*sin(t*23+beat)+.21*cos(t*33)),
        .72*laugh,.83*(cue?.gasp||0),.38*sob,.26*sigh);
      const gaze=(asleep?0:.0024)*Math.tanh(4*sin(t*1.87+.5*cos(t*2.3)));
      eye.scale.y=1;
      eye.position.x=gaze+.004*turn+.007*(cue?.glance||0);
      eye.position.z=.138-.009*blink;
      lip.position.y=.059-.017*voice;
      lip.position.z=.145+.002*voice;
      jaw.position.y=.065-.009*voice;
      for(let i=0;i<2;i++){
        const closure=Math.max(blink,i===1?wink:0);
        const squint=focus*(mordra?.16:caine?.091:.036)+talk*.054*(1+beat)+.24*smile-.31*raise;
        lids[i].position.y=.175-.02*closure-.007*squint*(1-closure);
        lids[i].position.z=.119+.011*closure;
        brow[i].position.y=.209+.0043*talk*(beat+.35*sides[i])+.003*focus*(mordra?sides[i]:caine?1:0)+.011*raise;
        brow[i].rotation.z=sides[i]*(.046*talk*beat+(caine?-.103:mordra?.064:0)*focus-.103*raise-.084*smile);
      }
      if(id===144)limbs[0].shoulder.rotation.y=0; // Release the reach around Trent.
      if(asleep)return;
      const breath=sin(t*(caine?2.64:1.75));
      if(id===142)trunk.rotation.z=0;
      trunk.rotation.x+=.011*breath+(caine?.073:mordra?.034:0)*focus+.32*bow+.048*sigh+.068*sob;
      head.rotation.x+=.013*breath+.032*talk*beat+.14*(cue?.nod||0)-(caine?.061:.025)*focus
        +.194*(cue?.pitch||0)+.16*bow-.074*laugh+.093*sob;
      head.rotation.y+=turn-.036*talk*sin(2.47*t)+.255*(cue?.shake||0)+.18*(cue?.glance||0);
      head.rotation.z+=focus*((mordra?-.088:caine?.054:.015)+.023*sin(t*1.69))+.133*(cue?.tilt||0);
      if(context?.reunion){
        const side=id===144?1:-1,{close,address,squeeze}=context.reunion;
        // Keep the arms linked while both turn to acknowledge the Avatar.
        const toward=address*(1-(cue?.smith?.regard||0));
        head.rotation.y+=side*(1.08*toward-.21)-turn;
        head.rotation.z+=side*(.05+.075*close)*(1-toward);
        head.rotation.x-=side*(id===142?.53:.37)*(.43+.57*close)*(1-.72*toward);
        // Keep their shoulders steady under the dialogue gestures. A full
        // bow or independent idle turn would carry her hand into his chest.
        trunk.rotation.set(.025+.057*close+(side>0?.135:.085)*squeeze+.004*breath,0,0);
        if(id===144){
          const [right,left]=limbs;
          // Lift the wide cuff over his forearm before they meet. As they
          // lean in, bend the elbow to keep her palm against his tunic.
          const lift=smoothstep(close,0,.82);
          left.shoulder.rotation.set(-.48-1.46*lift-.12*squeeze,0,-.03-.225*lift+.18*squeeze);
          left.elbow.rotation.set(-.38+.055*lift-.125*squeeze,0,-.08-.156*squeeze);
          right.shoulder.rotation.set(-.9,-.42*close,-.3-.8*close);
          right.elbow.rotation.set(-.62,0,.7-.11*squeeze);
          return;
        }
        for(const {k,shoulder,elbow} of limbs){
          const inner=k!==side;
          shoulder.rotation.x=inner?-1.02:-.48-1.36*close;
          shoulder.rotation.z=inner?k*(.3+.75*close):-k*(.03+.24*close);
          elbow.rotation.x=inner?-.46:-.38+.24*close;
          elbow.rotation.z=inner?-k*.5:-k*.18;
        }
        return;
      }
      if(context?.hammer){
        const {lift,drive}=context.hammer;
        trunk.rotation.x+=.17-.21*lift+.24*drive;
        trunk.rotation.y+=.08-.13*lift+.15*drive;
        head.rotation.x+=.32+.11*lift-.13*drive;
        head.rotation.y-=turn+.29+.1*drive;
        for(const {k,shoulder,elbow} of limbs){
          shoulder.rotation.x=-.51-.45*drive-.42*lift;
          elbow.rotation.x=-.81+.35*drive-.63*lift;
          elbow.rotation.z=-k*.45;
        }
      }
      if(cue?.smith){
        const p=cue.smith;
        // His body is still planted at the cage. Turn from the shoulders
        // first, then meet the sightline of the dialogue camera.
        const toward=clamp(context.seatTurn??context.watch??0,-1.2,1.2);
        const turnTo=p.look*toward,work=context.hammer?1:0;
        trunk.rotation.y+=.42*turnTo+.19*p.pace;
        trunk.rotation.x+=.49*p.slump+.09*p.sob-.09*p.tense-.14*p.look;
        trunk.rotation.z=-.06*p.pain-.055*p.pace;
        head.rotation.x+=.22*p.slump-.04*p.tense+.074*p.pain
          +.22*p.hold*(1-p.slump)-(.14+.3*work)*p.look;
        head.rotation.y+=.58*turnTo+.21*work*p.look
          +.59*p.search+.34*p.pace+.38*p.hold;
        head.rotation.z+=.17*p.puzzled+.09*p.pain+.028*p.sob;
      }
      if(caine){
        // Gather both hands, sweep outward, then lower them. Ease back to
        // rest even if the player skips the narration halfway through.
        const age=!walking&&(f<=2||f===10)?cue?.sweepAge||0:0;
        const open=smoothstep(age,.57,1.56);
        gather=damp(gather,smoothstep(age,0,.7)*(1-open),16,dt);
        spread=damp(spread,open*(1-smoothstep(age,1.64,2.52)),16,dt);
        for(const {k,shoulder,elbow} of limbs){
          shoulder.rotation.x-=.61*gather+.75*spread;
          shoulder.rotation.z+=k*.5*spread;
          elbow.rotation.x-=1.25*gather+.68*spread;
          elbow.rotation.z=k*(.47*spread-.76*gather);
        }
      }
    }
  };
}

function coiffure(rig,c,head,face,width){
  const {path,sheet,oval,bind}=rig,{id,locks:hair}=c;
  bind(head);
  const caine=id===247,mordra=id===143,long=id===144||id===145;
  const light=mix(hair,pale,mordra?.35:.063),dark=mix(hair,ink,.57);
  const style=id===147?1.28:mordra?.79:id===145?.12:caine?.39:.51;
  function strand(a,v){
    const x=sin(a),z=cos(a),side=abs(x);
    const part=id===144?.22*bell(x,.21):caine?-.046*x-.07*sin(4*x):
      id===142?.14-.21*bell(x,.41):id===147?-.29*bell(x,.28):0;
    const start=lerp(-.89,style+part,smoothstep(z,-.61,.82));
    const arc=lerp(start,PI*.5,v),r=cos(arc);
    const texture=3*sin(a*29+v*7)+2*cos(a*41+v*4);
    const fullness=mordra?48*side*r:long?26*r:caine?11:2;
    const taper=(1-smoothstep(v,0,.23))*smoothstep(z,.35,.89);
    return [x*r*(161*width+fullness+texture),1762+sin(arc)*(caine?244:233),
      z*r*(188+texture+fullness*.53-34*taper)-8,.76+.17*sin(33*a+v*8)+.12*sin(v*PI)];
  }
  sheet(hair,56,12,(u,v)=>strand(2*PI*u,v));
  for(let i=0;i<24;i++){
    const a=i*PI/12,locks=[];
    for(let j=0;j<=7;j++){
      const v=.91*j/7,p=strand(a+v*(caine?.94:-.51)+.043*sin(v*9+i),v);
      locks.push([...p.slice(0,3),1+8*sin(v*PI),.78+.19*sin(v*8+i)]);
    }
    path(i%3?hair:light,locks,5,.53);
  }
  for(const s of sides){
    if(mordra){
      // A high centre part, combed back over two rolls at the ears.
      oval(hair,133*s,1784,-13,55,103,95,15);
      for(let i=0;i<10;i++){
        const lock=[];
        for(let j=0;j<=10;j++){
          const u=j/10,a=u*2.43,p=sin(u*PI);
          lock.push([s*(1+163*sin(a)+6*sin(u*9+i)),1788+128*cos(a)+i*5+12*sin(6*u),
            125-9*i-97*u+6*cos(i*6+8*u),3+16*p,.74+.26*p]);
        }
        path(i%4?hair:light,lock,6);
      }
      oval(0xdab38a,s*140,1686,31,7,13,7);
    }else if(long){
      for(let i=0;i<11;i++){
        const a=.88+i*.201,w=sin(a),z=cos(a),d=51*cos(i*2.15),lock=[];
        for(let j=0;j<=11;j++){
          const v=j/11,r=116+60*smoothstep(v,0,.29)+16*sin(v*11+i*1.71);
          lock.push([s*w*r,1920-(532-d)*v,z*(143+83*v)+14*sin(17*v+3*i),
            28+4*sin(9*v+i)-26*v**6,.82+.21*sin(v*17+i)]);
        }
        path(i%4?hair:light,lock,6);
      }
      oval(id===145?0x4fdf98:0xe8c57e,139*s,1685,57,10,23,10,9);
    }else if(caine){
      for(let i=0;i<8;i++){
        const z=94-i*23;
        path(i%4?hair:light,[[s*121,1903,z-7,17],[s*147,1872,z,22],
          [s*153,1815,z-12,24],[s*145,1759,z+14,21],[s*153,1718,z-7,23],
          [s*143,1662-i*6,z-17,18],[s*131,1628-i*7,z,2]],6);
      }
    }
  }
  if(caine||id===145||id===146)for(let i=0;i<14;i++){
    const x=i*16-104,lock=[];
    const end=id===145?1761+7*sin(i*2):caine?1843+.003*x*x+21*sin(i*1.13):1844+19*cos(i*8);
    for(let j=0;j<=10;j++){
      const v=j/10,angle=.34+1.34*v;
      const u=x+(id===145?4:19)*cos(v*PI)+9*sin(9*v+i*.5);
      lock.push([u,1754+231*cos((angle-.28)*.85)+v**2*(end-1840)-.001*x*x,
        177*sin(angle)-.003*u*u+8*sin(i*2+v*6),
        (id===145?22:21)*sin(.08+3.04*v),.83+.24*cos(14*v+3*i)]);
    }
    path(i%5?hair:light,lock,6);
  }
  if(caine||id===142||id===141){
    const length=id===142?64:caine?14:77;
    // Shade beneath the chin and connect the whiskers to both jawlines.
    sheet(dark,28,4,(u,v)=>{
      const a=(u-.5)*PI,r=132-58*(1-v);
      const floor=1579-(caine?10:41);
      return [r*sin(a),lerp(floor,1633,v)+119*sin(a)**4,19+(136-25*(1-v))*cos(a),.76+.19*v];
    });
    for(let i=-13;i<=13;i++){
      const u=i/13,x=125*u,k=abs(u),y=1637+121*k**3+5*sin(3*i);
      const h=1576-length*(1-k*k)+51*k*k+12*sin(i*36);
      const z=164-81*k*k;
      path(i%4?hair:dark,[[x,y,face(x,y)-7,9],[x*.98,y-21,face(x,y-11)+1,15],
        [x*.98+5*cos(i*7),(y+h)*.5,z-5+7*sin(i),17],[x*.92,h+15,z+2,13],
        [x*.86+9*sin(i*3),h,z+4*cos(i*5),1]],6);
    }
  }
  if(caine||id===142||id===147||id===141)for(const s of sides){
    for(let j=0;j<5;j++){
      const y=1681-j*2,x=20+j*4;
      path(j%3?dark:hair,[[0,y+5,face(2,y+5)+3,4],[s*x,y,face(x,y)+6,7],
        [s*(44+j*2),y-6,face(44,y-6)+5,7],[s*(61+j*2),y-20,face(57,y-20)+2,5],
        [s*70,y-37,face(66,y-37),1]],6);
    }
  }
}

function regalia(rig,{id,trim,coat}){
  const {profile,path,oval,sheet}=rig;
  const cord=0xcfab69;
  if(id===143||id===247||id===141){
    // The spirit portraits show a rose gathered collar on Mordra, and a
    // wide, pale hood thrown back over Caine's shoulders.
    const hood=id!==143;
    profile(coat,[[1415,167,151],[1473,157,142],[1546,118,102],[1574,96,88]],24,.018);
    // Tension across the shoulders, gathering toward a dip on the chest.
    const fold=(u,v)=>{
      const a=2*PI*u,front=cos(a),sag=Math.max(0,front)**2;
      const creases=sin((hood?4:6)*PI*v+.87*sin(3*a)+.45*cos(5*a));
      const y=1485+110*v-((hood?108:85)+8*sin(3*a))*sag-25*front;
      const edge=1-smoothstep(v,.77,1);
      const radius=(hood?181:153)+54*edge+13*creases;
      return [radius*sin(a),y,(169+32*edge+13*creases)*front,.77+.24*creases+.12*v];
    };
    sheet(trim,44,15,fold);
    sheet(mix(coat,trim,.35),44,3,(u,v)=>{
      const [x,y,z]=fold(u,1),a=2*PI*u;
      return [lerp(x,84*sin(a),v),lerp(y,1543,v)-18*sin(PI*v),lerp(z,77*cos(a),v),.84-v*.64];
    });
    // Also line the standing part behind the neck, viewed from the front.
    sheet(mix(coat,trim,.35),22,2,(u,v)=>{
      const [x,y,z]=fold(.25+.5*u,1);
      return [x,y-(1-v)*114,z,.37+.47*v];
    },true);
    for(const v of [0,1]){
      const seam=[];
      for(let j=0;j<=36;j++)seam.push([...fold(j/36,v).slice(0,3),v?8:6]);
      path(v?mix(trim,pale,.22):coat,seam,5);
    }
  }else{
    profile(trim,[[1476,157,122],[1499,189,144],[1535,121,114],[1557,108,97],[1565,92,83]],24,.021);
  }
  if([140,143,144,147,247].includes(id)){
    for(const s of sides){
      const line=[];
      for(let j=0;j<=9;j++){
        const u=j/9,x=s*211*u,y=1317+145*u**1.6,z=(id===143||id===247?219:196)-64*u*u;
        line.push([x,y,z,3.9]);
        if(id===140||id===147)oval(cord,x,y,z,10,11,9,7);
      }
      path(cord,line);
    }
    const z=id===143||id===247?219:198;
    oval(cord,0,1311,z,31,43,13,14);
    oval(id===143?0x993475:id===247?0x734d95:0x2c667c,0,1312,z+11,21,30,12,14);
    oval(pale,-5,1322,z+23,3,5,2,6);
  }
}
