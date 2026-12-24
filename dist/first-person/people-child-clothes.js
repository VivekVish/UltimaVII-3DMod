// One outfit per permanent portrait. Hem heights are in the bind pose of
// the mirrored farm tunic. Share a shader across the whole cast.
export const childClothes={
  2:  {design:1,dye:0x547542,accent:0x885132,sleeve:0xb39866,hem:-.277,flare:0,   collar:'laces'},   // Spark
  54: {design:2,dye:0x375991,accent:0x486d99,sleeve:0x9bafbd,hem:-.352,flare:.03, collar:'wrap',sash:0x333c53},    // Coop
  171:{design:3,dye:0x888045,accent:0x465030,sleeve:0x515c3d,hem:-.327,flare:0,   collar:'point',sash:0x583426},   // Garritt
  178:{design:4,dye:0x8d5030,accent:0xaf8b5e,sleeve:0xcaba92,hem:-.242,flare:0,   collar:'toggle'},  // Tobias
  213:{design:5,dye:0x296865,accent:0x327574,sleeve:0xd7c69f,hem:-.471,flare:.14, collar:'petal',sash:0x792e35},   // Catherine
  31: {design:6,dye:0x924561,accent:0xe2cba6,sleeve:0xad6880,hem:-.439,flare:.11, collar:'bow',sash:0x8d3953},     // Kristy
  32: {design:7,dye:0x943d2e,accent:0x485467,sleeve:0x52617b,hem:-.264,flare:0,   collar:'buttons',sash:0x673c29}, // Max
  33: {design:8,dye:0xbb8436,accent:0x677346,sleeve:0xe1c590,hem:-.378,flare:.05, collar:'bib'}      // Nicholas
};

// Shape only the actor's copy, after skin weights and sitting folds are
// assigned. Blend the new hem back into the leggings above the boot tops.
export function fitChildTunic(geometry,{hem,flare,sash}){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(y>=.15||y<=-.57||Math.abs(x)>.33)continue;
    // Tuck the donor's rope belt and its hanging ends into the tunic.
    const t=Math.max(0,Math.min(-y/.36,(y+.57)/.21));
    const tuck=sash?Math.max(0,Math.min(1,(.15-y)/.045,(y+.03)/.055)):0;
    const front=sash&&Math.abs(x)<.15?Math.min(z,.152+.026*t):z;
    const knot=sash&&Math.abs(x)<.095&&z>.149&&y>.072&&y<.116?(y-.072)*.44:0;
    const width=1+flare*t*t;
    p.setXYZ(i,x*width*(1-.022*tuck),y+(hem+.36)*t-knot,front*width*(1-.082*tuck));
  }
}

// Keep the original folds and weave. Cut the facings in bind coordinates
// so a bent arm or a seated lap cannot slide through the pattern.
export const childPanel=`
  base=mix(base,base*skinTone,skinMask);
  float x=abs(tailorPos.x), y=tailorPos.y;
  float aa=clamp(fwidth(x)+fwidth(y),.001,.021)*.55;
  float front=smoothstep(.0,.058,tailorPos.z);
  float sleeve=smoothstep(.32-aa,.32+aa,x+.223*max(0.,y)-.06*smoothstep(.04,.22,-y));
  float cuff=1.-smoothstep(.008,.025,y);
  float cloth=smoothstep(hem-.012,hem+.002,y);
  float belt=1.-smoothstep(.029,.034,abs(y-.065));
  // The belt knots project past the cloth, with two ends hanging down.
  float cord=abs(x-.052)+.03*min(y,0.);
  float ends=(1.-smoothstep(.016,.022,cord))*smoothstep(.155,.172,tailorPos.z)
    *(1.-smoothstep(.106,.117,y));
  belt=max(belt,ends)*(1.-sleeve);
  float edge=y-hem;
  vec3 beltDye=vec3(.132,.054,.023);
  vec3 braid=vec3(.69,.414,.138);
  vec3 coat=dye;
  vec3 arm=sleeveDye;
  float border=.037;
  float line=x;
  if(design==1){
    // Spark's cross-body leather strap, double rows of saddle stitching.
    line=abs(tailorPos.x+.91*(y-.276));
    coat=mix(dye,trim,step(.062,y)*(1.-smoothstep(.041-aa,.041+aa,line)));
    arm=mix(arm,dye,smoothstep(.262,.267,y));
  }else if(design==2){
    // Coop's blue doublet with a pale inset and silver braid.
    braid=vec3(.64,.71,.74);
    line=abs(x-.038-.106*y);
    coat=mix(sleeveDye,dye,smoothstep(-aa,aa,x-.038-.106*y));
    arm=mix(dye,arm,smoothstep(.052,.062,y));
    border=.062;
  }else if(design==3){
    // Overlapping olive coat and a dark pointed yoke.
    float lapel=y-.253-.84*x;
    line=abs(lapel)*.77;
    coat=mix(dye,trim,smoothstep(-aa,aa,lapel));
    arm=mix(arm,dye,smoothstep(.185,.198,y));
  }else if(design==4){
    // Open work vest over a linen shirt.
    float opening=x-.056-.38*max(y-.197,0.);
    line=abs(opening);
    coat=mix(dye,arm,front*(1.-smoothstep(-aa,aa,opening)));
    braid=vec3(.39,.215,.116);
    beltDye=vec3(.29,.186,.095);
    border=.024;
  }else if(design==5){
    // A fitted bodice over ivory sleeves, with a wide flared skirt.
    line=abs(x-.082-.15*y);
    coat=mix(dye,trim*1.34,front*(1.-smoothstep(-aa,aa,x-.082-.15*y)));
    arm=mix(arm,dye,smoothstep(.359,.372,y));
    border=.079;
  }else if(design==6){
    // Rose kirtle and a linen pinafore that widens below the waist.
    float apron=x-.148+.199*min(y,0.)+max(0.,.356-y)*.038;
    line=abs(apron);
    coat=mix(dye,trim,front*(1.-smoothstep(-aa,aa,apron)));
    braid=vec3(.42,.121,.179);
    border=.052;
  }else if(design==7){
    // Two colours of wool pieced together on the bias.
    float seam=y-.267+.78*tailorPos.x;
    line=abs(seam)*.8;
    coat=mix(dye,trim,smoothstep(-aa,aa,seam));
    arm=mix(dye,trim,step(0.,tailorPos.x));
  }else{
    // A banded smock.
    line=abs(y-.19);
    coat=mix(dye,trim,1.-smoothstep(.035-aa,.035+aa,line));
    beltDye=trim;
    border=.07;
  }
  float seam=abs(line-(design==1||design==8?.031:.009));
  float stitch=(1.-smoothstep(.001,.002+aa,seam))*(design==4||design==6?front:1.);
  coat=mix(coat,braid,.68*stitch*step(.06,y));
  coat=mix(coat,trim,1.-smoothstep(border-aa,border+aa,edge));
  float piping=min(abs(edge-border),abs(edge-.015));
  if(design==2||design==5||design==8){
    float braidWave=abs(edge-.5*(border+.015))-.013*sin(103.*(x+abs(tailorPos.z)*.73));
    piping=min(piping,abs(braidWave));
  }
  coat=mix(coat,braid,.85*(1.-smoothstep(.002,.004+aa,piping)));
  arm=mix(arm,trim,1.-smoothstep(.089-aa,.089+aa,y));
  arm=mix(arm,braid,.82*(1.-smoothstep(.002,.004+aa,abs(y-.089))));
  vec3 fabric=mix(coat,arm,sleeve);
  if(design==1||design==4||design==8)fabric=mix(fabric,beltDye,belt);
  float lightness=.082+min(1.53,lum*10.1);
  vec3 hose=mix(vec3(.097,.072,.055),dye,.23);
  vec3 legs=mix(base,hose*lightness,smoothstep(-.54,-.499,y));
  base=mix(mix(legs,fabric*lightness,cloth),base,max(sleeve*cuff,faceRegion));
`;
