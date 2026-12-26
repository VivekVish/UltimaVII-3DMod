import * as T from 'three';
import {cloth} from './people-cloth.js';
import {tailor} from './avatar-outfit.js';

const {PI,sin,cos,abs,max,min,hypot}=Math;
const gold=0xd4a65e,silver=0xc2d2d8,pearl=0xfff2cd;
const tau=2*PI;

// Fit the opening after the facial sculpt. Sample the forehead, temples
// and back of the hair in the same coordinates as the eye line. A band
// needs the local contour, a closed cap must clear all the hair above it.
function fit(portrait,eye,face,open){
  const scale=face==='elder'?.73:1,z0=face==='elder'?.12:face==='young'?.115:0;
  const p=portrait.geometry.attributes.position;
  const n=48,section=new Float32Array(n);
  let top=0;
  for(let i=0;i<p.count;i++){
    const y=(p.getY(i)-eye)/scale;
    top=max(y,top);
    if(y<-.1||open&&y>.39)continue;
    const x=p.getX(i)/scale,z=(p.getZ(i)/scale-z0)*.84;
    if(y<.095+.105*z/.51)continue;
    const k=Math.round(Math.atan2(x,z)*n/tau+n)%n;
    section[k]=max(section[k],hypot(x,z));
  }
  // A stretched seam spans small hollows between locks. Smooth the
  // support of each section and interpolate between the samples.
  const hull=section.map((_,i)=>{
    let r=.425;
    for(let j=0;j<n;j++)r=max(r,section[j]*cos((i-j)*tau/n));
    return r;
  });
  const radius=a=>{
    const k=(a/tau+2)*n,i=Math.floor(k),t=k-i;
    return .025+hull[i%n]*(1-t)+hull[(i+1)%n]*t;
  };
  return {top,z0,radius,scale};
}

// From the turned-in lining, over the lip, across the crown and down
// behind the head. The V at the throat leaves the jaw free to move.
function hood(material,base,trim,detail,fit,coif){
  const {top,z0,radius}=fit;
  const rows=[
    [.49,.29,.73,.32,.34,base],[.523,.355,.86,.54,.51,base],
    [.538,.381,.894,.624,.86,trim],[.553,.419,.917,.64,1.12,trim],
    [.575,.459,.949,.615,.94,trim],[.586,.475,.969,.59,.66,base],
    [.607,.512,.985,.569,1.04,base],[.641,.64,1.035,.467,.95,base],
    [.68,.765,1.042,.317,1.05,base],[.708,.87,1.06,.12,1,base],
    [.712,.907,1.066,-.13,.97,base],[.691,.883,1.025,-.357,.92,base],
    [.618,.771,.966,-.563,.92,base],[.536,.62,.885,-.709,.94,base],
    [.39,.456,.674,-.804,.94,base],[.19,.213,.344,-.89,.85,base],
    [.001,.001,.001,-.917,.71,base]
  ];
  // Hold the dye on either side of a check. Without the extra row the
  // vertex colours just blend into a single stripe down the scarf.
  const seams=coif?checks(rows,5):rows;
  return new T.Mesh(cloth(seams,(a,[w,h,fall,z,light,c,phase])=>{
    const t=cos(a),s=sin(a),f=.014*sin(9*a+z*4)+.011*sin(14*a-z*3);
    const under=max(0,-t);
    const fullness=coif?.935:1;
    const width=w*fullness+.45*max(0,radius(1.57)-.54);
    const x=s*(width+f+(coif?.057:.25)*under)*(1-.13*under**2);
    const y=t*(t>0?h*(top+.16)/.91:fall)+f;
    const depth=z+z0+.1*t-.164*abs(s)**3*max(0,z*1.6)-.06*under;
    const check=coif&&c===base&&(Math.round(16*a/PI)+phase)%2;
    return [x,y,depth,light*(1+f*6),check?(detail==='check'?trim:0x664d40):c];
  },coif?160:96),material);
}

function checks(rows,from){
  const out=rows.slice(0,from);
  for(let j=from;j<rows.length-1;j++)
    out.push([...rows[j],j%2],[...rows[j+1],j%2]);
  return out;
}

// Profiles run from the seam up to the crown. The last coordinate
// moves the centre of a soft hat as it folds over to one side.
function crown(kind,detail){
  switch(kind){
    case 'beret':return [[.16,1.01,.56],[.19,1.17,.85],[.28,1.29,1,-.04],
      [.44,1.31,1.09,-.088],[.63,1.24,1,-.098],[.83,1.1,1,-.094],
      [.96,.761,.93,-.062],[1,.34,.89,-.061],[.98,.001,.84,-.056]];
    case 'turban':return [[.16,1.05,.61],[.24,1.21,.88],[.4,1.29,1],[.63,1.27,1.11],
      [.84,1.09,1],[.972,.704,1],[1,.365,.87],[.972,.001,.62]];
    case 'toque':return [[.2,1.01,.81],[.28,1.025,.9],[.37,1.11,.8],
      [.51,1.25,.94],[.73,1.32,1.08],[.89,1.225,1],[.97,.961,1],[1,.62,1],[.93,.001,.72]];
    case 'point':return [[.12,1.058,.83],[.22,1.12,1],[.37,1.06,.85],
      [.56,.935,1,.013],[.72,.69,.95,.063],[.86,.48,.92,.14],
      [.964,.313,1,.202],[1,.176,.94,.278],[.955,.097,.89,.361],
      [.861,.001,.76,detail==='ruby'?.41:.487]];
    case 'bonnet':return [[.151,1.061,.71],[.27,1.136,1],[.432,1.156,1.02],[.598,1.122,1],
      [.77,1.045,.95],[.91,.851,1],[1,.508,1],[.96,.001,.8]];
    case 'brim':case 'cocked':return [[.14,1.035,.66],[.24,1.072,.93],
      [.46,1.048,1],[.7,.989,1],[.86,.884,1.04],[.94,.718,.97],[1,.46,.87],[.99,.001,.92]];
    case 'cap':return [[.13,1.013,.64],[.21,1.086,.97],[.39,1.108,1],[.576,1.052,.91],
      [.74,.991,1.07],[.856,.857,1],[.96,.598,.95],[1,.29,.933],[.994,.001,.82]];
    default:return [[.143,1.01,.83],[.25,1.058,.96],[.365,1.047,.93],
      [.5,1.045,1],[.625,1.016,.9],[.74,.947,.98],[.84,.843,1.02],
      [.92,.691,1],[.98,.453,.97],[1,.264,.94],[1,.001,.86]];
  }
}

function knot(g,base,trim,root,chin){
  const [x,y,z]=root;
  g.add(base,new T.SphereGeometry(1,16,10).scale(.117,.085,.1).rotateZ(.56).translate(x,y,z));
  for(const k of [-1,1]){
    const length=chin?.38:.72+k*.143;
    g.strip(k===1?base:trim,14,6,3,(u,v)=>{
      const w=(v-.5)*(.176+.1*sin(3*u))*(1-u**4);
      return [x+(chin?k*.18*u:-.131*sin(2.8*u)+k*.109*u)+w,
        y-u*length+.36*w*k,z+.04*sin(v*6+u*2)+u*(chin?.097:.284+k*.132),.91+.17*sin(v*6+u)];
    },false);
  }
}

// Hardware follows the same curved seam as the cloth beneath it.
function ornaments(g,kind,detail,base,trim,at){
  function jewel(a,y,r,c){
    const [x,h,z]=at(a,y,1.046);
    const bead=(color,size,d)=>{
      const shape=new T.SphereGeometry(1,10,6).scale(size,size,.45*size)
        .rotateY(a).translate(x+d*sin(a),h,z+d*cos(a));
      g.add(color,shape,true);
    };
    bead(gold,r,0);bead(c,.76*r,.029);
  }
  if(detail==='cross'){
    for(let i=-3;i<=3;i++)for(const k of [-1,1]){
      const a=.28*i;
      g.cord(trim,.015,[at(a-.082*k,.019,1.05),at(a,.077,1.07),at(a+.082*k,.143,1.05)]);
    }
  }else if(detail==='studs'||detail==='gems'||detail==='gold'){
    for(let i=-5;i<=5;i++)jewel(i*.286,.069,i%2?.029:.05,
      detail==='studs'?silver:i%2?pearl:gold);
  }else if(detail==='pin'||detail==='plume'){
    const a=detail==='pin'?.69:.54;
    jewel(a,.112,.081,detail==='plume'?0x1968b9:pearl);
    if(detail==='plume'){
      const [x,y,z]=at(a,.117,1.19);
      g.strip(0x3879c8,18,5,6,(u,v)=>{
        const w=.107*(v-.5)*sin(PI*u)**.53;
        return [x+.159*u+w,y+.463*u-.182*u**3-w,z+.065*sin(3*u)+.029*sin(v*PI),.85+.37*sin(v*PI)];
      },false);
    }
  }else if(detail==='sapphire'||detail==='ruby'){
    const [x,y,z]=at(0,detail==='ruby'?.134:.056,detail==='ruby'?1.116:1.049);
    for(const [c,s,d] of [[detail==='ruby'?gold:silver,.132,0],[detail==='ruby'?0xab1527:0x316ec3,.098,.036]]){
      const gem=new T.OctahedronGeometry(s);
      gem.setIndex(Array.from({length:gem.attributes.position.count},(_,i)=>i));
      g.add(c,gem.scale(.82,1.25,.49).translate(x,y,z+d),true);
    }
  }else if(detail==='lamp'){
    const [x,y,z]=at(.64,.135,1.072);
    const mount=shape=>shape.rotateY(.44).translate(x,y,z);
    g.add(gold,mount(new T.CylinderGeometry(.194,.163,.11,32).rotateX(PI/2)),true);
    g.add(silver,mount(new T.TorusGeometry(.163,.028,8,36).translate(0,0,.063)),true);
    g.add(pearl,mount(new T.SphereGeometry(.156,24,12).scale(1,1,.46).translate(0,0,.054)),true);
  }
  if(kind==='comb'){
    for(let i=-6;i<=6;i++){
      const a=i*.12;
      g.cord(base,.038,[at(a,.051,1.036),at(a,.13,1.045),at(a,.226-.012*abs(i),1.006)]);
      g.stud(trim,...at(a,.184-.012*abs(i),1.06),.025);
    }
  }
  if(kind==='kerchief'||kind==='band')knot(g,base,trim,at(-1.93,.078,1.032),false);
}

function cap(material,kind,base,trim,detail,fit,open,g,variant){
  const {radius,z0,top}=fit;
  const turban=kind==='turban',kerchief=kind==='kerchief',beret=kind==='beret';
  const brim=kind==='brim'||kind==='cocked'||kind==='point';
  const ribbon=kind==='ribbon',metal=kind==='diadem';
  const broad=kind==='toque'||turban,bonnet=kind==='bonnet';
  const slant=sin(variant),tilt=beret?.057+.048*slant:.028*slant;
  const edge=a=>.134+(bonnet?.236:brim?.149:.1)*cos(a)+.012*sin(3*a)+tilt*sin(a)
    -(detail==='sapphire'?.065*max(0,1-abs(a)*1.37):0);
  const at=(a,y,r=1)=>{
    const d=(radius(a)-(open?.014:0))*r;
    return [d*sin(a),edge(a)+y,z0+d*cos(a)/.84];
  };
  const rise=ribbon?.079:metal?.12:broad?.194:.153;
  const band=brim||turban||bonnet||kind==='comb'?trim:base;
  // The turned hem tucks back into the hair. Two staggered folds give
  // a tied wrap its tension, with a contrasting selvage on the caps.
  const rows=[[0,.71,.29,band],[0,1,.61,band],[.083,1.041,.93,band],
    [.184,1.05,1.1,band],[.251,1.044,.88,band],[.301,1.04,.84,band],
    [.468,1.053,1.014,band],[.625,1.035,.81,band],[.69,1.026,.61,band],
    [.745,1.048,1.01,band],[.904,1.044,1.12,band],[1,1.03,.87,band],
    [1,open?.71:.995,.56,band]];
  const height=top+(kind==='point'?.419:kind==='toque'?.316:kerchief?.054:turban?.196:.092);
  const start=rows.length;
  if(!open)for(const [u,r,l,dx=0] of crown(kind,detail))rows.push([u,r,l,base,dx]);
  const seams=detail==='check'?checks(rows,start):rows;
  const shape=cloth(seams,(a,[u,r,light,c,offset,phase])=>{
    const gather=sin(a*9+u*2)*.009+sin(a*5-u)*.008;
    const pleat=bonnet?cos(16*a+u*3):broad?cos(a*(turban?12:24)+u*1.3):0;
    const fold=offset===undefined;
    if(fold){
      const wrap=kerchief||kind==='band'||turban;
      const y=rise*u+(wrap?.037*sin(3*u+2*a)*sin(u*PI):0);
      if(turban)c=cos(12*a)>0?base:trim;
      else if(detail==='stripe')c=u>.29&&u<.652?trim:base;
      else if(u<.24&&kind!=='comb'&&detail!=='cross')c=trim;
      return [...at(turban?a-.095*u:a,y,r+gather),light,c];
    }
    const dx=offset+gather*u*(1-u);
    const d=r*(radius(a)+gather+.019*pleat);
    const fall=beret?(.076+.067*slant)*sin(a)*r:kerchief?.023*sin(3*a+u*7):0;
    const y=edge(a)*(1-u)+height*u+fall+gather*r;
    if(turban)c=cos(12*a)>0?base:trim;
    if(detail==='check')c=(Math.round(a*24/PI)+phase)%2?base:trim;
    if(detail==='stripe')c=Math.round(u*8)%2?trim:base;
    const angle=turban?a-.098+.16*u:a;
    return [d*sin(angle)+dx,y,z0+d*cos(angle)/.84-.065*u,light*(1+.14*pleat+4*gather),c];
  },turban||detail==='check'?192:96);
  if(brim){
    const cocked=kind==='cocked',point=kind==='point';
    // Roll the outside edge up through the thickness of the felt.
    g.strip(base,72,8,10,(u,v)=>{
      const a=u*tau,t=sin(a),lip=v>.86;
      const extension=min(1,v/.86)*(point?.251:cocked?.31:.398+.093*slant);
      const r=1.004+extension-(lip?.024:0);
      const turn=cocked?.377*t*t:point?.05*t-.086*cos(a):-.03*cos(a)+.04*sin(3*a+variant)+.056*slant*t;
      return [...at(a,.014+turn*extension/.36+(lip?.026:0),r),lip?1.17:.94];
    },false);
  }
  ornaments(g,kind,detail,base,trim,at);
  return new T.Mesh(shape,material);
}

export function portraitHeadwear(style,portrait,eye,material,extra){
  const [kind,base,trim,detail]=style.headwear;
  const open=['diadem','ribbon','band','comb'].includes(kind);
  const size=fit(portrait,eye,style.face,open),g=tailor();
  let hat;
  if(kind==='hood'||kind==='coif'){
    hat=hood(material,base,trim,detail,size,kind==='coif');
    if(detail==='check')knot(g,base,trim,[.05,-.869,.445],true);
  }else hat=cap(material,kind,base,trim,detail,size,open,g,style.variant??0);
  hat.castShadow=hat.receiveShadow=true;
  hat.name='Portrait '+kind;
  portrait.add(hat);
  const accents=g.attach(portrait,'Trim for '+kind);
  for(const piece of accents?[hat,accents]:[hat]){
    piece.position.y=eye;
    piece.scale.setScalar(size.scale);
    extra.push(piece);
  }
}
