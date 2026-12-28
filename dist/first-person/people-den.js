import * as T from 'three';
import {cloth} from './people-cloth.js';
import {batchGeometry,construction} from './arch-geometry.js';

const {abs,sin,cos,exp,max}=Math;
const smooth=T.MathUtils.smoothstep;

// The two portraits use different meshes. Work on each actor's copy
// before computing the five expressions and cutting the lip seam.
export function denFace({danag},geometry,material){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=abs(x);
    const lobe=(u,v,w,h)=>exp(-(((a-u)/w)**2+((y-v)/h)**2));
    const front=smooth(z,.13,.4);
    const cheek=lobe(.265,-.029,.145,.156)*front;
    const nose=lobe(.01,-.032,.124,.145)*front;
    const throat=smooth(-y,.45,.79);
    const brow=lobe(.154,danag?.296:.248,.184,.088)*front;
    const jaw=lobe(.257,-.318,.186,.172)*front;
    if(danag){
      // Broad cheekbones and a rounded, clipped beard. The skin
      // under the circlet keeps its original forehead profile.
      const crown=smooth(y,.56,.9);
      const beard=smooth(-y,.307,.57)*front;
      p.setXYZ(i,x*(1.016+.071*cheek+.27*nose+.069*jaw+.123*crown-.49*throat),
        y+.011*cheek+.036*beard+.019*brow-.038*crown,
        z*(1-.42*throat)+.051*cheek-.039*nose+.02*brow-.05*crown);
    }else{
      // The guard has a heavy square jaw, a low brow and a brush cut.
      const crown=smooth(y,.5,.84),chin=lobe(.046,-.424,.189,.11)*front;
      const top=.738-.045*a+.029*z;
      p.setXYZ(i,x*(1.014+.035*cheek+.173*nose+.062*jaw+.03*crown-.19*throat),
        y-.039*brow-.073*chin-.031*jaw-max(0,y-top)*.83,
        z*(1-.21*throat)+.033*cheek+.049*brow+.048*chin-.056*crown);
    }
  }
  material.customProgramCacheKey=()=>danag?'den-branch-leader':'den-guard';
  material.onBeforeCompile=shader=>{
    // Use bind-space coordinates for the pores and individual hairs.
    // Morphing the jaw or turning to look cannot move the pigment.
    const attr='varying vec3 denPoint;\n';
    shader.vertexShader=attr+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndenPoint=position;');
    shader.fragmentShader=attr+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=denPoint;
      float x=abs(p.x),y=p.y,z=p.z;
      float front=smoothstep(.12,.35,z);
      vec3 base=diffuseColor.rgb;
      float warm=smoothstep(.005,.045,base.r-base.g);
      float cheek=1.-smoothstep(.032,.199,length(vec2(x-.281,y+.048)));
      float detail=1.-smoothstep(.55,1.77,205.*length(fwidth(p)));
      vec3 hash=fract(floor((p.xy+.47*p.z)*205.).xyx*vec3(.1031,.103,.0973));
      hash+=dot(hash,hash.yzx+33.33);
      float pore=detail*(fract((hash.x+hash.y)*hash.z)-.5);
      float phase=atan(p.x,z+.04);
      float strand=phase+.031*sin(11.*y+7.*phase)+.013*sin(28.*y-14.*phase);
      strand+=.0026*sin(49.*y+75.*phase);
      float hair=.21*sin(209.*strand)+.2*cos(399.*strand+13.*y)+.19*sin(13.*strand-7.*y)+.57*pore;
      float wrinkles=sin(118.*y+.62*sin(p.x*14.)+.58*sin(y*32.+p.x*5.));
      float forehead=smoothstep(.29,.352,y)*(1.-smoothstep(.414,.51,y))*(1.-smoothstep(.21,.34,x));
      float brow=1.-smoothstep(.008,.036,abs(y-${danag?'.311':'.197'}-.048*sin(x*10.1-1.)-.008*hair));
      brow*=front*smoothstep(.023,.093,x)*(1.-smoothstep(.262,.358,x));
      float eye=length(vec2(x-${danag?'.191':'.199'},(y-${danag?'.218':'.139'})*1.35));
      float cheekFold=x-.153+.44*(y+.075)+.49*(y+.068)*(y+.068)+.005*pore;
      float line=(1.-smoothstep(.001,.016,abs(cheekFold)))*smoothstep(-.337,-.219,y)*(1.-smoothstep(-.094,-.04,y));
      float shadow=1.-.164*forehead*pow(max(wrinkles,0.),7.)-.21*line-.248*(1.-smoothstep(.071,.17,eye));
      vec3 complexion=base*${danag?'vec3(1.026,1.193,1.166)':'vec3(.805,.782,.827)'};
      complexion*=vec3(1.)+vec3(.074,-.132,-.098)*cheek*front;
      complexion*=1.+.175*pore+.031*sin(28.*p.x+7.*y)*cos(32.*y);
      base=mix(base,complexion*mix(1.,shadow,front),warm);
      base*=1.-brow*${danag?'.6':'.855'};
      float glint=length(vec2(p.x-sign(p.x)*${danag?'.191':'.199'}-.011,y-${danag?'.227':'.151'}));
      base+=front*vec3(.54,.392,.274)*(1.-smoothstep(.001,.008,glint));
      ${danag?beard:guard}
      diffuseColor.rgb=base;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.56+.051*pore-.125*cheek,warm*front);
    `);
  };
}

const beard=`
  float atJaw=smoothstep(-.019,.15,z)*(1.-smoothstep(-.273,-.094,y));
  float bristles=(1.-warm)*smoothstep(.032,.17,z);
  float salt=pow(max(0.,.58+.52*hair+.29*pore),6.);
  vec3 strandColor=base*.72+vec3(.021,.016,.013)*(.82+.54*hair+.61*pore);
  strandColor+=vec3(.078,.071,.059)*salt*smoothstep(.12,.41,x);
  base=mix(base,strandColor,bristles*atJaw);
  float crown=smoothstep(.478,.63,y);
  base=mix(base,base*vec3(.72,.65,.56)+vec3(.014,.011,.009)*(.46+hair+pore),crown);
`;

const guard=`
  float temple=1.-smoothstep(.073,.427,z);
  float edge=.549+.037*cos(12.*p.x)-.265*temple+.016*pore;
  float crown=smoothstep(edge-.069,edge+.019,y);
  float comb=sin(58.*p.x+.44*cos(13.*z)+1.3*sin(y*5.+3.*p.x));
  vec3 hairColor=vec3(.019,.015,.014)*(.96+hair*.76+.43*comb+.48*pore);
  hairColor+=vec3(.012,.011,.01)*smoothstep(.43,.61,y)*pow(max(0.,comb),4.);
  base=mix(base,hairColor,crown);
  float beardLine=-.298+.19*smoothstep(.133,.39,x)+.15*(1.-smoothstep(.05,.363,z));
  float jaw=smoothstep(-.194,.29,z)*(1.-smoothstep(.536,.739,-y));
  float stubble=1.-smoothstep(beardLine-.096,beardLine+.029,y+.019*hair+.018*pore);
  float upper=(1.-smoothstep(.009,.044,abs(y+.171+.25*x)))*(1.-smoothstep(.104,.23,x));
  base*=1.-jaw*max(stubble,upper)*(.43+.18*hair+.42*pore);
`;
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.51,side:T.DoubleSide});
const gold=0xc79657,bronze=0x91613b,steel=0x8c989f,pale=0xdbe1f1;
function wear(parent,name,geometry,material){
  const piece=new T.Mesh(geometry,material);
  piece.castShadow=piece.receiveShadow=true;
  if(parent.pivot)piece.position.copy(parent.pivot).negate();
  piece.name=name;
  parent.add(piece);
  return piece;
}

// Face 251 has a silver band sitting well below the hairline. Shape
// the front around the brow, with a broad taper into the temples.
export function danagBand(portrait){
  const band=cloth([
    [.462,.464,.608,.59,0,steel],[.455,.484,.621,1.16,0,pale],
    [.464,.485,.624,1,0,pale],[.471,.483,.623,.54,0,steel],
    [.478,.484,.624,.73,0,steel],[.505,.484,.618,1.22,0,steel],
    [.512,.483,.615,.66,0,steel],[.516,.484,.616,1,0,pale],
    [.524,.481,.613,1.2,0,pale],[.517,.448,.563,.7,0,steel]
  ],(a,[y,w,d,l])=>{
    const u=sin(a),v=cos(a);
    const drop=.076*max(0,v)**13;
    return [u*w*(1+.054*v*v),y-drop-.04*max(0,-v),-.047+v*(d+.006*v*v-.119*max(0,-v)),l];
  });
  const b=construction();
  b.block('forged',0x515970,0,.412,.579,.09,.09,.019,Math.PI/4);
  b.block('forged',pale,0,.412,.591,.079,.079,.008,Math.PI/4);
  b.block('forged',0x363554,0,.412,.598,.059,.059,.013,Math.PI/4);
  b.rock('forged',0x738fd9,0,.412,.605,.065,.068,.035,Math.PI/4);
  for(const s of [-1,1])for(const [u,y,z] of [[.083,.433,.574],[.149,.457,.55],[.216,.478,.519]]){
    b.ball('forged',pale,u*s,y,z,.019,.019,.019);
  }
  return [wear(portrait,'Danag · silver circlet',band,metal),
    wear(portrait,'Danag · bezel',batchGeometry(b.finish()[0]),metal)];
}

function mantle(rows,offset,amount){
  return cloth(rows,(a,[y,w,d,light,drop])=>{
    const u=sin(a),v=cos(a);
    const fold=amount*(.57*sin(13*a+7*y)+.25*sin(19*a-9*y)+.18*cos(6*a+.35));
    const arch=max(v,0)**3;
    return [u*(w+fold),y-drop*arch+fold*.42,(d+fold)*v+offset,light*(1+fold*22)];
  });
}

// The hem and cord patterns are projected on the undistorted costume
// so the cording bends with the shoulders when the branch leader bows.
export const danagDye=`
  float x=abs(tailorPos.x),y=tailorPos.y,z=tailorPos.z;
  float hem=y-.28*(x-.18)*(x-.18);
  float cap=smoothstep(.288,.342,y);
  float selvedge=1.-smoothstep(.002,.0038,abs(abs(hem-.344)-.009));
  float pattern=1.-smoothstep(.001,.0026,abs(hem-.344-.006*sin(206.*tailorPos.x+36.*z)));
  float cord=(1.-smoothstep(.002,.0047,abs(x-.57*(y-.458))))*smoothstep(.124,.179,z)*smoothstep(.439,.476,y);
  vec3 wool=lum*mix(vec3(.33,.21,.154),vec3(.106,.084,.107),cap);
  wool=mix(wool,lum*vec3(1.84,.96,.345),.74*selvedge+.53*pattern);
  wool=mix(wool,lum*vec3(1.18,.73,.345),cord);
  base=mix(wool,base,max(hands,1.-smoothstep(-.867,-.812,y)));
`;

// Fit the collar fronts to the actual neck and breast measurements of
// the two outfits. Both sit on the chest so a glance leaves them still.
export function denOutfit({danag},trunk,fabric,geometry){
  const result=[];
  const layer=(name,rows,offset,fold,material=fabric)=>
    result.push(wear(trunk,name,mantle(rows,offset,fold),material));
  if(danag){
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const fold=smooth(y,.477,.617);
      p.setXYZ(i,x*(1-.375*fold),y-.055*fold,z*(1-.387*fold));
    }
    const linen=0xf3e5cd;
    layer('Danag · turned linen',[
      [.502,.096,.117,.5,.049,linen],[.531,.156,.182,.61,.05,linen],
      [.544,.183,.201,.71,.058,linen],[.551,.186,.202,1.25,.058,linen],
      [.564,.189,.202,1.12,.058,linen],[.58,.175,.186,.89,.059,linen],
      [.611,.161,.176,.98,.065,linen],
      [.643,.149,.152,.77,.067,linen],[.664,.142,.143,.98,.068,linen],
      [.688,.145,.148,1.12,.074,linen],[.692,.141,.146,1.24,.074,linen],
      [.692,.135,.139,.83,.074,linen],[.687,.122,.122,.64,.072,linen],
      [.679,.103,.114,.52,.053,linen],[.678,.051,.052,.32,.043,linen]
    ],.006,.0045);
  }else{
    const green=0x354331,dark=0x171e1b,iron=0x48515b;
    layer('Sintag · mantle',[
      [.44,.151,.154,.61,.064,dark],[.455,.235,.18,.69,.091,dark],
      [.459,.242,.184,.94,.093,green],[.47,.243,.184,1.13,.093,green],
      [.475,.239,.179,.91,.092,dark],[.486,.226,.177,.99,.094,green],
      [.497,.199,.16,1.17,.095,green],[.516,.182,.153,.92,.083,green],
      [.539,.157,.144,.69,.072,green],[.565,.138,.137,.91,.079,green],
      [.575,.134,.138,1.28,.077,green],[.577,.133,.138,.96,.073,dark],
      [.58,.125,.127,.62,.073,dark],[.58,.086,.104,.64,.049,dark],
      [.563,.036,.055,.45,.025,dark]
    ],-.027,.004);
    layer('Sintag · riveted gorget',[
      [.488,.218,.178,.65,.094,iron],[.49,.227,.186,.85,.094,iron],
      [.496,.226,.187,1.08,.094,steel],[.502,.224,.186,.69,.094,iron],
      [.508,.219,.185,.77,.094,iron],[.528,.181,.173,.98,.082,iron],
      [.543,.168,.16,1.08,.071,iron],[.547,.166,.159,.68,.068,iron],
      [.549,.164,.159,1,.068,bronze],[.553,.16,.157,1.14,.065,gold],
      [.549,.145,.148,.62,.066,iron]
    ],-.027,.0007,metal);
    const b=construction();
    for(const s of [-1,1]){
      for(let j=0;j<6;j++){
        const a=.209+j*.244,c=cos(a);
        b.ball('forged',gold,s*.198*sin(a),.518-.088*c**3,.181*c-.027,.009,.009,.009);
      }
    }
    b.block('forged',bronze,0,.431,.155,.048,.048,.009,Math.PI/4,-.34);
    b.block('forged',gold,0,.431,.16,.041,.041,.006,Math.PI/4,-.34);
    b.block('forged',dark,0,.431,.165,.034,.034,.006,Math.PI/4,-.34);
    for(const n of [-1,0,1])b.ball('forged',gold,.008*n,.431+.008*n,.168-.0027*n,.007,.007,.005);
    result.push(wear(trunk,'Sintag · gaming badge',batchGeometry(b.finish()[0]),metal));
  }
  return result;
}
export function denGesture({danag},face,trunk,head,sides){
  let last,bow=0;
  return (time,speaking,m,framed,context)=>{
    const dt=last==null?0:Math.min(.15,Math.max(0,time-last));
    last=time;
    const awake=(1-m.sleep)*(1-m.crouch);
    const pose=face.morphTargetInfluences;
    if(danag){
      const smile=awake*(framed?.91:.34)*(1+Math.min(0,m.smile));
      pose[3]=smile+(m.smile<0?1:.58)*m.smile;
      pose[2]+=.12*smile*(1-pose[2]);
      // 04fb calls for a single exaggerated bow when giving his name.
      // Let an interrupted gesture settle even if the page is skipped.
      const target=framed&&!context?.battle?context?.delivery?.bow||0:0;
      bow+=(target-bow)*(1-exp(-dt*18));
      const nod=bow*awake*(1-m.seated);
      trunk.rotation.x+=.337*nod;
      trunk.rotation.y+=.134*nod;
      head.rotation.x+=.24*nod-.019*speaking;
      head.rotation.z+=.041*smile+.06*nod;
      const {upper,fore}=sides[1];
      upper.rotation.x-=.35*nod;
      fore.rotation.x-=.855*nod;
      fore.rotation.z-=.79*nod;
      sides[0].upper.rotation.z-=.383*nod;
    }else{
      // Let the guard's usual scowl give way to his enigmatic smile.
      pose[3]=m.smile-.47*awake*(1-abs(m.smile));
      pose[1]*=.37+.63*abs(m.brow);
      head.rotation.x+=.042*awake;
      head.rotation.y+=.032*speaking*sin(2.7*time);
      head.rotation.z-=.036*speaking;
    }
  };
}
