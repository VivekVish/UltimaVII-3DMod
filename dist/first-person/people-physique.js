import {Matrix4,Vector3} from 'three';

// Artistic estimates from the portraits and character descriptions.
// Each row has the original shape, fullness and muscle in hundredths.
// Zero keeps that garment's neutral cut. The two controls are independent.
// Use the same values for twins and alternate appearances of one person.
const profiles={
  1:[465,34,13], // Iolo
  3:[487,-18,36], // Shamino
  4:[488,15,64], // Dupre
  5:[490,4,-3], // Jaana
  7:[462,-66,37], // Sentri
  8:[454,12,42], // Julia
  9:[452,-12,18], // Katrina
  10:[460,-24,46], // Tseramed
  11:[319,28,29], // Petre
  12:[451,-21,11], // Finnigan
  13:[720,2,37], // Gilberto
  14:[720,-9,43], // Johnson
  15:[459,-8,44], // Eiko
  16:[318,48,-12], // Klog
  17:[445,19,-2], // Chantu
  18:[455,27,50], // Dell
  19:[454,37,-4], // Apollonia
  20:[462,22,64], // Markus
  21:[455,19,9], // Gargan
  22:[452,-13,4], // Caroline
  23:[466,5,31], // Lord British
  24:[445,3,-24], // Nystul
  25:[467,-17,6], // Chuckles
  26:[482,84,-25], // Batlin
  27:[468,-6,-4], // Raymundo
  28:[468,-72,-32], // Jesse
  29:[468,25,-11], // Stuart
  30:[469,12,9], // Amber
  34:[452,-28,-42], // Nanna
  35:[445,10,-21], // Csil
  36:[462,-56,33], // Zella
  37:[454,64,3], // Lucy
  38:[455,-18,-2], // Greg
  39:[468,-12,-9], // Neno
  40:[469,32,-21], // Judith
  41:[456,3,7], // Candice
  42:[456,-3,4], // Cynthia
  43:[451,-4,22], // Patterson
  44:[265,17,31], // Carrocio
  45:[265,4,22], // Figg
  46:[265,23,35], // James
  47:[452,21,-11], // Jeanette
  48:[454,-11,29], // Amanda
  49:[462,-34,19], // Denby
  50:[265,52,-21], // Fred
  51:[452,43,-8], // Kelly
  52:[455,82,-6], // Willy
  53:[454,-15,-12], // Gaye
  55:[455,10,12], // Grayson
  56:[452,6,5], // Diane
  57:[455,39,11], // Clint
  58:[455,-17,54], // Gordon
  59:[455,-44,-30], // Sean
  60:[265,29,-21], // Brownie
  61:[265,6,21], // Mack
  62:[449,-34,-24], // Snaz
  63:[452,13,-12], // Millie
  64:[464,5,51], // Geoffrey
  67:[452,45,-27], // Boots
  68:[265,22,-27], // Bennie
  69:[319,-29,-18], // Weston
  70:[456,11,-6], // Miranda
  72:[452,-18,2], // Nell
  73:[265,52,9], // Charles
  74:[445,-22,-34], // Rudyom
  75:[452,-7,3], // Nastassia
  76:[462,-19,31], // Rayburt
  77:[451,39,-3], // Lord Heather
  78:[454,-8,17], // Pamela
  79:[454,8,6], // Zinaida
  80:[457,-21,-24], // De Maria
  81:[448,23,-8], // Elynor
  82:[265,21,60], // Gregor
  83:[459,16,-2], // Margareta
  84:[457,-24,5], // Sasha
  85:[455,-33,-18], // Gladstone
  86:[454,22,-14], // Xanthia
  87:[304,-8,88], // Zorn
  88:[455,7,-13], // Seara
  89:[460,-9,26], // Karl
  90:[455,-31,-8], // Owen
  91:[451,72,-16], // Burnside
  92:[957,24,13], // Rutherford
  93:[455,-22,7], // William
  94:[461,14,23], // Karenna
  95:[462,31,51], // Jakher
  96:[457,6,37], // Jergi
  97:[265,38,-12], // Mikos
  102:[445,-27,-34], // Nicodemus
  103:[485,-38,27], // Thad
  104:[460,28,24], // Bradman
  105:[451,-9,-17], // Sir Jeff
  106:[265,-34,-31], // Tiery
  108:[454,2,5], // Reyna
  109:[318,16,-19], // Wayne
  110:[445,8,20], // Garok
  112:[265,-38,-14], // D Rel
  114:[448,-13,-6], // Aimi
  115:[461,-4,21], // Penni
  116:[265,18,80], // Ben
  117:[720,-7,-8], // Goth
  118:[454,-15,-4], // Carlyn
  119:[462,-14,57], // De Snel
  120:[451,1,8], // Joseph
  121:[462,10,32], // Kliftin
  122:[452,-17,-3], // Ophelia
  123:[454,42,6], // Daphne
  124:[455,-88,-55], // Sprellic
  125:[462,-8,83], // Vokes
  126:[463,1,62], // Syria
  127:[460,-16,28], // Timmons
  128:[463,-2,31], // Iriale
  129:[451,-23,-38], // Russell
  130:[455,-12,26], // Boris
  131:[456,14,-22], // Magenta
  132:[265,-22,13], // Henry
  133:[452,-4,11], // Constance
  134:[451,12,19], // Robin
  135:[458,-32,47], // Battles
  136:[462,-7,18], // Leavell
  137:[265,-27,-16], // Sam
  138:[458,15,76], // Gorn
  150:[446,-17,-3], // Penumbra
  151:[382,-12,8], // Kissme
  152:[448,-14,-19], // Zelda
  153:[446,4,-8], // Mariah
  155:[265,54,8], // Cubolt
  156:[452,31,-9], // Balayna
  157:[265,9,-3], // Tolemac
  158:[265,26,-8], // Morz
  159:[448,3,13], // Jillian
  160:[265,29,17], // Effrem
  161:[462,-64,34], // Chad
  162:[445,-23,-4], // Elad
  163:[455,66,-18], // Phearcy
  164:[462,23,81], // Addom
  166:[455,29,54], // Thurston
  167:[455,-46,-17], // Feridwyn
  168:[454,26,14], // Brita
  169:[452,-12,-7], // Alina
  170:[265,49,2], // Merrick
  172:[455,-12,28], // Morfin
  173:[454,19,-21], // Beverlea
  174:[449,-24,16], // Komor
  175:[450,-42,-16], // Fenn
  176:[455,4,24], // Andrew
  177:[452,-8,31], // Camille
  179:[454,12,-5], // Polly
  191:[451,25,4], // Martingo
  192:[304,7,96], // Menion
  193:[464,16,47], // Pendaran
  194:[454,8,12], // Jehanne
  195:[451,-28,-25], // John Paul
  196:[304,-1,74], // Richter
  198:[462,-7,34], // Jordan
  199:[464,6,37], // Denton
  200:[469,-6,11], // Tory
  201:[456,10,6], // Leigh
  202:[451,21,84], // Ian
  203:[455,7,70], // Cador
  204:[463,78,67], // Mara
  205:[462,14,98], // Zaksam
  206:[455,-27,-21], // Eldroth
  207:[455,93,-21], // Yongi
  208:[265,-59,-48], // Blorn
  209:[451,23,33], // Auston
  210:[454,28,-11], // Liana
  212:[452,20,21], // Yvella
  220:[462,5,42], // Sullivan
  221:[459,-5,-3], // Wench
  222:[451,-8,94], // Glenno
  223:[459,-19,22], // Martine
  224:[457,-24,7], // Roberto
  225:[720,18,79], // Sintag
  226:[458,-9,41], // Blacktooth
  227:[458,34,4], // Mole
  228:[458,-63,74], // Lucky
  229:[455,96,-12], // Budo
  230:[458,-11,11], // Gordy
  231:[454,15,-24], // Mandy
  232:[458,-11,34], // Smithy
  233:[468,-21,-8], // Paul
  234:[469,-2,4], // Meryl
  235:[468,48,55], // Dustin
  236:[452,38,-14], // Ellen
  237:[318,-17,-21], // Kessler
  238:[318,-31,-29], // Perrin
  239:[319,-91,-48], // Owings
  240:[319,7,3], // Anton
  241:[228,-13,28], // Papa
  242:[318,1,-17], // Taylor
  243:[265,94,-16], // Malloy
  244:[460,-14,46], // Cairbre
  245:[318,-5,-8], // Kreg
  246:[318,35,13], // Alagner
  248:[318,12,-18], // Brion
  249:[318,12,-18], // Nelson
  250:[318,6,-14], // Rankin
  251:[318,-18,18], // Danag
  253:[462,-18,9], // Cosmo
  255:[229,42,-24], // Mama
  257:[806,12,48], // Doug
  258:[806,7,41], // Bob
  262:[394,-15,45], // Rodric
  263:[394,12,36], // Stanley
  264:[394,1,47], // Micael
  265:[394,-8,32], // John
  266:[394,11,42], // Brennon
  269:[394,-2,41], // Daniel
  270:[227,35,13], // Clone Alagner
  272:[227,35,13], // Clone2 Alagner
  273:[506,-21,47], // Hook Clone
  275:[881,1,4], // Clone Elizabeth
  276:[882,-16,9], // Clone Abraham
  291:[506,-21,47], // Hook
  299:[882,-16,9], // Abraham
  300:[881,1,4], // Lizbeth
  301:[403,84,-25], // Batlin Monster
};

export function physique(id,shape){
  // Batlin can already have the second costume in the first encounter.
  if((id===26||id===301)&&(shape===403||shape===482))id=shape===482?26:301;
  const row=profiles[id];
  if(!row||shape!==row[0])return;
  return {fullness:row[1]/100,muscle:row[2]/100};
}

// Bind-space dimensions of the different scans. The centre of a shirt
// isn't the centre of the scene, particularly with a cape or a long tool.
//             spine x,z   rib radius   belt y   shoulder y
const cuts={
  farmer:    [0,-.035,.226,.066,.491],
  woman:     [0, .001,.203,.205,.464],
  innkeeper: [0,-.052,.309,.051,.491],
  warrior:   [0,-.006,.255,.095,.503],
  archer:    [0, .012,.217,.083,.471],
  merchant:  [0,-.024,.318,.039,.476],
  guard:     [0,-.009,.210,.066,.383],
  monk:      [0, .029,.226,.106,.487],
  king:      [0, .066,.232,.091,.485],
  smith:     [.102,-.207,.269,.036,.469]
};

const {abs,min,max,sign}=Math;
function ramp(a,b,x){
  const t=min(1,max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
function bell(x){
  const t=max(0,1-x*x);
  return t*t;
}

// Fit a continuous volume in the rest pose. The lining, trim and fitted
// hardware use the same field, including between garment seams.
function form(body,style,{fullness,muscle},hook){
  const [cx,cz,ribs,belt,shoulder]=cuts[body];
  const plate=body==='warrior',guard=body==='guard',forge=body==='smith';
  const archer=body==='archer',coat=body==='merchant',apron=body==='innkeeper';
  const scout=style.type==='scout';
  // Preserve the existing broad/narrow frames and Batlin's tailored habit.
  const frame=max(0,1-1.36*abs((style.depth??1)-1));
  const f=fullness*frame*(style.batlin?.18:plate?.76:1);
  const m=muscle*(plate?.62:coat||forge?.70:1);
  const volume=f*(f>0?1:.75),heavy=max(0,f);
  // Carry the fuller builds round the flanks as well as forwards.
  // Only the loose tunic, apron and dress have room below the belt.
  const round=apron||body==='farmer'||body==='woman'?ramp(.43,1,fullness):0;
  const shoulderDrop=.078*max(0,-f)+.023*abs(m)+.012*heavy;
  // On a very lean frame the collarbones still set a lower limit
  // to shoulder breadth, even with little muscle around them.
  const shoulderMuscle=m<0?m*(1-.86*max(0,-f)):m;
  const chestY=shoulder-.133;
  const tied=archer||plate||guard||forge||coat||style.tray||style.infant||style.doll||
    style.axe||style.oneArm||style.crutch||style.miner;
  return p=>{
    const {x,y,z}=p;
    if(y<-.765||y>.658)return;
    const u=x-cx,w=abs(u),r=w/ribs,v=z-cz;
    // Leave the weapon, its grip and the bellows fixed. Fade through
    // the cuff so the last few centimetres of sleeve stay attached.
    let fit=ramp(-.765,-.354,y)*ramp(shoulder+.17,shoulder+.018,y);
    if(plate)fit*=ramp(.31,.043,z)*ramp(-.393,-.199,z);
    if(guard)fit*=ramp(.22,.128-.138*ramp(.185,.3,w),z);
    if(archer)fit*=ramp(.48,.29,w)*ramp(-.221,-.098,z);
    if(forge)fit*=ramp(.19,-.046,z)*ramp(.53,.305,w);
    if(coat)fit*=ramp(.585,.351,w);
    // A rigid hook is socketed into the entire end of the right sleeve.
    if(hook)fit*=1-ramp(-.254,-.339,x)*ramp(.237,.055,y);
    // The scholar's mantle also fits his static pose in the workshop.
    // Batlin's habit has an inset cut around the Fellowship pendant.
    if(style.alagner)fit*=ramp(.424,.201,y);
    if(style.batlin)fit*=ramp(.291,.119,y);
    if(!fit)return;

    const shoulderCap=bell((y-shoulder)/.229);
    const chest=bell((y-chestY)/.259);
    const middle=bell((y-belt-.017)/.395);
    const hip=bell((y+.128)/.417);
    const lower=bell((y+.355)/.431);
    const arm=ramp(.8,1.37,r)*ramp(-.32,-.064,y);
    const reach=tied?ramp(.003,.293,y):ramp(-.351,-.143,y);
    const sleeve=1-arm*(1-reach);
    const front=ramp(-.038-.143*round,.111+.057*round,v);
    const core=ramp(1.57+.14*round,.73+.12*round,r);
    // Muscle adds upper chest, lats and a rounded sleeve cap. The
    // silhouette tapers beneath the rib cage and widens at the thighs.
    const biceps=bell((y-shoulder+.154)/.198);
    const forearm=bell((y-.131)/.16);
    const deltoid=shoulderCap*ramp(.31,1.11,r);
    const strength=.148*chest+.108*deltoid+.079*biceps*arm+.075*forearm*arm;
    const taper=.068*middle*(1-chest);
    const bulk=.117*chest+.189*middle+.147*hip+.088*lower+.072*shoulderCap;
    // Allow space beside the waist instead of swelling the hand itself.
    const span=min(w,ribs*(1.19+.31*shoulderCap));
    // The belted scout tunic uses the same scan as a farm shirt. Curve
    // the side seams into the waist and let the hem fall from the hips.
    const bust=scout?bell((y-.325)/.165):0;
    const shape=scout?-.046*chest-.061*deltoid-.128*middle+.057*hip-.104*lower:0;
    const lateral=volume*bulk+shoulderMuscle*strength*(scout?.52:1)+m*(.089*lower-taper)
      +shape+round*(.074*middle+.036*hip+.042*chest);
    p.x+=fit*sign(u)*span*lateral*sleeve;
    const flank=(1-.36*min(1,r*r))*core;
    const abdomen=volume*middle*(.008+.109*front);
    const belly=bell((y-belt+.015)/.52);
    const soft=abdomen*flank+volume*v*(.155*chest+.175*hip+.113*lower)
      +round*(.077*belly*front*(1-.27*min(1,r*r))+v*(.112*chest+.051*hip));
    const pecs=m*(.229*chest-.038*middle+.143*lower);
    const tube=(m*(.263*biceps+.178*forearm+.162*shoulderCap)+f*.142)*reach;
    const limb=arm*(v+(apron?.063:0))*tube;
    const tailored=scout?.058*bust*front*(.84+.16*bell((w-.102)/.093))
      -.032*hip*(1-front)-.018*middle*front:0;
    p.z+=fit*((soft+v*pecs+tailored)*core+limb);
    // The front of a full belt sits lower. Keep the folds of a skirt
    // falling from the hips while tapering the change to zero at the boots.
    p.y+=fit*(m*.023*deltoid-front*flank*(heavy*(.034*middle+.009*hip)+round*.008*belly));
    if(scout)p.y+=fit*.051*core*bell((y-.074)/.27);
    // Give each trouser leg its own centre. Scaling from the spine
    // alone spreads the stance and leaves thin legs under a wide coat.
    if(y<-.33&&(body==='farmer'||apron)){
      const leg=(apron?ramp(-.49,-.60,y):ramp(-.33,-.46,y))*ramp(-.765,-.53,y);
      const girth=.18*round+.10*heavy+.16*max(0,m)+(scout?.125:0);
      const axis=(apron?.18:.21)*min(1,w/.124);
      p.x+=leg*sign(u)*(girth*(w-axis)-fit*lateral*axis);
      p.z+=leg*girth*(z+(apron?.115:.056));
    }
    // On the rolled-sleeve shirt the outer shoulder starts higher
    // than the mantle. Let that seam fall as the shoulder narrows.
    if(apron)p.y-=fit*ramp(.219,.414,w)*ramp(.172,.559,y)*shoulderDrop;
  };
}

// Transport the two tangent directions to keep the scan's smooth normals
// and sharp edges. Recomputing normals from faces alone exposes UV seams.
function reshape(geometry,bend,seat){
  const {position:p,normal:n}=geometry.attributes;
  const origin=new Vector3(),q=new Vector3(),a=new Vector3(),b=new Vector3(),normal=new Vector3();
  const [kneel,sit,step]=geometry.morphAttributes.position??[];
  for(let i=0;i<p.count;i++){
    origin.fromBufferAttribute(p,i);
    q.copy(origin);
    bend(q);
    if(q.distanceToSquared(origin)<1e-16)continue;
    p.setXYZ(i,q.x,q.y,q.z);
    normal.fromBufferAttribute(n,i);
    if(abs(normal.y)<.8)a.set(normal.z,0,-normal.x);
    else a.set(0,-normal.z,normal.y);
    a.normalize().multiplyScalar(.0005);
    b.crossVectors(normal,a).add(origin);
    a.add(origin);
    bend(a);bend(b);
    normal.crossVectors(a.sub(q),b.sub(q)).normalize();
    n.setXYZ(i,normal.x,normal.y,normal.z);
    if(!seat||origin.y>0)continue;
    // Relative morphs retain their targets for the chair and footfall.
    // Refit just the terms that depended on thigh depth and hem width.
    const dz=q.z-origin.z,fold=seat[4*i+3];
    if(fold){
      sit.setY(i,sit.getY(i)+.53*fold*dz);
      sit.setZ(i,sit.getZ(i)-.57*fold*dz);
    }
    if(step)step.setZ(i,step.getZ(i)+step.getY(i)*(.56/.097)*dz);
    if(origin.x)kneel.setX(i,kneel.getX(i)*q.x/origin.x);
  }
  geometry.boundingBox=geometry.boundingSphere=null;
}

export function fitPhysique(body,style,geometry,seat,trunk,extra,hook){
  const bend=form(body,style,style.physique,hook);
  geometry.setAttribute('garmentPosition',geometry.attributes.position.clone());
  reshape(geometry,bend,seat);
  // Work only on this actor's fitted pieces, never on the shared pattern.
  for(const piece of extra){
    if(piece.parent!==trunk||piece.userData.handheld)continue;
    piece.updateMatrix();
    const bind=new Matrix4().makeTranslation(trunk.pivot).multiply(piece.matrix);
    if(bind.equals(identity))reshape(piece.geometry,bend);
    else{
      const local=bind.clone().invert();
      reshape(piece.geometry,p=>{
        p.applyMatrix4(bind);
        bend(p);
        p.applyMatrix4(local);
      });
    }
  }
}
const identity=new Matrix4();
