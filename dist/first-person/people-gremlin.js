// 513, the tiny green thieves in Despise. The bright white tip swings
// from one side to the other in the installed run and attack frames.
import * as T from 'three'
import {fitCrest} from './people-crest.js'
import {legSolver,stepFoot} from './people-stance.js'

const {sin,cos,PI,max,abs}=Math
const {damp,lerp,clamp}=T.MathUtils
const sides=[-1,1]
const skin=0x628c32,dark=0x314322,light=0x87af48,moss=0x405d2a,shade=0x1f341b
const ear=0x916345,cap=0x3f7224,hem=0x769e36,flax=0xd8cdb0
const nail=0xc4b37a,tooth=0xdfc690,socket=0x240d0c,lip=0x495822
const oak=0x5e3622,buckle=0xbe8944

function material(signal){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.7})
  m.onBeforeCompile=s=>{
    s.uniforms.expression=signal
    const varying='varying vec3 spot;\n'
    s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nspot=position;')
    s.fragmentShader=varying+`
      uniform vec3 expression;
      float grain(vec3 p){
        p=fract(p*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=spot;
      float ruby=step(.38,vColor.r)*step(vColor.g,.009);
      float green=step(vColor.r,vColor.g);
      float yarn=smoothstep(.794,.816,p.y)*green;
      float mottling=sin(p.y*87.+2.*sin(p.x*113.))*cos(p.x*91.+2.*cos(p.z*71.));
      float pores=grain(floor(spot*382.))-.5;
      float visible=1.-smoothstep(.003,.015,length(fwidth(p)));
      float weave=sin(p.y*838.+9.*sin(p.x*41.))*cos((p.x-p.z)*736.);
      float skin=green*(1.-yarn);
      float freckle=sin(211.*p.z+3.*cos(84.*p.x))+cos(184.*p.x+sin(74.*p.y))+cos(138.*p.y);
      float spots=smoothstep(1.86,2.56,freckle);
      diffuseColor.rgb*=1.+(.21*mottling-.42*spots)*skin+(.36*pores+.26*weave*yarn)*visible;
      if(ruby>.5){
        float x=abs(p.x)-.069;
        float y=p.y-.719-.29*x;
        float open=1.-smoothstep(.013*expression.x,.022*expression.x+.0001,abs(y));
        float iris=1.-smoothstep(.006,.018,length(vec2(x,y)));
        float pupil=smoothstep(.002,.006+fwidth(x),abs(x));
        float glint=1.-smoothstep(.001,.004,length(vec2(x-.008,y-.006)));
        diffuseColor.rgb=mix(vec3(.061,.093,.012),vec3(.031,.001,.001),open);
        totalEmissiveRadiance+=(vec3(.91,.018,.008)*iris*pupil*(.68+expression.y)+glint)*open;
      }
      totalEmissiveRadiance+=vec3(.095,.023,.011)*expression.z;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.74-.15*skin+.08*pores,.22,ruby);
    `)
  }
  return m
}

function jerkin(r,hips){
  r.bind(hips)
  r.profile(moss,[[276,99,78,-59],[341,134,114,-61],[393,117,98,-53],
    [435,118,91,-39],[519,164,108,-16],[573,138,88,4],[599,61,51,14]],16,.017)
  r.path(dark,[[0,454,-33,88],[0,551,-18,96],[0,602,74,71],[0,659,126,74]],12)
  // Overlapping skirt tabs and narrow plaited belt.
  for(let i=0;i<12;i++){
    const a=2*PI*i/12,x=sin(a),z=cos(a)
    r.path(i%2?dark:moss,[[x*113,389,z*92-52,36],[x*134,339,z*109-56,41],
      [x*157,295+14*sin(3*i),z*134-49,28],[x*159,277+19*cos(4*i),z*135-44,4]],7,.52)
  }
  r.profile(oak,[[368,136,125,-54],[376,145,127,-54],
    [411,136,113,-46],[418,126,111,-46]],18)
  for(const y of [372,406]){
    const seam=[]
    for(let i=0;i<=18;i++){
      const a=2*PI*i/18
      seam.push([141*sin(a),y+6*sin(a),125*cos(a)-51,4])
    }
    r.path(ear,seam,6)
  }
  r.path(buckle,[[-24,395,82,5],[-24,414,82,5],[23,412,82,5],
    [23,373,81,5],[-24,373,81,5],[-24,395,82,5]],7)
  r.path(buckle,[[-22,393,82,4],[5,392,86,4]],7)
  r.path(oak,[[123,569,33,17],[41,512,93,19],[-47,455,68,18],[-131,401,7,16]],8,.56)
  r.oval(oak,-131,354,17,44,61,52,10)
  r.oval(ear,-142,379,28,42,25,49,10)
  r.oval(buckle,-167,366,54,7,9,7,7)
  for(const s of sides){
    r.path(moss,[[s*32,565,53,26],[s*103,592,9,47],[s*152,553,-8,71],
      [s*173,512,4,72]],12)
    r.path(hem,[[s*35,532,85,7],[s*109,567,52,13],[s*162,554,57,14],
      [s*197,508,37,8]],9)
  }
}

function skull(r,hips){
  const head=r.bone(hips,0,602,94)
  const regions=[],start=r.count
  r.profile(skin,[[573,52,62,173],[609,106,94,152],[661,135,112,146],
    [727,136,124,125],[778,148,137,113],[832,132,113,104],[864,72,64,96]],20)
  r.oval(socket,0,616,227,91,38,43,14)
  r.path(lip,[[-98,626,210,12],[-68,635,248,17],[-21,638,269,13],
    [29,637,272,14],[74,632,241,17],[99,623,207,11]],12)
  // Hooked nose with two short alar folds.
  r.path(light,[[0,789,211,21],[0,748,235,24],[0,706,266,26],
    [0,681,299,32],[0,651,308,21],[0,639,297,5]],12)
  regions.push([start,r.count])
  const ears=[]
  for(const s of sides){
    r.bind(head)
    const cheek=r.count
    r.oval(skin,s*29,670,277,25,20,19)
    r.oval(shade,s*26,667,290,11,6,6,8)
    r.oval(dark,s*70,719,222,55,43,34,14)
    r.oval(socket,s*71,721,242,44,29,24,14)
    r.oval(0xed0505,s*68,719,254,34,23,21,16)
    r.path(light,[[s*11,723,259,9],[s*48,746,253,16],[s*96,767,232,25],
      [s*129,777,193,11]],11)
    r.path(moss,[[s*31,705,263,5],[s*67,692,257,8],
      [s*107,711,230,13],[s*131,742,185,8]],10)
    r.path(light,[[s*38,681,233,8],[s*91,680,228,25],[s*122,697,195,23],
      [s*119,710,168,11]],10)
    r.path(dark,[[s*47,673,264,4],[s*84,659,251,6],[s*102,639,224,4]],8)
    r.path(skin,[[s*44,669,268,5],[s*78,649,254,10],[s*94,619,237,4]],8)
    r.path(ear,[[s*11,692,292,3],[s*15,717,281,5],[s*24,738,250,2]],7)
    for(let i=0;i<3;i++){
      const x=13+21*i,y=633-i*3,z=275-5*i*i
      r.path(tooth,[[s*x,y,z,9,.61],[s*(x+2),y-17,z+1,7],
        [s*(x+3),y-(i===2?39:29),z-4,1]],8)
    }
    regions.push([cheek,r.count])
    // The ear bowl tapers behind the cheek. Its flexible rim flicks
    // independently of the cap and jaw as a target approaches.
    const pinna=r.bone(head,s*121,715,116)
    ears.push({pinna,s})
    r.path(skin,[[s*105,692,123,41],[s*155,711,114,69],[s*197,741,79,54],
      [s*238,779,42,31],[s*277,822,13,2]],12,.49)
    r.path(ear,[[s*131,690,149,19],[s*154,714,146,42],[s*192,749,103,32],
      [s*241,790,48,4]],12,.42)
    r.path(light,[[s*126,736,154,9],[s*158,769,125,14],
      [s*215,794,66,10],[s*273,823,16,1]],8)
    r.path(dark,[[s*118,685,148,13],[s*149,686,153,14],[s*188,715,128,7]],8)
  }
  const chin=r.count,jaw=r.bone(head,0,618,157)
  r.path(moss,[[0,601,167,84],[0,591,220,88],[0,597,244,66],[0,594,265,38]],14,.54)
  r.oval(0x561b23,0,611,215,76,19,52,12)
  r.oval(0x982f30,0,619,227,46,11,36,12)
  r.path(skin,[[-88,615,217,16],[-62,599,252,19],[0,603,273,18],
    [57,604,260,17],[91,618,212,13]],11)
  regions.push([chin,r.count])
  for(const s of sides)r.path(nail,[[s*51,598,246,11],[s*58,611,271,10],
    [s*63,630,279,7],[s*64,647,274,1]],10)
  r.bind(head)
  r.profile(cap,[[776,151,145,119],[808,162,153,106],[857,157,143,88],
    [898,143,123,71],[926,113,106,43],[939,53,69,28]],22,.013)
  r.profile(hem,[[772,139,134,127],[791,169,159,110],
    [818,173,156,99],[829,162,147,98]],22)
  for(let i=0;i<24;i++){
    const a=i*PI/12
    r.path(moss,[[165*sin(a),786,113+155*cos(a),4],
      [172*sin(a+.037),802,106+158*cos(a+.037),5],
      [167*sin(a+.081),817,98+154*cos(a+.081),3]],6)
  }
  const tip=r.bone(head,-53,863,44)
  r.path(cap,[[0,845,79,85],[-69,872,34,92],[-128,860,7,67],
    [-186,830,25,43],[-205,789,58,29],[-198,743,118,19]],14)
  const tuft=r.bone(tip,-200,757,96)
  r.oval(flax,-198,720,137,46,47,47,12)
  for(let i=0;i<22;i++){
    const a=i*2.4,b=-.94+i*.089,c=Math.sqrt(1-b*b)
    r.oval(i%4?flax:0xc6c4b0,-198+32*c*sin(a),720+35*b,137+34*c*cos(a),18,18,17,7)
  }
  return {head,jaw,ears,tip,tuft,regions}
}

function limbs(r,root,hips,s){
  const arm=r.bone(hips,s*157,538,-3)
  r.path(skin,[[s*142,551,-7,43],[s*179,517,-3,53],[s*205,463,10,41],
    [s*228,414,37,32]],12)
  r.path(dark,[[s*152,545,-6,59],[s*176,511,3,58],[s*189,491,8,51]],12)
  r.path(hem,[[s*178,502,4,56],[s*188,486,7,51]],12)
  const fore=r.bone(arm,s*228,419,37)
  r.oval(skin,s*227,421,34,37,38,39,10)
  r.path(skin,[[s*226,428,20,29],[s*247,400,68,43],
    [s*243,368,125,35],[s*224,352,173,25]],11)
  const hand=r.bone(fore,s*222,354,164)
  r.path(light,[[s*227,354,153,27],[s*211,349,189,39],[s*198,348,215,34]],12,.75)
  for(let i=0;i<4;i++){
    const x=171+i*18,z=216-(i-2)**2*5,y=337+i*5
    r.path(skin,[[s*x,y,194,13],[s*x,y+4,z+8,12],[s*(x-8),y-4,z+28,9],
      [s*(x-12),y-19,z+32,7]],8)
    r.path(nail,[[s*(x-11),y-17,z+31,8],[s*(x-16),y-25,z+29,6],
      [s*(x-20),y-31,z+20,1]],6)
  }
  r.path(skin,[[s*192,350,173,15],[s*162,363,182,14],[s*149,364,203,7]],8)
  const thigh=r.bone(root,0,0,0)
  r.path(dark,[[0,10,0,55],[0,-61,0,72],[0,-134,0,54],[0,-211,0,36]],12)
  r.path(moss,[[0,-82,0,67],[0,-125,0,64],[0,-141,0,55]],12)
  r.oval(skin,0,-202,7,48,45,51,10)
  const shin=r.bone(root,0,0,0)
  r.path(skin,[[0,4,0,37],[0,-53,0,46],[0,-115,0,38],[0,-203,0,23]],12)
  const foot=r.bone(root,0,0,0)
  r.profile(dark,[[5,46,67,18],[29,51,74,21],[52,42,58,12],[81,31,30,-8]],11)
  for(let i=-1;i<=1;i++){
    const x=i*32,z=107-abs(i)*16
    r.path(skin,[[x*.75,38,46,22],[x,29,z,19],[x*1.14,22,z+17,15]],9)
    r.path(nail,[[x,31,z,13],[x*1.17,21,z+27,11],[x*1.24,6,z+42,3]],8)
  }
  const rest=new T.Vector3(s*.126,0,-.041)
  return {s,arm,fore,hand,thigh,shin,foot,rest,anchor:rest.clone(),swing:0,
    hip:new T.Vector3(s*.084,-.003,-.019),sole:{x:0,y:0,z:0,ground:0}}
}

export function createGremlin(r,obj){
  const model=new T.Group(),root=r.bone(null,0,0,0),hips=r.bone(root,0,345,-51)
  model.name='Gremlin'
  jerkin(r,hips)
  const {head,jaw,ears,tip,tuft,regions}=skull(r,hips)
  const legs=sides.map(s=>limbs(r,root,hips,s))
  const mesh=r.finish({padding:.64}),signal={value:new T.Vector3()}
  mesh.material=material(signal)
  model.add(mesh)
  model.userData.soles=legs.map(l=>l.sole)
  model.userData.dispose=()=>{mesh.skeleton.dispose();mesh.geometry.dispose();mesh.material.dispose()}
  const seed=(obj.id??0)%17,lead=seed%2?-1:1
  const solve=legSolver(),hip=new T.Vector3(),ankle=new T.Vector3(),eye=new T.Vector3()
  let last,yaw,phase=.246,pace=0,watch=0,drop=obj.hp<=0||obj.asleep?1:0
  model.userData.animate=(time,walking,speaking,frame,framed,context)=>{
    const move=context?.move,angle=move?.yaw??0
    const dt=clamp(time-(last??time),0,.1),turn=move?.warp?0:angle-(yaw??angle)
    last=time;yaw=angle
    const travel=move?.warp?0:move?.travel??(walking?dt*2.54:0)
    const stride=.786,distance=travel+.141*abs(Math.atan2(sin(turn),cos(turn)))
    phase=move?.warp ? .246 : (phase+distance/stride)%1
    pace=move?.warp?0:damp(pace,distance>.0001?1:0,19,dt)
    const actor=context?.actor??obj
    const variant=actor.fallVariant,side=variant%2?-1:1,style=variant>>1
    drop=variant!=null?1:damp(drop,actor.hp<=0||actor.asleep?1:0,10,dt)
    const live=1-drop,t=time+seed
    const {wind=0,thrust=0,flinch=0}=context?.battle??{}
    const brace=wind*live,snatch=thrust*live,recoil=flinch*live
    const roll=sin(phase*2*PI)*pace*live,lift=sin(phase*4*PI)*pace*live
    const breath=sin(3.92*t)*live
    const focus=(context?.distance??12)<7?clamp(context.watch??0,-.81,.81):0
    watch=damp(watch,focus,9,dt)
    signal.value.set(live*(1-max(0,sin(t*1.41))**213),brace+.54*snatch,recoil)
    root.scale.y=1-.36*drop
    hips.position.set(.027*roll+.038*recoil,.345+.011*lift+.009*breath-.058*brace+
      .008*snatch+.031*recoil-.065*drop,-.051-.084*brace+.164*snatch-.086*recoil)
    hips.rotation.set(.029*breath+.137*pace*live+.134*brace+.296*snatch-.39*recoil,
      -.124*roll+lead*(.31*brace-.25*snatch)+.17*watch*live,.067*roll-.274*recoil+1.44*drop)
    head.rotation.set(-.025*breath-.102*pace*live-.12*brace-.258*snatch+.158*recoil,
      (.68*watch+.064*sin(t*2.8))*live+lead*(-.31*brace+.197*snatch)-.21*recoil,
      .063*breath-.065*roll+.22*recoil)
    jaw.rotation.x=.082+.052*breath+.29*brace+.49*snatch+.19*recoil+.12*drop
    tip.rotation.set(.085*breath-.19*lift-.32*snatch,.067*breath+.45*roll-.6*brace+.54*snatch,
      -.16*roll+.22*recoil+.46*drop)
    tuft.rotation.set(.19*breath+.48*lift+.65*snatch,-.32*roll+.23*breath,-.33*roll)
    if(variant!=null){
      hips.position.y=.25
      hips.rotation.set([-.22,.11,-.06][style],side*[-.51,-.65,-.32][style],side*[1.51,1.39,1.53][style],'ZXY')
      head.rotation.set(.09,side*[.52,-.48,.24][style],-.03*side)
      tip.rotation.z=.46*side
    }
    for(const {s,pinna} of ears){
      const twitch=max(0,sin(t*3.29+s))**17*live
      pinna.rotation.set(.236*twitch,-s*(.39*twitch+.37*brace-.18*snatch),
        s*(.09*breath-.37*brace-.31*recoil-.52*drop))
      if(variant!=null&&s!==side)pinna.rotation.z=-.8*side
    }
    eye.set(0,.117,.161).applyQuaternion(head.quaternion).add(head.position)
      .applyQuaternion(hips.quaternion).add(hips.position)
    model.userData.eyeHeight=eye.y*root.scale.y
    for(const leg of legs){
      const {arm,fore,hand,sole,s,foot}=leg
      const reach=s===lead?snatch:snatch*.43
      const swing=s*roll
      arm.rotation.set(.43*swing+.33*brace-1.59*reach-.27*recoil-.82*drop,
        s*(.18*brace+.094*reach),s*(.094*breath+.08+.69*brace+.23*reach+.25*recoil)+.61*drop)
      fore.rotation.set(-.126*breath-.184*swing-.42*brace+.61*reach+.35*drop,
        -s*(.038*breath+.192*brace+.143*reach),s*(.06*roll-.41*reach))
      hand.rotation.set(.136*breath-.42*brace+.31*reach,
        s*(.23*breath+.27*brace-.29*reach),.149*swing)
      const arc=stepFoot(leg,(phase+(s>0 ? .5 : 0))%1,pace,dt,move,turn,travel,distance,stride)*live
      foot.position.x=lerp(foot.position.x+.029*s*arc,.288+.051*s,drop)
      foot.position.z=lerp(foot.position.z,s*.14,drop)
      foot.position.y=.119*arc
      foot.rotation.y=lerp(.26*s,1.24+s*.36,drop)
      if(variant!=null){
        // The feet are independent targets for the gremlin's knee solver.
        const near=s===side
        arm.rotation.set(near?-.68:-.47,near?0:side*.36,side*(near?-1.92:.42),'ZXY')
        fore.rotation.set(near?1.27:-.03,side*(near?-.11:.04),near?0:side*1.43)
        foot.position.set(side*(near?.23:.32),0,(near?.19:-.113)+[.06,-.08,.02][style])
        foot.rotation.y=side*(near?.77:1.83)
      }
      sole.x=foot.position.x;sole.y=foot.position.y;sole.z=foot.position.z
      hip.copy(leg.hip).applyQuaternion(hips.quaternion).add(hips.position)
      hip.y=max(.109,hip.y)
      ankle.copy(foot.position);ankle.y+=.054
      solve(leg,hip,ankle,.211,.203,s*.41,1,.078)
    }
  }
  model.userData.animate(0,false,0,obj.frame)
  return fitCrest(model,obj,head,regions,signal,jaw)
}
