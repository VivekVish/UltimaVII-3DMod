import * as T from 'three';
import {texture} from './wild-textures.js';
import {dressLandscape,animateWilds} from './undergrowth.js';
import {fernSite,fernBeds} from './forest-understory.js';
import {slateFan,spineFerns} from './serpent-spine.js';
import {maginciaGround,scatterMagincia} from './magincia-landscape.js';
import {maginciaSand,gateWear,chalkRoad} from './magincia-heath.js';
import {mistyChannel,dressChannel,skaraAsh} from './mist-landscape.js';
import {groundCells,drylands} from './ground-cells.js';
import {detailRange,fadeDetail,groundFocus,meadowEnd} from './ground-detail.js';
import {complete} from './scene-work.js';
import {dressVerge,scatterVerge,bordersPaving} from './ground-verges.js';
import {buildAbyss} from './abyss.js';
import {roadbed,tileKey as key} from './roadbed.js';
import {isDeck} from './stairs.js';
import {puddles} from './puddles.js';
import {waterUniforms,mapCurrents,waterSlopes,fordRocks,rippleStones,reflectionEnabled,
  coastalWaves,coastalLift,coastalSurf} from './water.js';
export {texture};

export function seed(x,y) {
  let n=Math.imul(x,1597334677)^Math.imul(y,3812015801);
  return () => {
    n=(n+0x6D2B79F5)|0;
    let t=Math.imul(n^n>>>15,1|n);
    t^=t+Math.imul(t^t>>>7,61|t);
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
const fordShapes=new Set([14,15,84,112]);
function surface({shape:s,water}) {
  if(s===22 || s>=113 && s<=117) return 'marsh';
  if(water || s===7 || s===8 || s===13 || fordShapes.has(s)) return 'water';
  if(s===17 || s===150) return 'planks';
  if(s===18 || s===21 || s===1) return 'floor';
  if(s===24) return 'cobbles';
  if(s===10 || s===28 || s===111 || s>=118 && s<=133) return 'sand';
  if(s===5 || s>=49 && s<=63) return 'rock';
  if(s===0 || s===27 || s===47) return 'rug';
  if(s===23 || s===16 || s===25 || s===29 || s===149 || s===67 || s>=85 && s<=109) return 'dirt';
  if(s>=134 && s<=145) return 'scrub';
  if(s===12 || s===48) return 'void';
  return 'grass';
}

const finishes=new Map();
const stoneRelief=texture('street-depth');
const {rainfall,wetness,clock,fordSteps}=waterUniforms;
const vessel={value:new T.Vector4()},wakePower={value:0};
let previousStep=null,stepIndex=0;
export const windStrength={value:1};
// A texel represents a square of the live map. Linear filtering rounds
// corners, with the actual paving height defining the weathered stone edges.
const extent=256;
function terrainMask(){
  const map=new T.DataTexture(new Uint8Array(extent*extent*4),extent,extent);
  map.minFilter=map.magFilter=T.LinearFilter;
  return map;
}
const borders=terrainMask(), zones=terrainMask(), routes=terrainMask(), sand=terrainMask();
const origin=new T.Vector2();
export const rainSurface={groundIndex:{value:borders},corner:{value:origin}};
const underground={value:false};
const maginciaCoast={value:false};
let spareMasks;
function updateBorders(state,under,roads) {
  // A partially built or cancelled region must not move the active
  // water, soil or rain masks. Publish the new maps together at the end.
  const cells=extent*extent;
  // Keep the conifer fraction on the CPU. The renderer already has the
  // continuous canopy mask in zones.r and needs no extra texture sampler.
  const masks=spareMasks??[4,4,4,4,1].map(channels=>new Uint8Array(cells*channels));
  if(spareMasks)for(const mask of masks)mask.fill(0);
  spareMasks=null;
  const [data,zone,route,dry,pines]=masks;
  const left=state.x-extent/2,top=state.y-extent/2;
  const pixel=(x,y)=>4*(x-left+(y-top)*extent);
  let conifers=false;
  const wet=[];
  for(const {x,y,shape} of state.terrain) {
    const i=pixel(x,y);
    const kind=under(x,y);
    const lane=roads.get(key(x,y));
    if(lane){
      route[i]=Math.round(128+lane.dx*20);
      route[i+1]=Math.round(128+lane.dz*20);
      route[i+2]=Math.round(255*lane.quality);
      route[i+3]=Math.round(85*lane.width);
    }
    if(kind==='cobbles')data[i]=255;
    else if(kind==='grass')data[i+1]=255;
    // Let the road meet the shallows without a line of ocean foam
    // drawn straight across both approaches.
    else if(kind==='ford'&&Math.abs((x&15)-7.5)>4.5)zone[i+3]=255;
    else if(kind==='water'||kind==='marsh'||kind==='ford') {
      data[i+2]=255;
      if(kind==='marsh')zone[i+2]=255;
      data[i+3]=kind==='ford'?Math.min(255,24+Math.max(0,Math.abs((y&15)-7.5)-2)*33):
        shape===7||shape===13||fordShapes.has(shape)?21:255;
      wet.push(i);
    } else if(kind==='sand'){
      zone[i+1]=255;
      if(!state.dungeon&&state.map===0)dry[i]=255*drylands(x,y);
    }
    else if(kind==='scrub')zone[i+2]=255;
    else if(kind==='dirt')zone[i+3]=255;
  }
  // A chamfer distance field handles inland pools, narrow rivers and open
  // sea alike. It stays in the uploaded map as the fourth channel.
  const row=extent*4;
  // Unknown cells beyond the survey are not a shoreline. Extend the edge
  // water through the eight-tile reach of the current and depth filters.
  const r=state.radius;
  const fringe=[];
  if(wet.length&&r>0&&r+9<extent/2){
    function extend(i,step){
      if(!data[i+2])return;
      fringe.push(i+step);
      for(let n=1;n<=8;n++){
        data[i+n*step+2]=255;
        data[i+n*step+3]=255;
      }
    }
    for(let d=-r;d<=r;d++){
      extend(pixel(state.x+d,state.y-r),-row);
      extend(pixel(state.x+d,state.y+r),row);
    }
    for(let d=-r-1;d<=r+1;d++){
      extend(pixel(state.x-r,state.y+d),-4);
      extend(pixel(state.x+r,state.y+d),4);
    }
  }
  for(let pass=0;pass<2;pass++) {
    const dx=pass?4:-4, dz=pass?row:-row;
    for(let j=0;j<wet.length;j++) {
      const k=wet[pass?wet.length-j-1:j]+3;
      data[k]=Math.min(data[k],data[k+dx]+31,data[k+dz]+31,
        data[k+dz+dx]+44,data[k+dz-dx]+44);
    }
  }
  // The coverage kernel reads one cell past the last rendered vertex.
  wet.push(...fringe);
  mapCurrents(wet,data,route,row);
  for(const o of state.objects||[]) {
    // Sheltered floor next to rock faces gets little reflected light.
    // Reuse a free channel of the terrain mask. No per-frame raycasts.
    if(state.dungeon&&!o.z&&o.solid&&o.h>=4&&!o.actor&&!o.movable){
      const left=o.x-o.w+1,top=o.y-o.d+1;
      for(let x=left-1;x<=o.x+1;x++)for(let y=top-1;y<=o.y+1;y++){
        const i=pixel(x,y)+2;
        const d=Math.max(0,left-x,x-o.x)+Math.max(0,top-y,y-o.y);
        dry[i]=Math.max(dry[i],[255,65,20][d]);
      }
    }
    if(!o.z&&(o.shape===669||o.shape===817||o.shape===331||o.shape===320)){
      const x=o.x-(o.w-1)*.5,y=o.y-(o.d-1)*.5;
      const radius=o.shape===331?1.2:o.shape===669?1.8:2.2;
      for(let px=Math.floor(x)-2;px<=x+2;px++)for(let py=Math.floor(y)-2;py<=y+2;py++){
        const k=pixel(px,py)+1,falloff=Math.max(0,1-((px-x)**2+(py-y)**2)/(radius*radius));
        dry[k]=Math.max(dry[k],255*falloff*falloff);
      }
    }
    // Shape 306 is named "evergreen". As in trees.js, its south-east
    // anchor is one tile away from the centre of the actual trunk.
    if(o.shape===306&&!o.z&&!state.dungeon){
      conifers=true;
      const x=o.x-1,y=o.y-1;
      for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
        const f=1-(i*i+j*j)/30;
        if(f<=0)continue;
        const k=pixel(x+i,y+j)>>2;
        pines[k]=Math.min(255,pines[k]+Math.round(255*f*f));
      }
      continue;
    }
    if(o.shape===826||o.z||!/tree|stump/i.test(o.name))continue;
    const x=o.x-(o.w-1)*.5, y=o.y-(o.d-1)*.5;
    const strength=/stump|fallen/i.test(o.name)?.66:1;
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
      const px=Math.floor(x)+i, py=Math.floor(y)+j;
      const r=(px-x)**2+(py-y)**2;
      if(r>16)continue;
      const k=pixel(px,py);
      zone[k]=Math.min(255,zone[k]+255*strength*(1-r/16)**2);
    }
  }
  if(conifers){
    // Leave a clear margin next to built surfaces, village ladders,
    // platforms and objects that must remain visible on the ground.
    function clearance(x,z,w=1,d=1){
      for(let y=z-d;y<=z+1;y++){
        const k=pixel(x-w,y)>>2;
        if(k>=0)pines.fill(0,k,k+w+2);
      }
    }
    for(const o of state.objects){
      if(o.actor||!(o.building||o.roof||o.door||o.shape===826||o.shape===816||
          o.shape===705||o.shape===714||!o.z&&(o.movable||o.body||o.container)))continue;
      clearance(o.x,o.y,o.w,o.d);
    }
    for(const {x,y,shape} of state.terrain){
      const kind=under(x,y);
      // Shape 149 is forest soil. Higher RLE objects can replace a
      // ground tile, in which case under() supplied its substrate.
      const natural=kind==='grass'||kind==='scrub'||(kind==='dirt'&&shape>=149);
      if(kind==='rock')pines[pixel(x,y)>>2]=0;
      else if(!natural||roads.has(key(x,y)))clearance(x,y);
    }
    for(const {x,y} of state.terrain){
      const i=pixel(x,y);
      zone[i]=Math.max(zone[i],pines[i>>2]);
    }
  }
  return {pixel,pines,water:data,zone,soil:dry,publish(){
    underground.value=!!state.dungeon;
    origin.set(left-.5,top-.5);
    borders.image.data.set(data);zones.image.data.set(zone);
    routes.image.data.set(route);sand.image.data.set(dry);
    borders.needsUpdate=zones.needsUpdate=routes.needsUpdate=sand.needsUpdate=true;
    spareMasks=masks;
  }};
}
function verge(shader,street) {
  // The meadow already samples this field in landscape(). Share the
  // coordinates and frequencies so neither side betrays the tile edge.
  if(street)shader.uniforms.waves={value:sea};
  Object.assign(shader.uniforms,{
    groundIndex:{value:borders},corner:{value:origin},heightMap:{value:stoneRelief},
    adjacent:{value:texture(street?'grass-color':'street-color',true)},
    soil:{value:texture('earth-color',true)}
  });
  shader.fragmentShader=`
    uniform sampler2D groundIndex,adjacent,soil,heightMap;
    ${street?'uniform sampler2D waves;':''}
    uniform vec2 corner;
  `+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 world=vMapUv*span;
    vec2 mask=texture2D(groundIndex,(world*vec2(1.,-1.)-corner)/${extent}.).rg;
    ${street?`
    float detail=texture2D(waves,world*.087).b;
    float grit=texture2D(waves,world*.51).b;
    float streetHeight=texture2D(heightMap,vMapUv).r;
    // Soil and lichen settle in the recessed joints. Leave the raised,
    // traffic-polished crowns visible through the broken patches.
    float joints=1.-smoothstep(.27,.54,streetHeight);
    float stain=smoothstep(.4,.74,detail+.72*(grit-.5));
    diffuseColor.rgb*=mix(vec3(.91,.86,.79),vec3(1.08,1.06,1.05),detail);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.65,.36),stain*joints);
    `:''}
    float edge=${street?'mask.g':'mask.r'};
    if(edge>.002){
      vec3 dust=texture2D(soil,world/1.8).rgb;
      float stone=${street?'streetHeight':'texture2D(heightMap,world/3.8).r'};
      float noise=.91*(detail-.5)+.58*(grit-.5)+.77*(dust.r-.21);
      float wear=mask.r+(stone-.58)*.86+noise;
      float cover=smoothstep(.41,.6,wear);
      vec3 neighbor=texture2D(adjacent,world/${street?'5.':'3.8'}).rgb;
      vec3 lawn=${street?'neighbor*vec3(.77,.99,.54)':'diffuseColor.rgb'};
      vec3 base=mix(lawn,${street?'diffuseColor.rgb':'neighbor'},cover);
      float packed=1.-smoothstep(.04,.54,abs(wear-.51));
      vec3 bank=dust*vec3(.39,.315,.235);
      float roots=smoothstep(.35,.75,detail-.46*(stone-.6)+.47*(grit-.5));
      bank=mix(bank,lawn*vec3(.55,.63,.43),roots*.62);
      // Fade before the last filtered texel, even in the deepest cracks.
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(base,bank,packed*.91),
        smoothstep(.002,.21,edge));
    }
  `);
}
// Seamless, directional capillary waves. Store slopes, crest height and
// whitewater grain together so every scale shares the same moving field.
function seaTexture(){
  const n=256,rnd=seed(8,91),field=new Float32Array(n*n);
  const data=new Uint8Array(4*n*n);
  for(let period=64;period>=2;period/=2){
    const dim=n/period,noise=Float32Array.from({length:dim*dim},()=>rnd()-.5);
    const at=(x,y)=>noise[(y%dim)*dim+x%dim];
    const blend=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x/period,v=y/period,i=u|0,j=v|0;
      const a=blend(at(i,j),at(i+1,j),u-i),b=blend(at(i,j+1),at(i+1,j+1),u-i);
      field[y*n+x]+=blend(a,b,v-j)*period**.88;
    }
  }
  for(let i=0;i<n*n;i++){
    const x=i%256,y=i-x;
    const dx=field[y+(x+1)%n]-field[y+(x+n-1)%n];
    const dy=field[(i+n)%field.length]-field[(i+field.length-n)%field.length];
    data.set([128+26*dx,128+26*dy,128+field[i]*3.5,rnd()*255],4*i);
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}
const sea=seaTexture();
export {sea as terrainNoise};
// The original ford spans a 16-tile map chunk. Its two water-filled
// wheel ruts run east-west, with gravel showing through between them.
const fordSurface=`
  vec2 crossing=mod(p*vec2(1.,-1.)+.5,16.)-8.;
  float rut=1.-smoothstep(.1,.52,abs(abs(crossing.y+.63*(detail-.5))-1.35)+.4*(grit-.5));
  float banks=smoothstep(2.3,5.1,abs(crossing.x)+irregular);
  float shallows=1.-smoothstep(1.8,5.4,abs(crossing.y)+irregular*1.62);
  float wet=clamp(.65-.47*banks+.41*rut+.83*irregular,0.,1.);
  vec2 bedUV=p+.44*wet*ripple;
  vec3 silt=texture2D(dune,bedUV/4.7).rgb*vec3(.37,.26,.16);
  vec3 gritBed=texture2D(seabed,bedUV/1.08).rgb*vec3(.6,.48,.33);
  vec3 floorColor=mix(silt,gritBed,(1.-banks)*(.42+.54*grit));
  floorColor*=.69+.39*detail+.58*wet*(first.b-second.b);
  water=mix(water,floorColor,shallows*(1.-.46*wet));
  froth*=1.-.91*shallows;
  gloss*=1.-shallows*(1.-wet)*.53;
  vec3 rock=texture2D(fordRocks,(crossing+8.+.18*ripple)/16.).rgb;
  float eddy=rock.g+.47*rock.b;
  float swirl=smoothstep(.19,.73,third.b+.43*(first.b-.5)+.31*(third.a-.5));
  water*=1.-.72*rock.r;
  gloss*=1.-.68*rock.r;
  froth+=wet*eddy*(.008+.35*swirl)*(.2+.92*speckle);
  ripple+=eddy*(third.rg-.5)*.82;
  for(int i=0;i<3;i++){
    float age=clock-fordSteps[i].z;
    if(age>.0&&age<1.25){
      vec2 offset=p-fordSteps[i].xy+vec2(.0,.17)*age;
      float radius=length(offset);
      float ring=radius-sqrt(age)*.81+.11*(third.b-.5);
      float energy=(1.-smoothstep(.015,.22,abs(ring)))*(1.-age*.8);
      ripple+=offset/max(.02,radius)*sin(42.*ring)*.33*energy;
      froth+=.28*energy*speckle;
    }
  }
`;
// The shoulders of the road receive more gravel and the wheel grooves
// collect rain. Tilt the ground normal at each lip without displacing
// the walkable plane or the feet of characters standing on it.
const cartTrack=`
  vec4 strip=texture2D(routeMap,grid);
  if(strip.b>.01&&mask4.b<.02){
    vec2 across=(strip.rg*255.-128.)*.05;
    vec2 noise=texture2D(waves,p*.19).rg-.5;
    across+=vec2(detail-.5,grit-.5)*.21;
    float lateral=length(across);
    float roughEdge=2.12*irregular+1.37*noise.x;
    float halfWidth=strip.a*3.;
    float verge=lateral-halfWidth+roughEdge;
    float road=1.-smoothstep(-.51,.39,verge);
    float bank=1.-smoothstep(.05,.83,abs(verge+.27));
    float line=lateral-1.04+.26*noise.y+.25*(grit-.5);
    float lip=abs(line);
    float weathered=clamp(.63+1.83*irregular+1.4*noise.y,.10,1.);
    float groove=(1.-smoothstep(.04,.33,lip))*weathered;
    float raised=(1.-smoothstep(.03,.22,abs(lip-.31)))*weathered;
    vec3 shale=texture2D(seabed,mat2(.71,.32,-.32,.71)*p).rgb;
    vec3 fines=texture2D(dune,mat2(.49,.38,-.38,.49)*p).rgb;
    vec3 bed=mix(mud,fines*vec3(.37,.31,.24),.45)*vec3(.82,1.,1.22);
    float chips=clamp(.16+bank*.53+raised*.55+irregular-.43*groove,.02,.83);
    bed=mix(bed,shale*vec3(.82,.67,.49),chips);
    float crown=(1.-smoothstep(.12,.88,lateral+irregular*1.64))*
      smoothstep(.31,.66,detail+.81*noise.x);
    bed=mix(bed,field*vec3(.77,.91,.53),.88*crown);
    bed*=.92+.19*grit+.16*raised-.38*groove;
    ${chalkRoad}
    grooveDepth=strip.b*road*groove;
    rutSlope=strip.b*road*across/max(.01,lateral)*line*
      (1.-smoothstep(.1,.34,lip))*weathered*1.68;
    vec3 shoulder=mix(field,woodland*vec3(.67,.92,.58),.23+.53*detail);
    vec3 worn=mix(shoulder,bed,road);
    float strength=strip.b*(1.-smoothstep(.18,.93,verge))*(1.-litter*.62);
    mixSoil=mix(mixSoil,worn,strength);
  }
`;
// Wind carves ripples on the exposed faces of long drifts. Reuse the
// seamless wave field for the eroded margins and remove high frequencies
// as soon as they run under a pixel. The actual walkable plane stays level.
const drifts=`
  vec2 basin=texture2D(sandMap,grid).rg;
  // End the extra drift shading before the shared sand/road blend.
  basin.x=smoothstep(.5,.99,basin.x);
  if(basin.x>.01){
    vec2 w=mat2(.77,-.638,.638,.77)*p;
    vec4 drift=texture2D(waves,w*vec2(.013,.024));
    float curl=texture2D(waves,w*vec2(.042,.094)).b;
    float lens=.5+.5*sin(w.x*.87+curl*4.8+drift.b*7.);
    float fine=texture2D(waves,p*.935).a;
    float exposure=smoothstep(.19,.72,.49*drift.b+.34*lens+.48*detail-.24*grit);
    float ripplePhase=15.8*w.x+11.4*curl+6.9*detail+.76*grit+1.74*sin(w.y*1.8+.71*w.x);
    float rippleFade=(1.-smoothstep(.72,2.87,fwidth(ripplePhase)))*exposure;
    float wind=sin(ripplePhase)+.28*sin(ripplePhase*2.);
    vec3 rust=mix(vec3(.65,.34,.18),vec3(1.22,1.12,.94),smoothstep(.14,.76,
      .68*drift.b+.48*curl+.26*lens+.21*detail-.24));
    vec3 crust=(earth*.46+vec3(.231,.169,.115))*vec3(1.54,1.334,1.12)*rust;
    crust*=.82+.36*grit+.28*(fine-.5)+.124*wind*rippleFade;
    crust*=1.-basin.y*(.57+.21*grit);
    sandColor=mix(sandColor,crust,basin.x);
    rutSlope+=basin.x*(vec2(.77,-.638)*rippleFade*.172*
      (cos(ripplePhase)+.56*cos(2.*ripplePhase))+.25*(drift.rg-.5));
  }
`;
function landscape(shader,kind,wet){
  const road=['dirt','grass','scrub'].includes(kind);
  Object.assign(shader.uniforms,{
    atlas:{value:borders},zoneMap:{value:zones},routeMap:{value:routes},gridOrigin:{value:origin},
    sandMap:{value:sand},underground,magincia:maginciaCoast,
    waves:{value:sea},...waterUniforms,vessel,wakePower,fordRocks,
    forest:{value:texture('scrub-color',true)},dune:{value:texture('earth-color',true)},
    seabed:{value:texture('rock-color',true)},sward:{value:texture('grass-color',true)}
  });
  shader.fragmentShader=`
    uniform sampler2D atlas,zoneMap,waves,forest,dune,seabed,sward;
    uniform sampler2D routeMap;
    ${road||kind==='sand'?'uniform bool magincia;':''}
    ${kind==='sand'||kind==='rock'?'uniform sampler2D sandMap; uniform bool underground;':''}
    ${kind==='ford'?'uniform sampler2D fordRocks; uniform vec3 fordSteps[3];':''}
    ${wet?'varying vec2 longSlope;':''}
    uniform vec2 gridOrigin;
    uniform float wakePower;
    uniform vec4 vessel;
    ${waterSlopes}
    ${coastalWaves}
  `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 p=vMapUv*span;
    const float gridUnit=1./${extent}.;
    vec2 grid=(p*vec2(1.,-1.)-gridOrigin)*gridUnit;
    vec4 mask4=texture2D(atlas,grid);
    float detail=texture2D(waves,p*.087).b;
    float grit=texture2D(waves,p*.51).b;
    float irregular=(detail-.5)*.72+(grit-.5)*.32;
    vec2 wildGrid=grid+vec2(irregular,grit-.5)*.0021;
    vec4 region=texture2D(zoneMap,wildGrid);
    float phase=sin(clock*1.57+detail*6.+p.x*.57+p.y*.36);
    float tidal=.0;
    float beach=0.,froth=0.,damp=0.,sheen=0.;
    float gloss=1.;
    vec2 rutSlope=vec2(0.);
    float grooveDepth=0.;
    vec3 water=vec3(0.);
    vec4 first=vec4(0.);
    vec2 ripple=vec2(0.);
    if(mask4.b>.001){
      float marsh=smoothstep(.07,.92,region.b);
      vec2 current=clamp(texture2D(routeMap,grid).rg/max(.2,mask4.b),0.,1.);
      float ocean=current.r;
      first=texture2D(spectrum,p*.042+clock*vec2(.013,-.065));
      vec4 second=texture2D(spectrum,mat2(.76,.65,-.65,.76)*p*.076+clock*vec2(-.018,.081));
      vec4 third=texture2D(waves,p*.45+clock*vec2(-.049,.11));
      vec2 swell=(first.rg-.5)*vec2(.18,.385)+mat2(.76,-.65,.65,.76)*(second.rg-.5)*.21;
      vec2 flow=mix((texture2D(spectrum,p.yx*.21+clock*vec2(.024,-.163)).gr-.5)*vec2(.24,.09),
                    (texture2D(spectrum,p*.21+clock*vec2(.018,.143)).rg-.5)*vec2(.09,.24),current.g);
      ripple=capillaries(p)+mix(flow,swell,ocean)*(1.+.74*rainfall);
      ${wet?'ripple+=longSlope;':''}
      if(rainfall>.1){
        vec2 cell=p*2.74;
        vec2 cellUV=(floor(cell)+.5)/256.;
        vec2 drop=vec2(texture2D(spectrum,cellUV).b,texture2D(waves,cellUV).a);
        vec2 delta=fract(cell)-.5+(drop-.5)*.38;
        float radius=length(delta);
        float age=fract(clock*1.75+drop.y);
        float ring=radius-age*.33;
        ripple+=delta/max(.01,radius)*sin(ring*94.)*(1.-smoothstep(.01,.104,abs(ring)))
          *smoothstep(.02,.16,age)*(1.-age)*.21;
      }
      ripple*=(1.-.68*marsh);
      // Storms push the swash farther up the beach. Quiet rivers have
      // broken eddies and wet silt along their margins instead of surf.
      float tide=mask4.b+irregular*.63+phase*mix(.022,.089+.045*rainfall,ocean)+.16*(third.b-.5);
      float coast=smoothstep(.35,.92,ocean)*(1.-smoothstep(.54,.83,mask4.a))*(1.-marsh);
      float shore=0.;
      if(coast>.001){
        shore=shorelinePhase(p);
        tide+=coast*((.182+.063*rainfall)*cos(shore-.72)-.056*phase);
      }
      damp=smoothstep(.052,.36,mask4.b+.31*irregular)*smoothstep(.0,.17,mask4.b);
      beach=smoothstep(.33,.48,tide)*damp;
      tidal=ocean;
      float depth=max(0.,mask4.a+.083*(detail-.5)+.046*(second.b-.5));
      float deep=smoothstep(.0,mix(.48,.92,ocean),depth);
      vec2 uv=p+ripple*(.22+.85*depth);
      vec3 gravel=texture2D(seabed,uv*.68).rgb;
      vec3 sand=texture2D(dune,uv*.37).rgb;
      vec3 bed=mix(gravel*vec3(.46,.39,.24),sand*vec3(.76,.64,.39),ocean);
      vec3 shoal=mix(vec3(.03,.109,.073),vec3(.018,.166,.146),ocean);
      vec3 depths=mix(vec3(.01,.045,.043),vec3(.003,.022,.045),ocean);
      float light=.83+.47*(first.b-.36)+.27*(second.b-.5);
      vec3 under=mix(shoal,depths,deep);
      under=mix(under,vec3(.046,.062,.019),marsh);
      vec3 attenuation=exp(-depth*mix(vec3(12.,6.,6.8),vec3(9.,4.7,4.5),ocean));
      float caustic=1.-smoothstep(.012,.091,abs(.51-first.b*.49-second.b*.51));
      water=mix(under,bed,attenuation)*light*(1.+.38*caustic*(1.-deep));
      float edge=tide-.45;
      float bubbles=smoothstep(.31,.78,grit+.74*(third.b-.5)+.43*(third.a-.5));
      vec2 foamUV=p*1.94+.52*third.rg+.26*(first.rg+second.rg);
      float lace=texture2D(waves,foamUV+clock*vec2(.06,.12)).b;
      float speckle=smoothstep(.27,.71,lace+.49*(third.a-.5));
      float surf=(1.-smoothstep(.008,.036+.10*ocean,abs(edge)))*(.11+.89*bubbles);
      float wash=smoothstep(.42,.56,tide)*(1.-smoothstep(.57,.92,tide))
                 *smoothstep(.42,.79,third.b+.56*(grit-.5)+.48*(first.b-.5));
      float crest=smoothstep(.81,.99,first.b*.6+second.b*.4)*(.1+.65*rainfall);
      froth=(surf*(.14+.86*ocean)+ocean*(wash*.69+crest))*(1.-.9*marsh)*(.2+1.2*speckle);
      gloss=1.-.64*marsh;
      ${coastalSurf}
      if(wakePower>.01) {
        // Split the water at the bow, then let broken crests fan out
        // past the stern. Reuse the wave field for drifting foam.
        vec2 offset=p-vessel.xy;
        float aft=11.-dot(offset,vessel.zw);
        float side=abs(dot(offset,vec2(vessel.w,-vessel.z)));
        float swell=.42*phase+.43*(second.b+third.b-1.);
        float edge=side-2.82-.34*aft+swell;
        float line=1.-smoothstep(.12,.92+max(0.,aft)*.022,abs(edge));
        float spray=1.-smoothstep(.1,1.1,abs(side-3.05-.45*swell));
        float wash=(1.-smoothstep(1.1,3.73+.08*aft,side))*smoothstep(20.,24.,aft);
        float grain=smoothstep(.31,.79,.44*third.b+.27*second.b+.29*grit);
        float trail=max(line,max(.73*wash,spray*(1.-smoothstep(17.,25.,aft))));
        float wake=wakePower*smoothstep(-1.,1.,aft)*(1.-smoothstep(14.,39.,aft));
        froth=max(froth,trail*wake*(.14+.86*grain)*beach*(.33+1.14*speckle));
        ripple+=vec2(-vessel.w,vessel.z)*.15*wake*line*sin(edge*4.);
      }
      ${kind==='ford'?fordSurface:''}
    }
    ${wet?`diffuseColor.rgb=texture2D(dune,p/3.).rgb;`:`
      vec3 woodland=texture2D(forest,p/3.1).rgb;
      vec3 earth=texture2D(dune,p/3.).rgb;
      vec3 sandColor=(earth*.59+vec3(.16,.128,.091))*vec3(1.56,1.26,.96);
      float ridges=sin(dot(p,vec2(13.,25.))+detail*6.+grit);
      sandColor*=.91+.18*grit+.057*ridges;
      ${kind==='sand'?drifts:''}
      ${kind==='sand'?maginciaSand:''}
      // Resolve the same continuous material mix on *both* sides of a
      // natural border. Retain authored paving, thresholds and streets.
      if(mask4.r<.003){
        float turf=texture2D(atlas,wildGrid).g;
        float wild=turf+region.g+region.b+region.a;
        vec3 field=texture2D(sward,p/5.).rgb*vec3(.78,1.03,.53);
        field*=mix(vec3(.79,.88,.86),vec3(1.03,1.03,.88),smoothstep(.22,.79,detail));
        vec3 mud=texture2D(dune,p/4.7).rgb*vec3(.407,.27,.168);
        vec3 mixSoil=mix(mud,woodland*vec3(.76,.94,.75),smoothstep(.05,.89,region.b+irregular));
        mixSoil=mix(mixSoil,field,smoothstep(.05,.88,turf+irregular*.81));
        mixSoil=mix(mixSoil,sandColor,smoothstep(.05,.9,region.g+irregular*.57));
        float litter=smoothstep(.09,.81,region.r+.23*irregular);
        // Patchy moss around the edges gives way to dark needle beds
        // near the bole. Both colours use the existing ground samples.
        float moss=smoothstep(.32,.71,detail+.53*(grit-.5)-.19*region.r);
        vec3 duff=mix(woodland*vec3(.94,.82,.58),field*vec3(.61,.81,.58),moss*.79);
        // On wooded soil break up the brown ground between the trunks.
        // Use the same grain on both sides of the dirt/scrub transition.
        float velvet=smoothstep(.31,.64,detail+.63*(grit-.5)+.08*region.r);
        vec3 mossBed=mix(woodland*vec3(.45,.62,.23),field*vec3(.47,.76,.29),grit);
        duff=mix(duff,mossBed,velvet*(region.a+region.b)*.94);
        mixSoil=mix(mixSoil,duff,litter*.94);
        mixSoil*=1.-litter*(.24+.24*region.r-.17*irregular);
        ${road?gateWear+cartTrack:''}
        diffuseColor.rgb=mix(diffuseColor.rgb,mixSoil,smoothstep(.0,.37,wild));
      }
      diffuseColor.rgb*=.84+.32*detail;
      ${kind==='rock'||kind==='dirt'?slateFan:''}
      ${kind==='rock'?`
      ${skaraAsh}
      // Water collects in shallow hollows in the cave floor. The
      // fractured edges follow the rock, not the individual floor tiles.
      if(underground){
        float shelter=texture2D(sandMap,wildGrid).b;
        vec2 layer=mat2(.72,.69,-.69,.72)*p;
        float fissure=texture2D(waves,layer*vec2(.31,.071)).b;
        float fleck=texture2D(waves,p*1.28).b;
        float basin=.6*detail+.34*fissure+.12*grit+.065*fleck;
        float dampStone=smoothstep(.57,.69,basin);
        float wetStone=smoothstep(.666,.736,basin);
        vec3 sediment=texture2D(map,layer*.14).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb*1.64,sediment*vec3(.56,.54,.52),
          .4*smoothstep(.19,.81,fissure));
        diffuseColor.rgb*=1.-.85*smoothstep(.03,.76,shelter);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.59,.64),dampStone);
        sheen=max(sheen,.81*wetStone+.13*dampStone);
      }
      `:''}
    `}
    if(damp>.001){
      vec3 bank=texture2D(dune,p/3.).rgb*mix(vec3(.166,.111,.071),vec3(.53,.42,.31),tidal);
      diffuseColor.rgb=mix(diffuseColor.rgb,bank,damp);
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,water,beach);
    froth=clamp(froth,0.,1.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.86,.85),froth*.88);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.45,damp);
    roughnessFactor=mix(roughnessFactor,.154,sheen);
    roughnessFactor=mix(roughnessFactor,.127+.5*froth+.26*(1.-gloss),beach);
    roughnessFactor=mix(roughnessFactor,.34,rainfall*.58*damp);
  `);
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal-mat3(viewMatrix)*vec3(rutSlope.x,0.,rutSlope.y));
      normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),sheen*.85));
      normal=normalize(mix(normal,mat3(viewMatrix)*vec3(ripple.x,1.,-ripple.y),beach));
    `)
    .replace('#include <opaque_fragment>',`
      float film=(1.-clamp(froth,0.,1.))*min(1.,beach+.37*sheen)*gloss;
      float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float fresnel=pow(1.-facing,4.);
      ${kind==='rock'?'if(underground)outgoingLight+=vec3(.016,.03,.038)*sheen*(.055+fresnel);':''}
      #ifdef USE_FOG
        vec3 skyLight=fogColor*mix(vec3(.57,.67,.72),vec3(.19,.42,.62),facing);
        outgoingLight-=reflectedLight.indirectSpecular*rainfall*film*.9;
        outgoingLight=mix(outgoingLight,skyLight,(.03+.53*fresnel)*film);
      #endif
      #include <opaque_fragment>
      // The compact renderer draws straight to the canvas. The negative
      // mask is only meaningful to the floating-point reflection pass.
      #ifndef DIRECT_TERRAIN
        if(film>.035)gl_FragColor.a=-film*(.13+.65*fresnel);
      #endif
    `);
  // Grass blends both with lanes and the wild verge. Reuse the same
  // samplers across the two passes to fit 16-unit WebGL2 implementations.
  if(kind==='grass')shader.fragmentShader=shader.fragmentShader
    .replace('atlas,zoneMap,waves,forest,dune,seabed,sward','zoneMap,waves,forest,seabed')
    .replaceAll('texture2D(atlas,','texture2D(groundIndex,')
    .replaceAll('texture2D(sward,','texture2D(map,')
    .replaceAll('texture2D(dune,','texture2D(soil,');
}
const groundTypes={
  cobbles:['street',3.8,0xffffff], floor:['paving',2.8,0xcec9c4],
  planks:['planks',3.3,0xe3bf93],rock:['rock',3,0x978e82],
  grass:['grass',5,0xecffc8],scrub:['scrub',3.1,0xbace96],
  dirt:['earth',4.7,0xac8e72],sand:['earth',3,0xfff9ee],
  water:['rock',9,0x4a92aa],marsh:['rock',6,0x627749],
  void:['rock',5,0x241827],rug:['planks',2.6,0xa93b3d]
};
function material(kind,relief,compact){
  const key=kind+Number(relief)+(compact?'-direct':'');
  if(finishes.has(key))return finishes.get(key);
  const [id,span,color]=groundTypes[kind==='ford'?'dirt':kind];
  const wet=kind==='water'||kind==='marsh', arm=texture(id+'-arm');
  const finish=new T.MeshStandardMaterial({map:texture(id+'-color',true),normalMap:texture(id+'-normal'),
    color,roughnessMap:arm,aoMap:id==='street'?null:arm,aoMapIntensity:.65,roughness:wet?.22:1,
    metalness:0,normalScale:new T.Vector2(1.25,1.25)});
  if(relief) {
    finish.displacementMap=stoneRelief;finish.displacementScale=.052;finish.displacementBias=-.031;
  }
  if(wet)finish.aoMapIntensity=.15;
  if(kind==='sand')finish.normalScale.set(.42,.42);
  if(compact)finish.defines.DIRECT_TERRAIN=1;
  // Project each surface continuously across instanced tiles. Texture
  // coordinates are generated once per vertex from the map's world grid.
  finish.customProgramCacheKey=()=>kind;
  finish.onBeforeCompile=shader=>{
    shader.fragmentShader='uniform float span;\n'+shader.fragmentShader;
    if(kind==='cobbles'||kind==='grass')verge(shader,kind==='cobbles');
    if(wet||['grass','sand','scrub','dirt','rock','ford'].includes(kind))landscape(shader,kind,wet);
    puddles(shader,kind,sea,waterUniforms);
    shader.uniforms.span={value:span};
    shader.vertexShader='uniform float span;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      vec2 terrainUv=(position.xz+instanceMatrix[3].xz)*vec2(1.,-1.)/span;
      vMapUv=terrainUv;
      vNormalMapUv=(normalMapTransform*vec3(terrainUv,1.)).xy;
      vRoughnessMapUv=terrainUv;
      #ifdef USE_AOMAP
        vAoMapUv=terrainUv;
      #endif
      #ifdef USE_DISPLACEMENTMAP
        vDisplacementMapUv=terrainUv;
      #endif
    `);
    // Lower the relief to meet the flat turf at the shared vertices.
    // Otherwise, looking down the bank exposes a ruler-straight crack.
    if(relief){
      shader.uniforms.groundFocus=groundFocus;
      shader.vertexShader=`
        uniform sampler2D groundIndex;
        uniform vec2 corner,groundFocus;
      `+shader.vertexShader.replace('#include <displacementmap_vertex>',`
        #include <displacementmap_vertex>
        vec2 pavingUv=(position.xz+instanceMatrix[3].xz-corner)/${extent}.;
        transformed.y*=smoothstep(.76,.96,texture2D(groundIndex,pavingUv).r);
        // Neighbouring tiles share edge vertices. Evaluate each vertex in
        // world space so the relief meets the flat mesh without a crack.
        transformed.y*=1.-smoothstep(7.,11.,distance(position.xz+instanceMatrix[3].xz,groundFocus));
      `);
    }
    if(wet)shader.vertexShader=`
      uniform sampler2D atlas,routeMap,zoneMap;
      uniform vec2 gridOrigin;
      uniform float clock,rainfall;
      varying vec2 longSlope;
      ${coastalWaves}
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      // The bed immediately below the surface limits the trough depth.
      // Keep all the shore and walkable ford vertices at zero lift.
      vec2 p=terrainUv*span;
      vec2 waterGrid=(p*vec2(1.,-1.)-gridOrigin)/${extent}.;
      vec4 wet=texture2D(atlas,waterGrid);
      ${kind==='water'?coastalLift:''}
      float fetch=smoothstep(.38,.93,wet.a)*smoothstep(.96,1.,wet.b);
      float a=dot(p,vec2(.74,1.07))-clock*3.42;
      float b=dot(p,vec2(-.56,1.63))-clock*4.11;
      float height=.061*sin(a)+.032*sin(b);
      float amplitude=fetch*(1.+.78*rainfall);
      transformed.y+=amplitude*(height+.093)-.027*fetch;
      longSlope=-amplitude*(vec2(.74,1.07)*.061*cos(a)+vec2(-.56,1.63)*.032*cos(b));
    `);
  };
  finishes.set(key,finish);return finish;
}

export function animateWater(t,raining,state,hull,foot) {
  groundFocus.value.set(foot?.x??state.x,foot?.z??state.y);
  const inside=state.sky?.inside??Number(!!state.inside);
  const fog=state.sky?.fog??Number(!!state.fog||state.weather===4);
  reflectionEnabled.value=state.dungeon||state.wizardEye?0:(1-inside)*(1-fog);
  if(previousStep?.x!==state.x||previousStep?.y!==state.y){
    if(previousStep&&!state.z&&!state.ship&&!state.jump&&!state.wizardEye&&
       Math.hypot(state.x-previousStep.x,state.y-previousStep.y)<1.5){
      fordSteps.value[stepIndex++%3].set(state.x,-state.y,t+.075);
    }
    previousStep={x:state.x,y:state.y};
  }
  wakePower.value=hull?.wake??0;
  if(hull)vessel.value.set(hull.x,-hull.z,Math.sin(hull.bearing),Math.cos(hull.bearing));
  rainfall.value=state.dungeon?0:T.MathUtils.clamp(Number(raining)||0,0,1);
  wetness.value=state.dungeon?0:T.MathUtils.clamp(state.wetness??rainfall.value,0,1);
  windStrength.value=1+.84*rainfall.value;
  clock.value=t;
  animateWilds(t,rainfall.value,state);
}

const riverStone=new T.DodecahedronGeometry(.5,1);
const riverFinish=new T.MeshStandardMaterial({roughness:.51,map:texture('rock-color',true),
  normalMap:texture('rock-normal'),normalScale:new T.Vector2(.61,.61)});
function dressFords(out,terrain,tiles,compact) {
  // Individual ford tiles also occur as shoreline decoration. Check the
  // four center tiles before drawing a crossing, and respect blocked water.
  const parts=new Map(),stones=[];
  for(const {x,y,shape,water} of terrain){
    if(water||!fordShapes.has(shape))continue;
    const chunk=key(x>>4,y>>4);
    if(!parts.has(chunk))parts.set(chunk,new Map());
    parts.get(chunk).set((x&15)+(y&15)*16,{x,y,shape});
  }
  for(const group of parts.values()){
    const shape=(x,y)=>group.get(x+y*16)?.shape;
    if(shape(7,7)!==14||shape(8,7)!==15||shape(7,8)!==112||shape(8,8)!==84)continue;
    for(const {x,y} of group.values()){
      tiles.set(key(x,y),'ford');
      const rnd=seed(x,y),bank=Math.abs((x&15)-7.5),row=Math.abs((y&15)-7.5);
      if(bank>5||row>4||row===1.5||rnd()<.14)continue;
      const cx=x+.84*rnd()-.42,cz=y+.84*rnd()-.42;
      const count=Math.ceil((compact?6:13)*rnd());
      for(let i=0;i<count;i++){
        const size=i===0?.23+.41*rnd():.04+.19*rnd()**2;
        const a=rnd()*Math.PI*2,d=i?.19+.46*rnd():0;
        stones.push({x:cx+Math.cos(a)*d,z:cz+Math.sin(a)*d,size,yaw:rnd()*Math.PI,
          color:[0xbda28b,0xdcc8af,0xece5d5,0xedddd1,0x9b9a8c][Math.floor(rnd()*5)]});
      }
    }
  }
  if(parts.size)rippleStones(stones);
  if(!stones.length)return;
  const mesh=new T.InstancedMesh(riverStone,riverFinish,stones.length);
  const instance=new T.Object3D();
  stones.forEach(({x,z,yaw,size,color},i)=>{
    instance.position.set(x,-.018*size,z);
    instance.rotation.y=yaw;
    instance.scale.set(size,(.32+.11*Math.cos(yaw))*size,size*.72);
    instance.updateMatrix();
    mesh.setMatrixAt(i,instance.matrix);
    mesh.setColorAt(i,new T.Color(color));
  });
  mesh.castShadow=mesh.receiveShadow=true;
  out.add(mesh);
}
function batch() {return {p:[],uv:[],n:[],c:[],i:[]};}
// A clump shares a single mesh, with individually tapered, bent blades
// and a vertical gradient for the light reaching the roots.
function grassMaterial(from,to){
  const grass=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  grass.customProgramCacheKey=()=>`grass-${from}-${to}`;
  grass.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;
    shader.uniforms.windStrength=windStrength;
    shader.vertexShader='uniform float clock,windStrength;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 at=instanceMatrix[3].xyz;
      float gust=sin(dot(at.xz,vec2(.89,.39))+clock*1.78);
      float bend=position.y*position.y*(.21*gust+.09*cos(at.z*3.-clock*1.2));
      transformed+=transpose(mat3(instanceMatrix))*vec3(bend,0.,bend*.39)*windStrength;
    `);
    fadeDetail(shader,from,to);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;');
  };
  return grass;
}
const denseEnd=18,baseClumps=3;
const grass=grassMaterial(22,meadowEnd),denseGrass=grassMaterial(12,denseEnd),shortGrass=grassMaterial(12,16);
function clump(count) {
  const b=batch(),rnd=seed(31,89);
  for(let i=0;i<count;i++){
    const a=rnd()*6.28,x=Math.sin(a),z=Math.cos(a),h=.42+rnd()*.58;
    const lean=.07+rnd()*.54,offset=rnd()*.44,width=.012+rnd()*.024;
    const k=b.p.length/3;
    for(const [f,side] of [[0,-1],[0,1],[.6,-1],[.6,1],[1,0]]){
      const r=offset+f*f*lean,d=side*(1-.6*f)*width;
      b.p.push(r*x+d*z,h*f,r*z-d*x);b.n.push(x*.35,.94,z*.35);
      const l=.19+f*f*1.32;
      b.c.push(l*(.81+.3*rnd()),l,l*.75);
    }
    b.i.push(k,k+2,k+1,k+2,k+3,k+1,k+2,k+4,k+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
  g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
  g.setIndex(b.i);return g;
}
const patch=clump(19),sparse=clump(7);
const plane=new T.PlaneGeometry().rotateX(-Math.PI/2);
const waves=new T.PlaneGeometry(1,1,2,2).rotateX(-Math.PI/2);
const uneven=new T.PlaneGeometry(1,1,16,16).rotateX(-Math.PI/2);
// Convert the palette to linear colour once, instead of once per clump.
const [shade,straw,green,gold,hay,vergeGreen]=[0x4d793c,0xac994a,0x71913c,0xb5a451,0xaa9859,0x718738]
  .map(hex=>new T.Color(hex));
function meadow(x,z,kind,b,forest,rnd,compact,pine,thin) {
  const mass=1+.16*Math.cos(z*2.1)+.24*Math.sin(x*1.3+z*1.8);
  const count=(compact?5:kind==='scrub'?8:12)*mass*(1.-.63*forest)*(1-.68*pine);
  const zone=Math.sin(x*.53+z*.21)+.58*Math.cos(z*.71-x*.26);
  // The first clumps have identical positions, sizes and tints at both
  // ranges. Stop sampling the tile once the remaining ones are invisible.
  for(let i=0;i<count&&(!thin||i<baseClumps);i++){
    const px=x+rnd()-.5,pz=z+rnd()-.5,a=rnd()*Math.PI*2;
    const h=(.13+rnd()**2*.24)*mass*(1-.43*pine), w=.27+rnd()*.28;
    const tint=forest>.42?shade:zone<-.65?straw:rnd()<.84?green:gold;
    b.push({px,pz,a,h,w,tint,light:.81+rnd()*.64,dense:i>=baseClumps});
  }
}

// Each patch has its own bounds so turning away from a field skips its
// vertex work. Anchor the grid to the world through ground replacements.
const patchSide=10;
function plantGrass(patches,x,z,blades,cut,compact,distant){
  const u=Math.floor(x/patchSide),v=Math.floor(z/patchSide),id=key(u,v);
  let block=patches.get(id);
  if(!block){
    block={x:u*patchSide+(patchSide-1)/2,z:v*patchSide+(patchSide-1)/2,base:[],fill:[]};
    patches.set(id,block);
  }
  for(const b of blades){
    if(cut)b.h*=cut;
    if(compact||!b.dense)block.base.push(b);
    else if(!distant)block.fill.push(b);
  }
  blades.length=0;
}

function grassPatch(out,block,blades,finish,compact){
  const meadow=new T.InstancedMesh(compact?sparse:patch,finish,blades.length);
  meadow.name='Meadow grass';
  // Include the corners of the outer tiles and a tile of wind and lean.
  meadow.boundingSphere=new T.Sphere(new T.Vector3(block.x,0,block.z),patchSide*Math.SQRT1_2+1);
  const matrix=meadow.instanceMatrix.array,color=new T.Color();
  for(let i=0;i<blades.length;i++){
    // InstancedMesh initializes identity matrices. Grass only rotates
    // about Y, so fill its five scale/rotation terms and translation.
    const {px,pz,a,h,w,tint,light}=blades[i],j=i*16;
    const c=Math.cos(a)*w,s=Math.sin(a)*w;
    matrix[j]=matrix[j+10]=c;matrix[j+2]=-s;matrix[j+8]=s;
    matrix[j+5]=h;matrix[j+12]=px;matrix[j+13]=-.014;matrix[j+14]=pz;
    meadow.setColorAt(i,color.copy(tint).multiplyScalar(light));
  }
  meadow.receiveShadow=true;out.add(meadow);
  return meadow;
}

// A patch can be in the frustum but entirely past its fade. Avoid
// submitting those vertices, including the spare rows for the next step.
function grassVisibility(meshes){
  return ()=>{
    const {x,y}=groundFocus.value;
    for(const m of meshes){
      const center=m.boundingSphere.center;
      const dx=Math.max(0,Math.abs(x-center.x)-patchSide/2);
      const dz=Math.max(0,Math.abs(y-center.z)-patchSide/2);
      const end=m.material===grass?meadowEnd:denseEnd;
      m.visible=dx*dx+dz*dz<end*end;
    }
  };
}

// Sparse, grazed-down growth survives between wheel paths, while deeper
// roots gather on the shoulders. Sample the offset at each clump rather
// than planting a whole row at the centre of a tile.
function roadside(x,z,lane,blades,compact){
  const {dx,dz,width,quality}=lane;
  const distance=Math.hypot(dx,dz);
  if(distance>width+.98||quality<.22)return;
  const rnd=seed(x-63,z+710);
  for(let i=0;i<(compact?4:8);i++){
    const a=rnd()-.5,b=rnd()-.5;
    const d=distance?Math.abs(distance+(dx*a+dz*b)/distance):Math.hypot(a,b);
    const crown=d<.53;
    if(!crown&&d<width-.47)continue;
    const px=x+a,pz=z+b;
    const patch=.49+.24*Math.sin(.96*px+1.63*pz)+.28*Math.cos(1.28*px-.71*pz);
    if(rnd()>quality*patch*(crown?.84:1.39))continue;
    const h=(crown?.055:.085)+rnd()**2*(crown?.082:.21),w=.15+rnd()*.25;
    const tint=rnd()<.23?hay:vergeGreen,light=.74+rnd()*.49;
    blades.push({px,pz,a:rnd()*6.28,h,w,tint,light,dense:false});
  }
}
// Foot traffic keeps the approach to a door short. Leave room to read
// low inscriptions, find a key and set small objects down in the grass.
// Work only on the handful of tiles around each threshold.
export function wornGround(objects) {
  const heights=new Map();
  for(const o of objects){
    if(o.shape===198&&o.x===2810&&o.y===190&&!o.z&&!o.actor){
      for(let x=2806;x<=2809;x++)for(let z=196;z<=199;z++)heights.set(key(x,z),z<=197?0:.28);
      continue;
    }
    // The flags under the Retreat arch extend into the meadow. Trim
    // only their footprint and let the long grass return on either side.
    if(o.shape===198&&o.x===1785&&o.y===2862&&!o.z&&!o.actor){
      for(let x=1782;x<=1785;x++)heights.set(key(x,2868),0);
      for(let x=1782;x<=1785;x++)heights.set(key(x,2869),x===1784?0:.28);
      continue;
    }
    // Low solid spans cover their exact south-east-anchored footprint.
    // Three lifts clear the tallest reeds. A raised drawbridge is a
    // different shape (515), leaving its bank and moat exposed again.
    if(!o.actor&&o.solid&&isDeck(o)&&o.z+o.h<3){
      for(let x=o.x-o.w+1;x<=o.x;x++)for(let z=o.y-o.d+1;z<=o.y;z++)
        heights.set(key(x,z),0);
      continue;
    }
    // Each grounded 840 tile presses the grass flat under the carpet.
    // A carpet passing overhead leaves the meadow untouched.
    if(o.z||o.actor||!(o.door||o.shape===820||o.shape===641||o.shape===840))continue;
    const x=o.x-(o.w-1)*.5,z=o.y-(o.d-1)*.5;
    const trim=o.shape===820?2.15:o.door?1.15:.8;
    const w=(o.w-1)*.5,d=(o.d-1)*.5;
    for(let i=Math.floor(x-w-trim-1);i<=x+w+trim+1;i++){
      for(let j=Math.floor(z-d-trim-1);j<=z+d+trim+1;j++){
        const r=Math.hypot(Math.max(0,Math.abs(i-x)-w),Math.max(0,Math.abs(j-z)-d));
        const h=Math.max(.054,r-trim);
        const k=key(i,j);
        if(h<(heights.get(k)??1))heights.set(k,h);
      }
    }
  }
  return heights;
}
export function buildGround(state,compact,readTerrain) {
  return complete(groundSections(state,compact,readTerrain));
}
export function* groundSections(state,compact,readTerrain) {
  if(state.cells)state={...state,terrain:groundCells(state,readTerrain)};
  const out=new T.Group(), groups=new Map(), tiles=new Map();
  const blades=[],patches=new Map(),sites=[],litter=[],beds=[];
  for(const t of state.terrain)if(t.shape<=150)tiles.set(key(t.x,t.y),surface(t));
  // A fitted cliff exposes some blank squares under its irregular foot.
  // Dress them with bare rock inland. Extend water only one tile into
  // the cliff by applying the shoreline after all neighbours are read.
  if(!state.map&&!state.dungeon){
    const shallows=[];
    for(const o of state.objects||[])if(o.name==='mountain'&&!o.z&&o.solid){
      for(let y=o.y-o.d+1;y<=o.y;y++)for(let x=o.x-o.w+1;x<=o.x;x++){
        const k=key(x,y);
        if(tiles.get(k)!=='void'&&tiles.has(k))continue;
        if(tiles.get(key(x-1,y))==='water'||tiles.get(key(x+1,y))==='water'||
           tiles.get(key(x,y-1))==='water'||tiles.get(key(x,y+1))==='water')shallows.push(k);
        else tiles.set(k,'rock');
      }
    }
    for(const k of shallows)tiles.set(k,'water');
  }
  // The original black margins sit under projecting rock at both
  // jambs. Carry the floor a tile under the arch to hide the cutoff.
  for(const o of state.objects||[])if(o.z===5&&(o.shape===931||o.shape===959)){
    // The Retreat and Ambrosia share an east support with two unpainted
    // cells behind the lintel. Continue the adjacent cavern floor here.
    if(!state.map&&o.shape===931&&(o.x===1786&&o.y===2864||o.x===2810&&o.y===192)){
      for(const y of [o.y-2,o.y-1]){
        if(tiles.get(key(o.x-1,y))==='void'&&tiles.get(key(o.x-2,y))==='rock')
          tiles.set(key(o.x-1,y),'rock');
      }
      if(o.x===2810)for(let y=188;y<=191;y++){
        if(tiles.get(key(2810,y))==='void'&&tiles.get(key(2809,y))==='rock')
          tiles.set(key(2810,y),'rock');
      }
    }
    for(let i=0;i<4;i++)for(const j of [-5,0]){
      const k=o.shape===931?key(o.x+j,o.y+i):key(o.x+i,o.y+j+1);
      if(tiles.get(k)==='void')tiles.set(k,'rock');
    }
    // A projecting wall sprite can leave a one-tile notch in the mud
    // just inside a jamb (Bee Cave). Continue the bank only if it resumes
    // on both sides, with cave floor inwards and a solid wall outwards.
    // Keep the source tile intact for collision, exploration and routes.
    const south=o.shape===931,along=south?key(0,1):key(1,0);
    for(let depth=1;depth<8;depth++)for(const side of [-1,1]){
      const edge=side>0?0:3;
      const x=o.x-(south?edge+1:depth),z=o.y-(south?depth:edge);
      const k=key(x,z),across=side*(south?key(1,0):key(0,1));
      if(tiles.get(k)!=='void'||tiles.get(k-along)!=='dirt'||tiles.get(k+along)!=='dirt'||
        tiles.get(k-across)!=='rock')continue;
      const wx=x+(south?side:0),wz=z+(south?0:side);
      if(state.objects.some(w=>w.name==='wall'&&w.solid&&!w.z&&w.h===5&&
        wx<=w.x&&wx>w.x-w.w&&wz<=w.y&&wz>w.y-w.d))tiles.set(k,'dirt');
    }
  }
  if(!state.dungeon)dressFords(out,state.terrain,tiles,compact);
  yield;
  // Terrain RLE objects replace their ground tile. Infer what is below them.
  function under(x,z) {
    return tiles.get(key(x,z))||tiles.get(key(x,z+1))||tiles.get(key(x-1,z))||
      tiles.get(key(x+1,z))||tiles.get(key(x,z-1))||(state.dungeon?'rock':'grass');
  }
  const roads=state.dungeon?new Map():roadbed(state.terrain);
  const worn=wornGround(state.objects||[]);
  const magincia=maginciaGround(state,tiles,roads,worn,compact,seed);
  const coast=mistyChannel(state,tiles,under,roads,worn,compact,seed);
  for(const [index,lane] of roads)if(lane.road&&lane.quality>.2)tiles.set(index,'dirt');
  yield;
  const {pixel,pines,water,zone,soil,publish}=updateBorders(state,under,roads);
  dressChannel(out,coast,soil,pixel,compact,clock,windStrength);
  yield;
  const coverRange=compact?17:meadowEnd+1;
  const chasm=buildAbyss(out,state,tiles,clock,compact);
  let scanned=0;
  for(const tile of state.terrain) {
    if(++scanned%512===0)yield;
    if(chasm?.open.has(key(tile.x,tile.y)))continue;
    const x=tile.x,z=tile.y,kind=under(x,z),rnd=seed(x,z);
    const distance=Math.hypot(x-state.x,z-state.y);
    const range=detailRange(x-state.x,z-state.y);
    const relief=!compact&&kind==='cobbles'&&range<12;
    const mat=material(kind,relief,compact);
    if(!groups.has(mat))groups.set(mat,[]);
    groups.get(mat).push(tile);
    if(!state.dungeon&&(compact?distance:range)<coverRange){
      const i=pixel(x,z),pine=pines[i>>2]/255;
      const cut=worn.get(key(x,z));
      if(cut===0)continue;
      const lane=roads.get(key(x,z));
      if(!compact&&distance<42&&pine>.08&&!cut&&!lane&&tile.shape<=149)
        fernSite(beds,x,z,pine,seed(x+211,z-67));
      const forest=zone[i]/255;
      const naturalMud=tile.shape===149&&(forest>.04||under(x+1,z)==='scrub'||under(x-1,z)==='scrub'||
        under(x,z+1)==='scrub'||under(x,z-1)==='scrub');
      const cover=naturalMud?'scrub':kind;
      const thin=range>=denseEnd+1;
      if(lane&&(cover==='grass'||cover==='scrub'||cover==='dirt'))roadside(x,z,lane,blades,compact);
      if(cover==='grass'||cover==='scrub'){
        // A paved corner consumes random samples for each blade on each
        // side. Keep the full sequence there even in the outer band.
        const border=bordersPaving(x,z,tiles);
        meadow(x,z,cover,blades,forest,rnd,compact,pine,thin&&!border);
        const exposed=!cut&&tile.shape<=150&&!lane&&(compact?distance<9:range<9);
        if(border||lane)dressVerge(x,z,tiles,lane,blades,exposed?litter:null,seed(x+469,z-36),compact,worn);
      }
      if(blades.length)plantGrass(patches,x,z,blades,cut,compact,thin);
      if(cut&&cut<.65)continue;
      const dry=soil[i]/255;
      const detailed=compact?distance<(dry?13:lane||pine>.19?12:0):range<13;
      const tall=cover==='grass'||cover==='scrub'||lane&&cover==='dirt'||kind==='sand'&&tile.shape>=118;
      if(detailed?['grass','scrub','dirt','sand','marsh'].includes(kind):!compact&&tall){
        const shore=water[i-2]>127||water[i+6]>127||water[i-4*extent+2]>127||water[i+4*extent+2]>127;
        sites.push({x,z,kind:cover,shape:tile.shape,shore,forest,pine,lane,dry,distant:!detailed,
          roots:soil[i+1]/255,rnd:seed(x+59,z)});
      }
    }
  }
  yield;
  const transform=new T.Matrix4();
  for(const [mat,b] of groups){
    const ocean=!compact&&mat.customProgramCacheKey()==='water';
    const tiles=new T.InstancedMesh(mat.displacementMap?uneven:ocean?waves:plane,mat,b.length);
    b.forEach((tile,i)=>{
      transform.makeTranslation(tile.x,0,tile.y);
      tiles.setMatrixAt(i,transform);
    });
    tiles.receiveShadow=true;
    out.add(tiles);
  }
  const bed=new T.Mesh(chasm?.bed||new T.PlaneGeometry(2*state.radius+1,2*state.radius+1),mortar);
  bed.rotation.x=-Math.PI/2;
  bed.position.set(state.x,-.037,state.y);out.add(bed);
  const grasses=[];
  for(const block of patches.values()){
    if(block.base.length)grasses.push(grassPatch(out,block,block.base,compact?shortGrass:grass,compact));
    if(block.fill.length)grasses.push(grassPatch(out,block,block.fill,denseGrass,false));
    yield;
  }
  if(grasses.length&&!compact)out.userData.updateGrass=grassVisibility(grasses);
  yield;
  if(sites.length)dressLandscape(out,sites,compact);
  spineFerns(beds,state,tiles,roads,compact,seed);
  fernBeds(out,beds,clock,windStrength);
  scatterMagincia(out,magincia,clock,windStrength,compact);
  scatterVerge(out,litter);
  maginciaCoast.value=!!magincia;
  publish();
  return out;
}
const mortar=new T.MeshLambertMaterial({color:0x463e32});
