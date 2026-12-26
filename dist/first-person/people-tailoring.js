import * as T from 'three';
import {mergeGeometries} from './lib/utils/BufferGeometryUtils.js';

const {PI,sin,cos,pow,abs,min,max}=Math;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);

// Fitting measurements in the bind pose of each donor garment. Front,
// shoulder and back each have a different drop. The merchant's fur lapels,
// for example, stand much further forward than the farm worker's shirt.
//         neck y,z | shoulder width, front, back | bottom y at front, side, back
const cuts={
  merchant:[.628,.039, .357,.246,.361, .428,.488,.429],
  sultan:  [.628,.039, .381,.292,.325, .267,.406,.429],
  king:    [.640,.090, .335,.268,.168, .474,.458,.455],
  monk:    [.638,.024, .324,.252,.214, .425,.486,.468],
  archer:  [.630,.025, .288,.207,.171, .486,.489,.464],
  farmer:  [.604,.008, .337,.166,.235, .409,.432,.423],
  innkeeper:[.634,.042,.442,.206,.359, .431,.431,.421],
  woman:   [.577,-.018,.305,.21,.198,  .419,.425,.416],
  lady:    [.577,-.018,.281,.181,.172, .454,.505,.451],
  warrior: [.647,.037, .181,.208,.152, .533,.601,.577]
};

// Keep the same neck socket on the children's tunics. Change how far
// the cloth spreads, and how it falls at the front, shoulders and back.
const collars={
  laces:  [.604,.008, .348,.165,.232, .422,.449,.427],
  wrap:   [.604,.008, .357,.173,.241, .394,.434,.408],
  point:  [.604,.008, .354,.169,.236, .394,.441,.42],
  toggle: [.604,.008, .344,.161,.228, .448,.457,.439],
  petal:  [.604,.008, .381,.183,.247, .387,.403,.386],
  bow:    [.604,.008, .364,.172,.241, .42,.428,.416],
  buttons:[.604,.008, .352,.162,.23,  .426,.451,.432],
  bib:    [.604,.008, .351,.174,.232, .314,.442,.431]
};

// Pack fibre height, border and embroidery into one mipmapped swatch.
// The low-frequency pattern follows the cut of the hem while individual
// stitches disappear naturally as the wearer moves away from the camera.
const swatches=new Map();
function fabric(rich) {
  if(swatches.has(rich))return swatches.get(rich);
  const w=128,h=384,data=new Uint8Array(w*h*4);
  let seed=29;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h,x=u*2*PI,idx=(w*j+i)*4;
    seed=Math.imul(seed,1664525)+1013904223|0;
    const yarn=cos(x*17+sin(v*41))*sin(v*367+.69*sin(x*4));
    const stitch=.59+.41*cos(x*14+v*215.);
    const thread=(p,d=.004)=>1-smooth(d,d+.003,abs(v-p));
    const hem=thread(.924)+thread(.857)*.69+thread(.162)*.73;
    const vine=thread(.89+.019*sin(x*2))+.63*thread(.89-.019*sin(x*2));
    const grain=cos(x*3+sin(v*18))*sin(v*51+cos(x*2));
    const sprig=.51+.122*sin(x);
    const leaf=sin(2*x)*sin(29*(v-sprig))+.52*cos(8*x+cos(v*41));
    const motif=cos(2*x)*cos(31*v+.29*sin(x));
    const damask=pow(1-abs(motif-.11)*.67,9)*smooth(.2,.34,v)*(1-smooth(.76,.85,v));
    const fibre=.76+.166*yarn+.26*(seed/4294967296)+.055*grain;
    data[idx]=255*min(1,fibre+(rich?.103*leaf:0));
    data[idx+1]=255*min(1,(hem+(rich?vine:thread(.903,.002)*.47))*(.55+.45*stitch));
    data[idx+2]=255*min(1,thread(.946)*stitch+thread(.183)*stitch+(rich?.31*damask:0));
    data[idx+3]=255;
  }
  const map=new T.DataTexture(data,w,h);
  map.wrapS=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.anisotropy=4;
  map.needsUpdate=true;
  const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0011,
    color:0xffffff,vertexColors:true,roughness:rich?.73:.95,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 weave=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=weave.r;
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 braid=${rich?'vec3(.82,.49,.17)':'mix(diffuseColor.rgb,vec3(.50,.34,.19),.43)'};
      diffuseColor.rgb=mix(diffuseColor.rgb,braid,weave.g)+.13*braid*weave.b;
    `);
  };
  mat.customProgramCacheKey=()=>rich?'brocade':'homespun';
  swatches.set(rich,mat);
  return mat;
}

// Cut a waist band into the shoulder cloth mesh. Both sit on the trunk
// joint, share the same woven material and can be drawn in one pass.
function sash(style,coords,uv,colors,tri){
  const col=new T.Color(style.sash),n=64;
  const round=x=>Math.sign(x)*pow(abs(x),.78);
  const height=style.collar==='petal'?.056:style.collar==='wrap'?.047:.039;
  const rows=[[1,.88,.34],[1,1,1.15],[.76,1,.91],[.21,.989,.71],
    [-.19,1,1.05],[-.76,.997,.92],[-1,1,.68],[-1,.88,.32]];
  for(const [j,[h,r,light]] of rows.entries()){
    for(let i=0;i<=n;i++){
      const a=2*PI*i/n,b=coords.length/3;
      coords.push(.294*r*round(sin(a)),.065+height*h-.006*sin(a),.206*r*round(cos(a))-.027);
      uv.push(16*i/n,.5-.469*h);
      colors.push(col.r*light,col.g*light,col.b*light);
      if(j&&i)tri.push(b-n-2,b-1,b-n-1,b-1,b,b-n-1);
    }
  }
}

// Sweeping an open curve from inside the collar over the shoulders gives
// the lining and the turned hem actual thickness. Tailors leave extra cloth
// around the shoulder blades; it gathers into pleats at the fastener.
function pattern(style,body,neckZ) {
  const {collar}=style;
  const child=collars[collar];
  const [neck,origin,w,front,back,fy,sy,by]=child??cuts[style.sultan?'sultan':style.type==='lady'?'lady':body];
  // Centre the lining on the fitted head. The lower rows still follow
  // the donor garment over the chest and shoulder blades.
  const fitted=neckZ!=null&&!style.sultan&&body!=='warrior';
  const z=fitted?min(origin,neckZ):origin;
  const bib=style.type!=='ranger'&&(style.face==='beard'||style.face==='elder')?origin:z;
  const {type,variant}=style;
  const long=type==='sage'||type==='penitent'||type==='lady';
  const court=type==='noble'||type==='mayor';
  const shawl=type==='bard'||type==='sailor'||type==='scout';
  const wrap=shawl||collar==='wrap';
  // The larger heads need clearance behind the ears, especially in a
  // standing collar. Keep the edge below the beard out over the chest.
  const broad=body==='merchant'||body==='innkeeper';
  const ease=fitted?(body==='merchant'?.036:body==='innkeeper'?.025:wrap||court?.018:.009):0;
  const tie=!style.plain&&(type==='trade'||type==='town'||collar==='laces'||type==='peasant');
  const rich=court||type==='lady'||type==='sage'||type==='jester'||collar==='petal'||collar==='point';
  const wide=long||shawl;
  // Leave room under the braid for the mage's raised sleeves at his desk.
  const draped=body==='innkeeper'||body==='farmer'||body==='woman';
  const width=w+(style.erethian?.098:style.penumbra?.091:long?.06:shawl?.013:0);
  const f=front+(style.erethian?.045:long?.026:shawl?.014:type==='peasant'?.03:0),b=back+(style.penumbra?.067:wide?.022:0);
  const drop=fy-(long?.122:type==='peasant'?.129:0);
  const side=sy-(long?.11:shawl?.034:0),rear=by-(long?.112:shawl?.038:0);
  const top=neck+(wrap?.064:court||collar==='buttons'?.042:body==='woman'?.052:.031);
  const phase=variant*.073;
  const color=new T.Color(style.plain?style.dye:({mayor:0x243b56,bard:0x812819,peasant:0x735939})[type]??style.accent);
  const trim=color.clone().multiplyScalar(.56);
  const dye=type==='jester'||collar==='buttons'?new T.Color(style.dye):color;
  const lining=child&&new T.Color(style.sleeve);
  // Step, half width, front/back extent, front/shoulder/back height,
  // amount of light caught by the fold.
  const rows=[
    [0,.033,z+.031,.035-z,neck-.022,neck-.008,neck,.18],
    [.08,.099,bib+.096,.100-z,top-.028,top,top+.009,.43],
    [.106,.113,bib+.113,.119-z,top-.024,top+.002,top+.013,1.25],
    [.14,.12,bib+.121,.122-z,top-.029,top-.004,top+.009,1],
    [.24,.127,bib+.123,.129-z,neck-.018,neck+.021,neck+.032,.78],
    [.29,.138,bib+.122,.138-z,neck-.024,neck+.016,neck+.023,.52],
    [.37,.16,mix(bib+.124,f,.36),mix(.137-z,b,.36),mix(neck,drop,.24),neck+.006,neck+.013,1.05],
    [.58,mix(.167,width,.61),mix(bib+.143,f,.78),mix(.149-z,b,.8),mix(neck,drop,.49),mix(neck,side,.27),mix(neck,rear,.37),.97],
    [.81,width*.944,f*.967,b*.953,mix(neck,drop,.83),mix(neck,side,.75),mix(neck,rear,.75),1],
    [.94,width,f,b,drop+.008,side+.007,rear+.009,.89],
    [.966,width*1.002,f+.001,b+.001,drop+.003,side+.002,rear+.003,1.14],
    [.984,width-.004,f-.005,b-.004,drop,side,rear,.42],
    [1,width*.76,f*.72,b*.71,drop+.017,side+.015,rear+.016,.16]
  ];
  function point(a,t,relief=1){
    let k=1;
    while(k<rows.length-1&&rows[k][0]<t)k++;
    const L=rows[k-1],R=rows[k],v=(t-L[0])/(R[0]-L[0]);
    const prev=rows[k-2]||L,next=rows[k+1]||R;
    const sample=j=>{
      const slope=(R[0]-L[0])/(R[0]-prev[0])*(R[j]-prev[j]);
      const after=(R[0]-L[0])/(next[0]-L[0])*(next[j]-L[j]);
      return mix(L[j],R[j],v*v*(3-2*v))+v*(1-v)*(slope*(1-v)-after*v);
    };
    const c=cos(a),s=sin(a),near=max(0,c),spread=smooth(.14,.88,t);
    const bias=wrap?.72:tie?.11:.29;
    const pleat=sin(15*a+4*t*bias+sin(a*5+phase))*.52+
      cos(9*a-3*t*bias+.38*sin(2*a+phase))*.49+.2*sin(24*a+2*t);
    const folds=pleat*(.002+spread*(long?.015:.009))*relief;
    const opening=pow(near,12)*(collar==='bow'?.066:collar==='point'?-.047:tie&&type!=='peasant'?.019:court?-.022:wrap?.009:-.01);
    const scallop=collar==='petal'||collar==='bow'?.014*cos(12*a):0;
    const flap=.026*bias*s*near*sin(4*t)+.056*s*near*wrap;
    const rim=smooth(0,.08,t)*(1-smooth(.29,.75,t));
    // From the collar outwards, spread the shoulder seam over the
    // rounded sleeve cap. The arm sits behind the centre of the chest.
    const seam=draped?spread:0,sleeve=seam*s*s;
    const roll=sleeve*(1-smooth(.62,.966,t));
    const x=s*(sample(1)+folds+(fitted&&broad?.011*rim:0)+.021*roll)*(1+.20*seam*c*c);
    const y=mix(sample(5),sample(c>0?4:6),c*c)+folds*.57+flap+
      (opening+scallop)*smooth(.35,.9,t)-.017*near*near*bias*sin(6*t+2*s)+.021*roll;
    const pinch=(court?.009:wrap?.016:.007)*sin(18*a+phase+3*t*bias)*sin(smooth(.18,.99,t)*PI)*relief;
    const depth=mix(-sample(3),sample(2),(c+1)*.5)+c*(folds+pinch)
      -ease*max(0,-c)*rim+sleeve*(.049*c-(body==='innkeeper'?.053:.014));
    return new T.Vector3(x,y,depth);
  }
  const coords=[],uv=[],colors=[],tri=[];
  const n=80;
  const bands=[[0,rows[0][7]]];
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],steps=Math.ceil((b[0]-a[0])/.071);
    for(let s=1;s<=steps;s++)bands.push([mix(a[0],b[0],s/steps),mix(a[7],b[7],s/steps)]);
  }
  for(let j=0;j<bands.length;j++){
    const [t,light]=bands[j];
    for(let i=0;i<=n;i++){
      const a=(2*i/n-1)*PI;
      const p=point(a,t);
      coords.push(p.x,p.y,p.z);
      uv.push(i/n*(court?10:12),t);
      const x=i-n/2;
      const seam=wrap||t<.2?1:x===0?.29:abs(x)===1?1.15:1;
      const shade=light*(.87+.12*cos(a*8+phase)+.08*sin(17*a+phase))*seam;
      const stole=type==='sage'&&abs(x)<3&&t>.18;
      const band=child&&(collar==='wrap'&&t>.74||collar==='point'&&t<.28||
        collar==='petal'&&t>.84||collar==='bib'&&t>.35&&t<.85);
      const col=t<.095||stole?trim:band?lining:a>0?color:dye;
      colors.push(col.r*shade,col.g*shade,col.b*shade);
      if(j>0&&i>0){
        const b=j*(n+1)+i;
        tri.push(b-n-2,b-1,b-n-1,b-1,b,b-n-1);
      }
    }
  }
  if(style.sash)sash(style,coords,uv,colors,tri);
  const g=new T.BufferGeometry();
  g.setIndex(tri);
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return {g,point,rich,court,tie,wrap,neck,width,f,b,drop,side,rear};
}

// Take in the donor cloak underneath the outer garment. Leave the arms
// and skirt in place and lower only its shoulder seam and rolled neckline.
// Neither the separate portrait nor the player's rig enters this path.
function fitUnderlay(body,geometry,{neck,width,f,b,drop,side,rear}){
  const p=geometry.attributes.position;
  if(body==='warrior')return;
  const low=min(drop,side,rear)-.08;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(y<low||body==='archer'&&z<-.112&&x<-.059)continue;
    const u=x/width,v=(z+(b-f)*.5)*2/(f+b);
    const r=Math.sqrt(u*u+v*v);
    const hem=mix(side,z>0?drop:rear,v*v/max(.0001,r*r));
    const cap=mix(neck-.044,hem-.009,smooth(.53,1.065,r));
    if(y<cap-.045)continue;
    const fit=cap-.045*Math.exp(-(y-cap+.045)/.045);
    const covered=1-smooth(1.04,1.28,r);
    p.setY(i,mix(y,fit,covered));
  }
}

const hardware=new T.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.38});

// A centre part and two banks of waves fitted around the existing coils
// portrait. The loose ends turn under at the collar. Keep the ornaments
// in portrait space so they move with the head, including on the pillow.
let chestnut;
function hairMaterial(){
  if(chestnut)return chestnut;
  const width=512,height=64,data=new Uint8Array(width*height);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const v=2*PI*j/height,u=2*PI*i/width;
    const strand=u+.015*sin(4*u+v)+.005*sin(14*u-v);
    data[j*width+i]=190+25*cos(87*strand)+12*sin(137*strand+v)+20*sin(42*strand);
  }
  const map=new T.DataTexture(data,width,height,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.anisotropy=4;
  map.needsUpdate=true;
  chestnut=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,side:T.DoubleSide,
    map,bumpMap:map,bumpScale:.0008});
  chestnut.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.rgb*=texture2D(map,vMapUv).r;');
  };
  chestnut.customProgramCacheKey=()=>'chestnut';
  return chestnut;
}

export function mageHeaddress(portrait,hair){
  // Height, width and depth radii.
  const profile=new T.CatmullRomCurve3([
    [1.022,.001,.001],[1.002,.16,.20],[.946,.304,.354],[.825,.447,.51],
    [.69,.528,.58],[.55,.578,.63],[.375,.609,.661],[.17,.614,.676],
    [-.07,.60,.665],[-.28,.628,.655],[-.47,.603,.606],[-.64,.532,.58],
    [-.796,.495,.543],[-.866,.446,.473]
  ].map(r=>new T.Vector3(...r)));
  const pos=[],rgb=[],uv=[],indices=[],base=new T.Color(hair);
  const n=56,rows=36;
  for(const s of [-1,1])for(let j=0;j<=rows;j++){
    const t=j/rows,{x:y,y:w,z:d}=profile.getPoint(t);
    const loose=smooth(.31,.79,t),part=.804*smooth(-.632,-.362,-y)+.215*loose;
    for(let i=0;i<=n;i++){
      const u=i/n,asymmetry=s*smooth(0,.32,u+part)*(1-smooth(.7,1,u));
      const wave=sin(21*t+6*u+.6*asymmetry)*loose;
      const edge=1-smooth(0,.054,u);
      const turn=edge*smooth(0,.74,part);
      const a=mix(part,PI,u)+.092*wave*(1-u)-.067*turn;
      const lock=PI*16*u+1.14*sin(18*t+u*4)+.42*asymmetry;
      const ridge=.7*cos(lock)+.3*cos(1.5*lock+.61);
      const r=1+(.015+.045*loose)*ridge+.059*wave-.023*edge-.079*turn;
      const end=smooth(.71,1,t)*(.078*sin(15*u+asymmetry*.5)+.036*cos(lock));
      pos.push(s*w*sin(a)*r,y+end-.012*edge,d*cos(a)*r-.055);
      const light=(1.21+.52*ridge+.28*sin(8*t+3*u)+.14*cos(6*lock))*(1-.19*edge);
      rgb.push(base.r*light,base.g*light,base.b*light);
      uv.push(i/n,t*1.28);
      const v=pos.length/3-1;
      if(j&&i){
        if(s>0)indices.push(v-n-2,v-1,v,v-n-2,v,v-n-1);
        else indices.push(v-n-2,v,v-1,v-n-2,v-n-1,v);
      }
    }
  }
  const waves=new T.BufferGeometry();
  waves.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  waves.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  waves.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  waves.setIndex(indices);
  waves.computeVertexNormals();
  const gold=new T.TorusGeometry(.555,.017,8,48).rotateX(PI/2).scale(.955,1.28,1.087).translate(0,.445,-.052);
  const c=new T.Color(0xe9b857),colors=[];
  for(let i=0;i<gold.attributes.position.count;i++)colors.push(c.r,c.g,c.b);
  gold.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const add=(name,geometry,material)=>{
    const m=new T.Mesh(geometry,material);
    m.name=name;
    m.castShadow=m.receiveShadow=true;
    portrait.add(m);
    return m;
  };
  return [add('Chestnut waves',waves,hairMaterial()),add('Gold circlet',gold,hardware)];
}

// Face 191 wears a saffron turban wound across itself, with a tall
// violet stone over the brow. Each turn tucks under the one above.
// Use the shoulder brocade so the small gold threads filter at a distance.
export function sultanHeaddress(portrait){
  const pos=[],rgb=[],uv=[],indices=[];
  const columns=72,rows=16;
  const silk=new T.Color(0xd67718);
  function turn(centre,width,depth,slope,fall,thickness,height,edge=false){
    for(let j=0;j<=rows;j++){
      const v=j/rows,b=2*PI*(v-.5);
      for(let i=0;i<=columns;i++){
        const a=2*PI*(i/columns-.5),s=sin(a),c=cos(a);
        const fold=.58*sin(4*a+centre*12)+.32*sin(9*a+v)+.18*cos(14*a+4*v);
        const crease=sin(a*3+9*b+centre*8);
        const roll=.012*fold+thickness*cos(b)+.005*crease;
        pos.push(s*(width+roll),centre+height*sin(b)+s*slope+c*fall+.012*fold,
          c*(depth+roll)-.049);
        const light=(.78+.32*sin(b)+.09*fold+.18*cos(b)+.11*crease)*(1-.17*abs(s));
        rgb.push(silk.r*light,silk.g*light,silk.b*light);
        uv.push(9*i/columns,edge?.468+.85*v:.26+.48*v);
        const k=pos.length/3-1;
        if(i&&j)indices.push(k-columns-2,k-columns-1,k-1,k-1,k-columns-1,k);
      }
    }
  }
  // A cloth cap beneath the crossed folds closes the top from above.
  turn(.896,.206,.21,-.014,.001,.231,.239);
  turn(.912,.351,.398,.024,-.03,.181,.168);
  turn(.781,.465,.535,-.052,.006,.179,.182);
  turn(.649,.526,.601,.115,.013,.151,.193);
  turn(.534,.544,.627,-.118,.063,.15,.155);
  turn(.429,.503,.593,.041,.091,.139,.122,true);
  const wrap=new T.BufferGeometry();
  wrap.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  wrap.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  wrap.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  wrap.setIndex(indices);
  wrap.computeVertexNormals();
  const parts=[],gold=0xf9c066;
  function stone(g,color){
    const p=g.attributes.position,colors=[],tint=new T.Color(color);
    for(let i=0;i<p.count;i++){
      const value=.87+.35*sin(17*p.getX(i)+14*p.getY(i));
      colors.push(tint.r*value,tint.g*value,tint.b*value);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    parts.push(g);
  }
  const oval=(x,y,z,w,h,d,color,n=12)=>stone(
    new T.SphereGeometry(1,n,8).scale(w,h,d).translate(x,y,z),color);
  oval(0,.657,.698,.151,.191,.05,0x8a4722,20);
  for(const r of [.109,.143]){
    stone(new T.TorusGeometry(r,.012,6,32).scale(1,1.31,1).translate(0,.657,.741),gold);
  }
  for(let i=0;i<16;i++){
    const a=2*PI*i/16;
    oval(.127*sin(a),.657+.166*cos(a),.742,.013,.013,.013,gold,6);
  }
  oval(0,.657,.746,.104,.14,.061,0x5f1965);
  oval(0,.657,.774,.085,.111,.046,0x9331a1);
  oval(-.029,.703,.81,.019,.025,.011,0xf6bfea,8);
  const add=(name,geometry,material)=>{
    const m=new T.Mesh(geometry,material);
    m.name=name;
    m.castShadow=m.receiveShadow=true;
    portrait.add(m);
    return m;
  };
  return [add('Saffron turban',wrap,fabric(true)),add('Amethyst setting',mergeGeometries(parts),hardware)];
}

function fasten(style,{rich,court,tie,wrap,point}){
  const parts=[];
  const gold=rich?0xe1b267:0xb7804a,bronze=0x754324;
  function add(g,color){
    const c=new T.Color(color),rgb=new Float32Array(3*g.attributes.position.count);
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    parts.push(g);
  }
  function ball(p,r,color,d=1){
    const globe=r>.01?new T.SphereGeometry(1,16,9):new T.SphereGeometry(1,7,4);
    add(globe.scale(r,r,r*d).translate(p.x,p.y,p.z),color);
  }
  function ring(p,r,gauge,color){
    add(new T.TorusGeometry(r,gauge,5,20).translate(p.x,p.y,p.z),color);
  }
  function lace(points,r,color){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,r,5),color);
  }
  const at=(a,t,offset=.006)=>{
    if(style.collar)offset*=.54;
    const p=point(a,t);p.z+=offset;p.y+=offset*.58;return p;
  };
  if(style.sash&&style.collar!=='bow'){
    const p=new T.Vector3(0,.065,.181);
    if(style.collar==='wrap'||style.collar==='petal'){
      const rim=rich?gold:0xc6ccd7;
      ring(p,.037,.005,rim);
      ball(p,.032,bronze,.31);
      p.z+=.008;
      ring(p,.022,.003,rim);
      ball(p,.019,style.dye,.54);
    }else{
      const buckle=[[-.046,0],[-.043,.031],[0,.032],[.043,.031],[.046,0],
        [.043,-.031],[0,-.032],[-.043,-.031],[-.046,0]];
      lace(buckle.map(([x,y])=>new T.Vector3(x,p.y+y,p.z)),.005,gold);
      lace([p,new T.Vector3(.027,.065,.188),new T.Vector3(.055,.065,.185)],.004,gold);
    }
  }
  if(style.collar==='toggle'){
    for(const t of [.47,.756]){
      lace([at(-.24,t),at(0,t,.012),at(.24,t)],.0043,bronze);
      lace([at(-.11,t,.014),at(0,t,.016),at(.11,t,.014)],.0075,0xd1ae78);
    }
  }else if(style.collar==='buttons'||style.collar==='point'||style.collar==='bib'){
    const buttons=style.collar==='buttons',pointed=style.collar==='point';
    for(const t of buttons?[.45,.62,.79]:pointed?[.57]:[.43,.61]){
      const p=at(buttons?.14:0,t,.01);
      const r=pointed?.019:.0105;
      ball(p,r,pointed?gold:bronze,.52);
      p.z+=r*.46;
      ball(p,r*.52,pointed?style.dye:0xd5ae73,.36);
    }
  }else if(style.collar==='petal'){
    const p=at(0,.576,.009);
    for(let i=0;i<6;i++){
      const angle=i*PI/3;
      ball(p.clone().add(new T.Vector3(.017*sin(angle),.017*cos(angle),0)),.0096,0xf5e3bd,.5);
    }
    ball(p,.012,gold,.85);
  }else if(style.collar==='bow'){
    for(const k of [-1,1]){
      lace([at(0,.48,.023),at(k*.21,.38,.02),at(k*.29,.45,.019),
        at(k*.23,.56,.023),at(0,.48,.023)],.008,style.dye);
      lace([at(0,.48,.023),at(k*.095,.648,.021),at(k*.172,.826,.016)],.008,style.dye);
    }
    ball(at(0,.48,.027),.014,style.dye);
  }else if(tie){
    for(const side of [-1,1]){
      const path=[];
      for(let j=0;j<4;j++){
        const a=side*.143*(j%2?1:-1),t=.39+j*.138;
        const p=at(a,t,.007);
        ring(p,.0061,.0019,gold);
        path.push(p);
        if(j<3)path.push(at(0,t+.069,.012+(side>0?.003:0)));
      }
      lace(path,.0029,0x7c4829);
    }
  }else{
    const x=wrap?-.46:0,t=style.sultan?.486:court?.64:style.type==='sage'?.43:.696;
    const p=at(x,t,style.type==='ranger'?.005:.012),radius=court?.029:.022;
    if(court||style.type==='lady'){
      for(const side of [-1,1]){
        const points=[];
        for(let i=0;i<=16;i++){
          const u=i/16,pos=point(side*1.15*u,t-u*u*.2,style.sultan?1:0);
          // Lay the last two links directly against the Sultan's higher collar.
          const clearance=style.sultan?1-.9*smooth(.77,1,u):1;
          pos.z+=.015*clearance;
          pos.y+=.009*clearance;
          points.push(pos);
          if(i%2===0)ball(pos,i===16?.009:.0043,gold);
        }
        lace(points,.0021,gold);
      }
    }
    if(style.type==='sage'){
      for(const v of [.58,.69,.79]){
        const button=at(0,v,.009);
        ball(button,.009,bronze,.56);
        ring(button,.006,.002,gold);
      }
    }
    // The concave back of a brooch needs a pin through the folds.
    // A forward offset alone leaves the disk floating in profile.
    const anchor=point(x,t);
    ball(anchor.lerp(p,.42),radius*.51,bronze,1.25);
    ball(p,radius,bronze,.37);
    ring(p,radius*.9,.0037,gold);
    p.z+=.01;
    ring(p,radius*.55,.0025,gold);
    ball(p,radius*.49,style.sultan?0x8c3597:rich?0x256983:0x673823,.62);
    for(let i=0;i<(rich?8:4);i++){
      const a=i*PI/(rich?4:2);
      const q=p.clone();q.x+=radius*.75*sin(a);q.y+=radius*.75*cos(a);q.z-=.003;
      ball(q,.0036,gold);
    }
  }
  return mergeGeometries(parts);
}

// Small details on the existing textured outfits stay in bind coordinates,
// so the stitches move with each garment's skinning and seated morph.
// Only shade the front panel below the neck, clear of faces and sleeves.
export function panelDetail(type){
  if(type==='avatar')return `
    // The padded sleeves and warm surcoat belong to the base outfit.
    // Leave the belt, gloves and hand-painted leather below the cuff.
    vec2 pos=vec2(abs(tailorPos.x),tailorPos.y);
    float tunic=smoothstep(-.386,-.348,pos.y)*(1.-smoothstep(.53,.58,pos.y));
    float sleeve=smoothstep(.222,.272,pos.x+.14*pos.y)*smoothstep(.09,.15,pos.y);
    float edging=1.-smoothstep(.003,.009,abs(pos.y+.324));
    vec3 umber=vec3(2.58,1.16,.398)*lum;
    vec3 linen=vec3(1.78,1.84,1.76)*lum;
    vec3 outer=mix(umber,linen,sleeve);
    outer=mix(outer,vec3(.35,.197,.061),.74*edging);
    base=mix(base,outer,tunic*(1.-hands)*(1.-smoothstep(.0,.027,.052-abs(pos.y-.008))));
  `;
  if(type==='martingo')return `
    // Keep the merchant's belt, scroll, pouch, boots and fur's original
    // modelling. Dye only the blue coat, patterned inset and sleeve braid.
    vec3 src=texture2D(map,vMapUv).rgb;
    vec2 p=vec2(abs(tailorPos.x),tailorPos.y);
    float silk=smoothstep(.001,.008,src.b-src.g)*(1.-smoothstep(.18,.28,src.r));
    float braid=smoothstep(.179,.235,src.r)*smoothstep(.004,.012,src.g-src.b)
      *(1.-smoothstep(.081,.12,src.g));
    float coat=smoothstep(-.644,-.61,p.y)*(1.-smoothstep(.064,.077,p.y))
      +smoothstep(.164,.176,p.y);
    float scroll=smoothstep(.245,.3,-tailorPos.x)*smoothstep(.215,.28,tailorPos.z);
    float pouch=smoothstep(.151,.201,-tailorPos.x)*smoothstep(-.157,-.1,p.y)
      *(1.-smoothstep(.076,.108,p.y))*smoothstep(.189,.217,tailorPos.z);
    float access=max(pouch,scroll);
    float tunic=smoothstep(.18,.21,tailorPos.z)*(1.-smoothstep(.086,.114,p.x))
      *smoothstep(-.3,-.276,p.y)*(1.-smoothstep(.286,.329,p.y));
    float pattern=sin(93.*p.x+11.*p.y)*sin(104.*p.y-7.*p.x);
    float blur=clamp(fwidth(p.y),.0009,.01);
    float seam=abs(p.x-(.093-.04*p.y));
    float thread=1.-smoothstep(.001,.001+blur,min(seam,abs(seam-.01)));
    vec3 brass=vec3(.73,.416,.12)*(.41+1.47*lum);
    vec3 satin=dye*(.102+2.2*lum)*(1.+.13*pattern);
    vec3 lapel=trim*(.26+.45*lum);
    vec3 panel=dye*(.26+.48*lum)*(1.+.11*pattern);
    panel=mix(panel,brass,.29*smoothstep(.81,.94,abs(pattern))+thread);
    vec3 fabricColor=mix(satin,lapel,smoothstep(.25,.43,src.g));
    fabricColor=mix(fabricColor,panel,tunic);
    fabricColor=mix(fabricColor,brass,braid);
    float front=max(tunic,smoothstep(.267,.34,p.y)*smoothstep(.37,.48,src.g));
    float clothMask=max(silk,max(front,braid));
    float hand=smoothstep(.249,.29,p.x)*smoothstep(.32,.48,src.r)
      *(1.-smoothstep(.406,.47,src.g))*smoothstep(.16,.216,src.g);
    base=mix(base,src,access);
    base=mix(base,src,smoothstep(.235,.269,tailorPos.z)*(1.-smoothstep(.071,.095,p.x)));
    base=mix(base,fabricColor,coat*clothMask*(1.-access));
    base=mix(base,src*skinTone,hand);
  `;
  if(type==='penumbra')return `
    // Reuse the dress's folds and turn the light front panel into
    // brocade. The two narrow braid borders follow the flared skirt.
    vec2 p=vec2(abs(tailorPos.x),tailorPos.y);
    float gown=(1.-smoothstep(.55,.59,p.y))*smoothstep(-.889,-.856,p.y);
    gown*=1.-smoothstep(.304,.343,p.x)*(1.-smoothstep(.055,.081,p.y))*smoothstep(-.166,-.118,p.y);
    float border=.172-.097*p.y-p.x;
    float inset=smoothstep(.09,.14,tailorPos.z)*smoothstep(-.621,-.603,p.y)*(1.-smoothstep(.231,.24,p.y));
    float panel=smoothstep(.0,.012,border)*inset;
    float width=clamp(fwidth(p.y),.001,.008);
    float seam=min(abs(p.y+.807),abs(p.y-.235));
    seam=mix(seam,min(seam,abs(min(border-.012,p.y+.589))),inset);
    float thread=1.-smoothstep(.0015,.0015+width,min(seam,abs(seam-.009)));
    float diamond=sin(61.*p.x)*sin(57.*p.y);
    float damask=smoothstep(.68,.95,abs(diamond))*(1.-smoothstep(.005,.017,width));
    vec3 silk=dye*(.178+.42*lum/(lum+.137))*(1.+panel*(.21+.19*damask));
    vec3 braid=vec3(.72,.381,.101)*(.62+.37*lum+.13*sin(474.*(p.x+p.y)));
    base=mix(base,mix(silk,braid,thread),gown);
  `;
  const apron=type==='smith'||type==='trade'||type==='publican';
  const linen=type==='town'||type==='farmer'||type==='sailor';
  if(!apron&&!linen&&type!=='guard')return '';
  const top=type==='smith'?.282:apron?.414:type==='guard'?.383:.39;
  const width=type==='smith'?.114:apron?.15:type==='guard'?.137:.113;
  return `
    vec2 clothUV=vec2(abs(tailorPos.x),${top}-tailorPos.y);
    float margin=${width}+.015*clothUV.y-clothUV.x;
    float panel=smoothstep(.02,.063,tailorPos.z)*smoothstep(0.,.02,margin)
      *smoothstep(0.,.016,clothUV.y)*smoothstep(${type==='guard'?'.172,.19':'.058,.096'},tailorPos.y);
    float blur=clamp(fwidth(clothUV.y),.0008,.01);
    float seam=abs(${linen?'clothUV.x-.012':apron?'min(margin-.026,clothUV.y-.034)':'margin-.023'});
    float line=1.-smoothstep(.004,.004+blur,seam);
    float stitches=1.-smoothstep(.001,.001+blur,seam);
    float dash=smoothstep(-.2,.3,sin((clothUV.x+clothUV.y)*545.));
    vec3 thread=base*(1.-line*.58)+stitches*dash*vec3(.34,.21,.11);
    ${type==='guard'?`
      vec2 diamonds=abs(fract(vec2(clothUV.x+clothUV.y,clothUV.x-clothUV.y)*15.)-.5);
      float welt=min(diamonds.x,diamonds.y);
      thread*=.49+.55*smoothstep(.0,.108,welt);
      thread+=vec3(.43,.23,.085)*(1.-smoothstep(.04,.092,length(diamonds)));
    `:apron?`
      float stud=length(vec2(margin-.039,clothUV.y-.05));
      thread=mix(thread,vec3(.39,.205,.083)*(.28+.72*smoothstep(.041,.059,clothUV.y)),
        1.-smoothstep(.007,.009+blur,stud));
    `:''}
    base=mix(base,thread,panel*(1.-smoothstep(.0015,.0065,blur)));
  `;
}

export function fittedMantle(style,body,trunk,geometry,neckZ){
  const cut=pattern(style,body,neckZ);
  fitUnderlay(body,geometry,cut);
  function piece(name,geometry,material){
    const item=new T.Mesh(geometry,material);
    item.name=name;
    item.position.copy(trunk.pivot).negate();
    item.castShadow=item.receiveShadow=true;
    trunk.add(item);
    return item;
  }
  const cloth=piece('Shoulder cloth',cut.g,fabric(cut.rich));
  if(style.plain)return [cloth];
  return [cloth,piece('Fastening',fasten(style,cut),hardware)];
}
