import * as T from 'three';
import {tailor,pendant} from './avatar-outfit.js';
import {wornLocket} from './portable-locket.js';

const {sin,cos,PI}=Math;
const sides=[-1,1],gold=0xd4a65e,rim=0xc2d2d8,iron=0x4c5b69,bronze=0x926b44;
const strap=0x442819,wood=0x83502b,oak=0xaa7742,linen=0xd7c6a5,ink=0x201923;
function oval(g,c,x,y,z,w,h,d,turn=0,tilt=0){
  g.add(c,new T.SphereGeometry(1,18,12).scale(w,h,d).rotateY(turn).rotateZ(tilt).translate(x,y,z));
}
function loop(g,c,x,y,z,r,width,turn=0){
  g.add(c,new T.TorusGeometry(r,width,8,32).rotateY(turn).translate(x,y,z));
}

// All head pieces use the unscaled portrait's coordinates. This keeps
// the frames and cloth aligned through head turns, posture and blinks.
function eyewear(g,s,y){
  if(s.mask){
    // Open eyelets follow the cheek and turn out over the nose.
    for(const k of sides){
      g.strip(0x211916,48,5,4,(u,v)=>{
        const a=u*2*PI,t=cos(a),s=sin(a);
        const outside=Math.max(.001,.202+.282*t);
        const x=(.2+.136*t)*(1-v)+outside*v;
        const h=.011+.069*s*(1-v)+(.138*Math.sign(s)*Math.abs(s)**.56+.103*t*t*t)*v+.045*(x-.18);
        return [k*x,y+h,.622-1.08*x*x+.059*Math.exp(-x*x*92)-.092*h,.87+.21*sin(v*PI)];
      },false);
      g.cord(0x271917,.033,[[k*.422,y+.091,.412],[k*.516,y+.066,.272],
        [k*.557,y+.063,-.03],[k*.515,y+.071,-.318],[k*.343,y+.08,-.568],[0,y+.097,-.704]]);
    }
  }else if(s.blindfold){
    g.rings(0x1d3d92,0,-.039,[
      [y-.138,.484,.664,.38],[y-.136,.552,.721,.76],[y-.116,.566,.73,1.21],
      [y-.071,.55,.72,.72],[y-.051,.558,.728,.92],[y-.021,.555,.72,.67],
      [y+.061,.569,.737,1.06],[y+.095,.563,.727,.72],[y+.124,.568,.735,1.18],
      [y+.135,.558,.722,.9],[y+.137,.48,.645,.36]],.87,64,false,false,0,2*PI,.03);
    oval(g,0x213477,0,y,-.716,.102,.113,.112);
    for(const k of sides)g.cord(0x233c82,.044,[[0,y,-.739],[k*.093,y-.192,-.694],[k*.134,y-.458,-.566]]);
  }else if(s.patch){
    // The strap passes over the bridge and rises to his left temple.
    const strap=[[-.523,.211,-.107],[-.456,.183,.266],[-.23,.238,.567],[-.009,.379,.594]];
    if(s.headwear)strap.push([.152,.455,.566],[.249,.506,.421]);
    else strap.push([.27,.548,.515],[.501,.624,.263],[.539,.62,-.095]);
    g.cord(0x2b1d19,.024,strap);
    oval(g,0x402920,-.208,y,.544,.182,.149,.058,-.33,.24);
    oval(g,0x231b18,-.211,y,.553,.171,.137,.065,-.33,.24);
    g.stud(bronze,-.353,y+.023,.547,.014);
  }else{
    const z=s.face==='young'?.732:s.face==='waves'?.676:s.face==='silver'?.56:
      s.face==='temples'?.69:.595;
    const wire=s.likeness?0x493321:bronze;
    for(const k of sides){
      loop(g,wire,k*.214,y,z,.164,.015,k*.19);
      g.cord(wire,.012,[[k*.369,y+.028,z-.027],[k*.462,y+.042,.351],[k*.502,y+.04,.107],[k*.504,y-.008,-.028]]);
    }
    g.cord(wire,.015,[[-.056,y+.027,z+.034],[0,y+.056,z+.061],[.056,y+.027,z+.034]]);
  }
}

function headwear(s,portrait,eye){
  if(!portrait||!(s.blindfold||s.glasses||s.patch||s.mask||s.miner||s.mouse||s.wig))return;
  const g=tailor();
  if(s.blindfold||s.glasses||s.patch||s.mask){
    eyewear(g,s,eye);
    return g.attach(portrait,s.mask?'Domino mask':s.blindfold?'Blue blindfold':s.patch?'Right eyepatch':'Spectacles');
  }
  if(s.miner){
    g.rings(iron,0,-.014,[[.485,.54,.659,.5],[.49,.733,.895,.72],[.516,.738,.896,1.3],
      [.547,.58,.709],[.723,.563,.656],[.89,.453,.502],[1.002,.269,.278],[1.054,.006,.006]],1,44);
    g.rings(0x50301d,0,-.014,[[.552,.59,.716],[.634,.589,.708]],1,44);
    oval(g,bronze,0,.694,.671,.159,.16,.082);
    loop(g,gold,0,.694,.728,.134,.02);
    oval(g,0xf2d397,0,.694,.744,.106,.111,.041);
    for(const k of sides)for(let i=1;i<6;i++)g.stud(gold,k*.586*sin(.34*i),.594,.714*cos(.34*i)-.01,.021);
    return g.attach(portrait,'Mining helmet');
  }
  if(s.mouse){
    for(const k of sides){
      oval(g,0x736b69,k*.494,.782,.028,.31,.324,.106,k*.27);
      oval(g,0xc58c88,k*.518,.786,.101,.226,.24,.053,k*.27);
      for(let i=-1;i<=1;i++)g.cord(0x40332f,.007,[[k*.228,.009,.496],[k*.474,.008+.1*i,.531],[k*.81,-.025+.201*i,.563]]);
    }
    oval(g,0x412a32,0,-.038,.577,.087,.059,.046);
    return g.attach(portrait,'Mouse ears and whiskers');
  }
  if(s.wig){
    // Powdered ringlets fall over both ears and down the nape.
    oval(g,0xa97d50,0,.68,-.044,.633,.408,.788);
    for(const k of sides)for(let i=0;i<8;i++){
      const a=.98+i*.268,points=[];
      for(let j=0;j<=64;j++){
        const t=j/64,v=t*26+i;
        points.push([k*(.554*sin(a)+.046*sin(v)),.779-t*(1.18-.124*cos(4*a)),.683*cos(a)-.014+.046*cos(v)]);
      }
      g.cord([0x9a6439,0xab764a,0xbd8955][i%3],.079,points);
    }
    return g.attach(portrait,'Stage wig');
  }
}

function neckwear(s,trunk,geometry){
  // Find the supporting plane of the shirt under the rigid setting.
  // Both pieces are in bind space until the final fit of the costume.
  const g=tailor(),p=geometry.attributes.position,tilt=s.medallion?.19:-.31;
  const y=s.medallion?.265:.258,ring=y+(s.medallion?.052:.041);
  const slope=Math.tan(tilt),bottom=s.medallion?-.094:-.052;
  let z=0;
  for(const i of geometry.index.array){
    const dy=p.getY(i)-y;
    if(dy<bottom||dy>.046||Math.abs(p.getX(i))>.063)continue;
    z=Math.max(z,p.getZ(i)+dy*slope);
  }
  const clasp=z+(s.medallion?.004:.024);
  // Follow the actual mantle from the collar studs down to the bail.
  const cloth=trunk.getObjectByName('Shoulder cloth');
  if(!cloth)return;
  const shell=new T.Mesh(cloth.geometry,cloth.material);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1));
  for(const k of sides){
    const path=[];
    for(let j=0;j<=18;j++){
      const t=j/19,x=k*.123*(1-t*t),h=.602+(ring-.602)*t;
      ray.ray.origin.set(x,h,1);
      const hit=ray.intersectObject(shell,false)[0];
      if(hit&&hit.point.z>0)path.push([x,h,hit.point.z+.008]);
    }
    if(!path.length)continue;
    g.stud(gold,...path[0],.009);
    path.push([0,ring+.008,clasp]);
    g.cord(gold,.0044,path);
  }
  loop(g,gold,0,ring,clasp,.012,.004);
  if(s.medallion)pendant(g.add,.093,y,z+.012,tilt);
  else{
    g.stud(gold,0,ring-.014,clasp,.007);
    g.add(gold,wornLocket(0,0).rotateX(-tilt).translate(0,y,z+.004),true);
  }
  return g.attach(trunk,s.locket?'Gold locket':'Fellowship Medallion');
}

function sleeve(trunk){
  const g=tailor();
  // Fill the side of the shirt beneath the armhole, behind the folded cuff.
  g.rings(0xe4b480,-.183,-.095,[[.062,.084,.128,.68],[.083,.126,.176,.78],
    [.141,.132,.201,.86],[.221,.139,.217,.92],[.34,.141,.238,.82],[.439,.125,.221,.66]],1,32);
  // Continue the apron belt over the replacement side panel.
  g.rings(0x936c50,-.143,-.07,[[.05,.164,.215,.59],[.054,.18,.241,.93],
    [.121,.181,.242,1],[.126,.166,.217,.72]],.79,32);
  // Rutherford's pinned sleeve turns under the shoulder cloth. Keep
  // the binding and button on the exposed side of the fold.
  g.rings(0xc69b69,-.301,-.108,[[.324,.003,.003,.46],[.333,.105,.122,.71],
    [.349,.142,.182,.92],[.372,.153,.197,1.08],[.395,.149,.19,.96],
    [.433,.147,.193,.91],[.463,.109,.148],[.489,.041,.078,.92],[.497,.007,.01]],1,32);
  g.rings(0xa37b4b,-.301,-.108,[[.359,.151,.197,.84],[.375,.157,.203,1.16],[.393,.15,.197,.73]],1,32);
  g.stud(bronze,-.376,.376,.076,.013);
  return g.attach(trunk,'Pinned right sleeve');
}

// Carried props move with the same joints as the sleeves. Tray and
// blanket span both palms, so keep their weight centred on the chest.
function bundle(g,doll){
  const wrap=doll?0x863751:0x8daca7,skin=doll?0xe9c59b:0xe9ae82;
  oval(g,wrap,0,.197,.327,.315,.144,.147,0,.26);
  for(let i=-2;i<3;i++){
    const x=i*.065;
    g.add(i===1?linen:wrap,new T.TorusGeometry(.142-.4*x*x,.011,8,28)
      .rotateY(PI/2).rotateZ(.56).translate(x,.197+x*.26,.327));
  }
  oval(g,linen,.192,.27,.359,.14,.135,.126);
  oval(g,skin,.201,.283,.398,.111,.11,.11);
  for(const k of sides){
    const x=.201+k*.044;
    if(doll)oval(g,ink,x,.303,.497,.012,.012,.009);
    else g.cord(0x89503d,.004,[[x-.017,.302,.494],[x,.297,.501],[x+.017,.302,.494]]);
    oval(g,skin,.201+k*.103,.279,.397,.017,.027,.015);
  }
  oval(g,skin,.201,.278,.508,.014,.013,.012);
  oval(g,0xad5c4d,.201,.25,.501,.017,.006,.006);
  for(let i=-2;i<=2;i++)
    g.cord(wood,.006,[[.191+i*.012,.381,.436],[.207+i*.014,.4,.42],[.204+i*.008,.407,.409]]);
}
function wine(g){
  g.rings(bronze,0,.362,[[.154,.005,.004],[.157,.295,.188],[.173,.31,.198],[.18,.308,.196],[.176,.005,.005]],1,32);
  for(const x of [-.169,0,.169]){
    const z=x?.344:.422;
    g.rings(gold,x,z,[[.174,.045,.045],[.181,.045,.045],[.199,.009,.009],
      [.244,.008,.008],[.261,.043,.043],[.292,.057,.057],[.34,.054,.054],
      [.34,.049,.049,.91],[.309,.05,.05,.54]],1,18);
    oval(g,0x67152b,x,.319,z,.05,.004,.05);
  }
}

function miningTools(out,arms){
  const lamp=tailor(),spoon=tailor();
  lamp.cord(iron,.009,[[-.465,-.231,.153],[-.464,-.089,.11],[-.456,-.073,.037],[-.445,-.102,-.056],[-.446,-.231,-.058]]);
  lamp.rings(iron,-.455,.047,[[-.455,.081,.081],[-.429,.09,.09],[-.419,.065,.065],
    [-.264,.065,.065],[-.25,.099,.099],[-.219,.041,.041],[-.195,.03,.03]],1,8);
  lamp.rings(0xffbc55,-.455,.047,[[-.418,.068,.068],[-.264,.068,.068]],1,8);
  for(const k of sides)for(const j of sides){
    const x=-.455+k*.052,z=.047+j*.052;
    lamp.cord(iron,.007,[[x,-.43,z],[x,-.25,z]]);
  }
  spoon.cord(0x695849,.013,[[.426,-.208,-.045],[.429,-.103,.059],[.434,.027,.219]]);
  oval(spoon,0x766352,.436,.063,.255,.045,.074,.033);
  oval(spoon,0x4f3f2b,.436,.067,.268,.037,.061,.028);
  out.push(lamp.attach(arms[0].fore,'Mining lantern'),spoon.attach(arms[1].fore,'Digging spoon'));
}

function walkingAid(g){
  for(const k of sides){
    g.cord(wood,.024,[[-.406,-.846,.132],[-.402,-.372,.126],[-.39,-.104,.121+k*.09],[-.373,.3,.11+k*.116]]);
  }
  g.cord(oak,.025,[[-.392,-.079,.012],[-.392,-.079,.222]]);
  oval(g,strap,-.371,.307,.11,.059,.042,.171);
  oval(g,oak,-.37,.281,.11,.041,.033,.156);
  g.rings(strap,-.406,.132,[[-.869,.031,.031],[-.819,.031,.031]],1,12);
}

function keyRing(trunk){
  const g=tailor();
  loop(g,bronze,.127,.061,.197,.064,.008);
  for(let i=-1;i<=1;i++){
    const x=.127+i*.041,y=i===0?-.01:.007,z=.212+i*.008;
    loop(g,gold,x,y,z,.024,.006);
    g.cord(bronze,.008,[[x,y-.02,z],[x+.02*i,y-.123,z]]);
    for(const d of [.093,.114])g.cord(gold,.007,[[x+.02*i,y-d,z],[x+.02*i+.023,y-d,z]]);
  }
  return g.attach(trunk,'Jailer’s keys');
}

export function costumeDetails(style,geometry,portrait,eye,trunk,arms,extra){
  const hat=headwear(style,portrait,eye);
  if(hat)extra.push(hat);
  const necklace=(style.medallion||style.locket)&&neckwear(style,trunk,geometry);
  if(necklace)extra.push(necklace);
  if(style.oneArm)extra.push(sleeve(trunk));
  if(style.keys)extra.push(keyRing(trunk));
  if(style.mouse){
    const g=tailor();
    g.cord(0xb57d78,.016,[[0,-.067,-.198],[.107,-.339,-.315],[.435,-.571,-.321],[.596,-.454,-.265],[.538,-.337,-.21]]);
    extra.push(g.attach(trunk,'Costume tail'));
  }
  if(style.miner)miningTools(extra,arms);
  const carry=style.infant||style.doll||style.tray;
  let prop;
  if(carry){
    const g=tailor();
    if(style.tray)wine(g);
    else bundle(g,style.doll);
    prop=g.attach(trunk,style.tray?'Wine tray':style.doll?'Baby doll':'Swaddled infant');
  }else if(style.crutch){
    const g=tailor();
    walkingAid(g);
    prop=g.attach(trunk,'Wooden crutch');
  }else if(style.axe){
    const g=tailor();
    // Balance the haft between his raised palm and right shoulder.
    g.cord(wood,.023,[[-.475,.091,.514],[-.434,.204,.36],[-.306,.554,-.105],[-.228,.768,-.389]]);
    oval(g,iron,-.254,.7,-.3,.052,.073,.098);
    g.rings(iron,-.26,-.417,[[.527,.006,.126],[.571,.015,.122],[.655,.037,.109],[.739,.028,.122]],.36,16);
    prop=g.attach(trunk,'Woodcutter’s axe');
    // Swing the haft out around the grip to rest beside the upper arm.
    prop.geometry.translate(.443,-.112,-.403).rotateY(.65).translate(-.443,.112,.403);
  }
  if(prop){
    prop.userData.handheld=true;
    extra.push(prop);
  }
  if(!prop&&!style.locket)return;
  return (context,sleep,seated)=>{
    if(style.locket)necklace.visible=!context?.actor?.gaveLocket;
    if(!prop)return;
    prop.visible=!context?.battle&&sleep<.2&&(!style.crutch||seated<.2);
    if(!prop.visible){
      if(carry)for(const {fore} of arms)fore.rotation.y=0;
      return;
    }
    for(const {k,upper,fore} of arms){
      if(!carry&&k>0)continue;
      upper.rotation.set(0,0,0);
      if(carry)fore.rotation.set(-1.24,-k*.88,0,'YXZ');
      else fore.rotation.set(style.axe?-1.39:0,0,0);
    }
  };
}
