import {atlasLayout} from './intro-art.js'

// The four surrounding shots share a full-screen pass and one static atlas.
// All light and texture coordinates follow the original paintings as the
// camera moves. The portrait programs and their texture bindings stay intact.
export const storyFragment = `
in vec2 uv;
out vec4 color;
uniform sampler2D plates;
uniform vec4 cameraBox;
uniform vec3 butterfly;
uniform int section, displayMode;
uniform float fade, lettering, hand, opening;
${atlasLayout}

vec4 artAt(vec4 box,vec2 p){
  return textureLod(plates,(box.xy+clamp(p,vec2(.5),box.zw-.5))/atlasSize,0.);
}
float luma(vec3 rgb){return dot(rgb,vec3(.27,.6,.13));}

// Keep the darker painted outlines while lifting small ridges facing the
// light. The sampling radius follows the artwork as the camera moves.
vec3 relief(vec4 box,vec2 p,vec3 c,float depth){
  vec2 d=vec2(.72,1.13);
  vec3 a=artAt(box,p-d).rgb;
  vec3 b=artAt(box,p+d).rgb;
  vec3 mean=.25*(a+b+artAt(box,p-vec2(-d.y,d.x)).rgb+artAt(box,p+vec2(-d.y,d.x)).rgb);
  vec3 fine=c-mean;
  float weight=smoothstep(.03,.23,length(fine));
  float slope=clamp(luma(c-b),-.16,.16);
  return max(vec3(0.),c+mix(-.46,.16,weight)*fine+depth*slope*vec3(1.,.91,.8));
}

vec3 credit(vec2 p){
  vec3 c=artAt(presentsBox,p).rgb;
  float gold=smoothstep(.08,.27,c.r-c.b);
  float sparkle=n(p*2.1)-.5;
  c=relief(presentsBox,p,c,.42+.3*gold);
  c+=vec3(.25,.19,.09)*gold*(.56+sparkle)*bump((p.x+.5*p.y-210.)/90.);
  return c*(.98+.15*sparkle);
}

vec3 title(vec3 c,vec2 q){
  vec4 ink=artAt(logoBox,q);
  vec2 y=vec2(0.,1.18);
  vec4 a=artAt(logoBox,q-y);
  vec4 b=artAt(logoBox,q+y);
  vec4 blur=ink+a+b+artAt(logoBox,q-y.yx)+artAt(logoBox,q+y.yx);
  float u=blur.r/max(.001,blur.b);
  vec3 dye=mix(vec3(.92,.035,.01),vec3(1.,.92,.025),smoothstep(0.,.51,u));
  dye=mix(dye,vec3(.62,.99,.18),smoothstep(.5,.64,u));
  dye=mix(dye,vec3(.61,.99,.92),smoothstep(.61,.76,u));
  dye=mix(dye,vec3(.91,1.,1.),smoothstep(.76,1.,u));
  float edge=smoothstep(.17,.83,ink.g);
  vec3 enamel=mix(vec3(1.),dye,smoothstep(.15,.82,ink.b));
  enamel*=.94+.21*(b.g-a.g);
  enamel+=.13*smoothstep(.07,.48,b.b-a.b);
  c*=1.-.57*artAt(logoBox,q-vec2(1.,2.)).a;
  return mix(c,edge*enamel,smoothstep(.16,.85,ink.a));
}

vec3 countryside(vec2 p){
  vec4 ink=artAt(forestBox,p);
  vec3 base=ink.rgb;
  float bark=smoothstep(.018,.065,base.r-base.g);
  float meadow=smoothstep(149.,159.,p.y)*smoothstep(.12,.45,base.g)*(1.-bark);
  float sky=smoothstep(.05,.88,ink.a);
  float sun=bell((p-vec2(111.,152.))/vec2(103.,68.));
  float dapples=.68*n(p*.085)+.32*n(p*.22);
  float leaves=n(p*vec2(1.6,.79)+vec2(p.y*.61,0.));
  float wood=n(vec2((p.x+.15*p.y)*1.5+dapples*6.,p.y*.15));
  vec3 c=relief(forestBox,p,base,.34);
  c*=.82+.42*dapples+mix(.32*(leaves-.5),.4*(wood-.5),bark);
  c+=vec3(.014,.032,.035)+vec3(.21,.24,.045)*pow(dapples,4.);
  float canopy=(1.-bark)*(1.-smoothstep(93.,153.,p.y));
  c+=canopy*vec3(.047,.084,.024)*smoothstep(.32,.72,leaves)*(.44+dapples);
  c+=vec3(.94,.72,.2)*sun*(.06+.16*leaves)*smoothstep(.035,.31,base.g);

  // Resolve the sky and grass inside their painted silhouettes.
  vec3 air=mix(vec3(.22,.56,.91),vec3(.97,.97,.87),smoothstep(46.,171.,p.y));
  float blade=n(p*vec2(2.12,.81)+vec2(p.y*.26,0.));
  vec3 field=base*(.94+.24*(blade-.5)+.16*(dapples-.5));
  field+=vec3(.25,.17,.074)*sun+.081*pow(blade,5.);
  c=mix(c,field,meadow);
  c=mix(c,mix(air,base,.15),sky);
  c+=vec3(1.,.84,.54)*sun*(.072+.042*dapples);

  vec2 q=p-vec2(0.,25.);
  if(q.y>0.&&q.y<60.)c=title(c,q);
  if(butterfly.z>=0.){
    vec2 w=p-butterfly.xy+vec2(48.,18.);
    vec4 box=wingsBox+vec4(0.,50.*butterfly.z,0.,0.);
    vec4 wing=artAt(box,w);
    float shade=artAt(box,w-vec2(1.1,1.8)).a;
    vec3 amber=wing.rgb*vec3(1.12,1.08,.95);
    amber+=vec3(.17,.19,.08)*wing.r*(.3+noise4(w*2.).x);
    c=mix(c*(1.-.29*shade),amber,smoothstep(.2,.8,wing.a));
  }
  return c;
}

vec3 computer(vec2 p){
  vec4 ink=artAt(deskBox,p);
  vec3 c=relief(deskBox,p,ink.rgb,.41);
  float weave=sin(10.*(p.x+p.y))*.5+sin(9.*(p.y-p.x))*.5;
  float paper=smoothstep(281.,350.,p.x)*(1.-smoothstep(193.,218.,p.y));
  float wood=n(vec2(p.x*.095,p.y*1.63+n(p*.08)));
  c*=1.06+mix(.11*(wood-.5),.055*weave,paper)+.08*(n(p*2.)-.5);
  c+=vec3(.13,.08,.026)*bell((p-vec2(349.,23.))/vec2(153.,159.));

  // The last five entries of the desk palette cycle on the Orb of the Moons.
  if(ink.a>0.){
    vec2 orb=(p-vec2(371.,227.))/vec2(13.,7.);
    float wave=.5-.5*cos(12.566*t);
    float gleam=bell((orb+vec2(.48,.4))*vec2(4.,5.));
    float fresnel=smoothstep(.45,1.17,length(orb));
    vec3 shine=vec3(.057,.141,.157)+vec3(.075,.14,.15)*(.61*wave+fresnel-.32*orb.y);
    c=mix(c,shine+gleam*vec3(.38,.6,.58),ink.a);
  }

  vec2 q=p-vec2(172.,78.);
  vec2 glass=q/vec2(80.,49.5);
  float edge=max(abs(glass.x),abs(glass.y));
  float power=displayMode==3?1.:displayMode==2?.55:0.;
  vec3 light=vec3(.46,.72,1.);
  c+=power*light*(.068*bump((edge-1.)*4.)+.032*bell(glass*.72));
  if(edge<1.){
    vec3 crt=vec3(.004,.006,.009);
    if(displayMode==0){
      vec2 jitter=noise4(vec2(floor(t*48.),5.)).rg-.5;
      crt+=light*(bell((q-jitter)*1.24)+.14*bell(q*.25));
    }else if(displayMode==2){
      float snow=hash(floor(q*3.)+31.*floor(t*48.));
      crt+=light*(.029+.81*pow(snow,3.));
    }else if(displayMode==3){
      crt=artAt(monitorBox,q+vec2(80.,49.)).rgb;
    }
    float scan=.946+.054*cos(6.283*q.y);
    float curve=dot(glass,glass);
    c=crt*scan*(1.18-.2*curve)+vec3(.065,.095,.12)*bell((glass+.73)*1.25);
    c+=power*light*.046;
  }
  if(hand>0.&&p.x<80.&&p.y<180.){
    vec4 box=handBox+vec4(hand*80.,0.,0.,0.);
    vec4 skin=artAt(box,p+vec2(7.,0.));
    float shadow=artAt(box,p+vec2(4.,-5.)).a;
    vec3 fist=skin.rgb*(1.+.13*(n(p*1.92)-.5));
    fist+=light*power*.12*smoothstep(0.,68.,p.x);
    c=mix(c*(1.-.42*shadow),fist,smoothstep(.13,.87,skin.a));
  }
  return c;
}

vec3 moongate(vec2 p){
  if(opening>50.)return vec3(0.);
  vec4 ink=artAt(clearingBox,p);
  vec3 c=relief(clearingBox,p,ink.rgb,.43);
  float grainy=n(p*1.88);
  c*=.89+.18*grainy+.20*(n(p*.44)-.5);
  c+=vec3(.006,.016,.046);
  vec2 q=p-vec2(153.,83.);
  float pulse=.5+.5*sin(t*4.189);
  float aura=bell(q/vec2(51.,64.));
  float glow=bell(q/vec2(33.,48.));
  vec3 red=vec3(1.,.13,.075);
  c+=red*(.37+.22*pulse)*aura*(.6+luma(c))+vec3(.44,.12,.08)*glow;
  c+=red*.15*bell((q-vec2(0.,60.))/vec2(38.,26.));
  if(ink.a>.0){
    // The arch stays behind the painted branches. Resolve its spinning
    // 15-colour field continuously, with finer rings on the last push in.
    float angle=t*4.18879;
    float wheel=dot(ink.rg-.5,vec2(-cos(angle),-sin(angle)));
    float r=length(q);
    float winding=atan(q.y,q.x+.0001);
    float flow=mist(q*.18+vec2(.3*t,-.12*t));
    float wave=sin(2.7*r-2.*winding-angle+5.*flow);
    float strand=bump(wave*3.5);
    float filament=bump(5.*sin(4.2*r+1.6*wave-angle));
    float energy=.43+.48*wheel+.20*wave+.20*(flow-.4)+.27*strand+.14*filament;
    vec3 gate=vec3(1.,.19,.15)+vec3(.21,.77,.8)*energy;
    gate+=vec3(.15,.44,.41)*bell(q/4.);
    c=mix(c,gate,smoothstep(.18,.78,ink.a));
  }
  // ENDSHAPE 0 and 1 are separate black foreground silhouettes.
  float y=p.y-(60.-opening)*.25;
  if(opening> -170.&&y>=0.){
    vec2 x=vec2(p.x-160.-opening+319.,p.x-160.+opening);
    float left=x.x<320.?artAt(branchesBox,vec2(x.x,y)).r:0.;
    float right=x.y>=0.?artAt(branchesBox,vec2(x.y,y)).g:0.;
    c*=1.-smoothstep(.15,.86,max(left,right));
  }
  return c;
}

vec3 storyText(vec3 c,vec2 screen){
  float number=lettering-21.;
  vec4 box=wordsBox+vec4(mod(number,2.)*320.,floor(number*.5)*50.,0.,0.);
  // Inset the painted lines into the safe area, including when paused.
  vec2 q=(screen-vec2(160.,100.))/.92+vec2(160.,100.);
  q.y-=(lettering==23.||lettering==24.)?0.:137.;
  if(q.x<0.||q.x>=320.)return c;
  if(q.y<0.||q.y>=50.)return c;
  vec4 glyph=artAt(box,q);
  float mask=smoothstep(.24,.73,glyph.g);
  float shadow=artAt(box,q-vec2(.2,.8)).a;
  float halo=artAt(box,q+vec2(.45,0.)).a;
  c*=1.-.83*max(halo,max(shadow,glyph.a));
  vec3 cyan=mix(vec3(.5,1.,.99),vec3(.11,.89,.96),smoothstep(0.,48.,q.y));
  return mix(c,cyan,mask);
}

void main(){
  vec2 st=uv*vec2(.5,-.5)+.5;
  vec2 p=cameraBox.xy+st*cameraBox.zw;
  vec3 c=vec3(0.);
  if(fade>0.){
    if(section==0)c=credit(p);
    else if(section==1)c=countryside(p);
    else if(section==2)c=computer(p);
    else c=moongate(p);
    float vignette=smoothstep(.24,2.,dot(uv,uv));
    c*=1.-.26*vignette;
    if(lettering>0.)c=storyText(c,st*vec2(320.,200.));
  }
  color=vec4(fade*clamp(c,0.,1.),1.);
}`

export function setupStory(gl,program,art){
  const tex=gl.TEXTURE_2D
  gl.texImage2D(tex,0,gl.RGBA,art.width,art.height,0,gl.RGBA,gl.UNSIGNED_BYTE,art.pixels)
  const loc=name=>gl.getUniformLocation(program,name)
  gl.uniform1i(loc('plates'),3)
  const time=loc('t'),camera=loc('cameraBox'),wings=loc('butterfly')
  const section=loc('section'),mode=loc('displayMode')
  const fade=loc('fade'),caption=loc('lettering'),hand=loc('hand'),opening=loc('opening')
  const sections={presents:0,forest:1,desk:2,gate:3}
  const screens={dot:0,black:1,static:2,title:3}
  return (t,pose)=>{
    gl.useProgram(program)
    gl.uniform1f(time,t)
    gl.uniform4fv(camera,pose.rect)
    gl.uniform3fv(wings,pose.butterfly??[0,0,-1])
    gl.uniform1i(section,sections[pose.chapter])
    gl.uniform1i(mode,screens[pose.monitor]??0)
    gl.uniform1f(fade,pose.fade)
    gl.uniform1f(caption,pose.caption)
    gl.uniform1f(hand,pose.hand??-1)
    gl.uniform1f(opening,pose.opening??51)
  }
}
