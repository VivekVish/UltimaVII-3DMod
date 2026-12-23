import * as T from 'three';

// The fitted scout has a padded gambeson under the cuirass. Use bind
// coordinates so the quilting bends with the elbows and seated thighs.
export const scoutSurcoat=`
  {
    float x=abs(tailorPos.x),y=tailorPos.y,z=tailorPos.z;
    float clothZone=smoothstep(-.376,-.346,y)*(1.-smoothstep(.481,.522,y))*(1.-hands);
    float sleeves=smoothstep(.215,.284,x+.134*y)*smoothstep(.096,.178,y);
    float folds=sin(32.*x+7.*y+12.*z)*.37+sin(62.*x+6.*cos(4.*y))*.15;
    float pleat=.75+.11*folds+.17*smoothstep(.0,.27,abs(y-.064));
    vec2 quilt=vec2(x+.71*z-.37*y,y-.14*z);
    vec2 warp=fract(vec2(quilt.x*13.+quilt.y*9.,quilt.x*13.-quilt.y*9.));
    vec2 d=min(warp,1.-warp);
    float channel=min(d.x,d.y);
    float relief=.53+.42*smoothstep(.0,.12,channel)+.13*smoothstep(.035,.39,channel);
    float light=dot(base,vec3(.27,.64,.09));
    vec3 pad=light*vec3(1.08,1.01,.91)*relief;
    float layers=x-.082+.036*y-.013*sin(12.*y+1.7*z);
    float opening=smoothstep(.0,.008,layers);
    float hem=y+.325-.013*sin(13.*x)-.013*cos(20.*z);
    float border=min(abs(layers-.018),abs(hem));
    float braid=1.-smoothstep(.003,.006,border);
    float binding=1.-smoothstep(.008,.019,border);
    float seam=1.-smoothstep(.0008,.0024,abs(border-.012));
    float yarn=.5+.5*sin(310.*(layers+hem));
    vec3 scarlet=light*vec3(1.32,.18,.134)*pleat;
    vec3 skirt=mix(base*.68,scarlet,opening);
    skirt=mix(skirt,light*vec3(.71,.34,.14),binding*.76);
    skirt=mix(skirt,light*vec3(2.05,1.12,.36),braid*.89+seam*yarn*.65);
    vec3 surcoat=mix(base*pleat,skirt,1.-smoothstep(-.02,.01,y));
    surcoat=mix(surcoat,pad,sleeves);
    base=mix(base,surcoat,clothZone);
  }
`;

// Beside the padded collar the long cloak has a separate embroidered map.
// Work over its original colour so that the yoke and ankh stay intact.
export function wovenMantle(material){
  const cloak=!material.vertexColors;
  material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 cloth=vMapUv*${cloak?'vec2(3.6,5.7)':'vec2(1.)'};
      vec2 yarn=cloth*49.;
      vec2 footprint=fwidth(yarn);
      float threads=1.-smoothstep(.21,.72,max(footprint.x,footprint.y));
      float weave=sin(6.283*yarn.x+sin(cloth.y*19.))*cos(6.283*yarn.y);
      float twill=sin(1.571*(yarn.x+yarn.y)+.4*sin(cloth.y*22.));
      float lint=sin(cloth.x*23.+sin(cloth.y*11.))*cos(cloth.y*17.+sin(cloth.x*25.));
      float broad=sin(cloth.x*6.+sin(cloth.y*8.))*cos(cloth.y*6.+cloth.x);
      float fray=texture2D(map,vMapUv).r;
      ${cloak ? `
        float margin=min(min(vMapUv.x,1.-vMapUv.x),vMapUv.y);
        float hem=1.-smoothstep(.002,.085,margin);
        float worn=hem*(.25+.5*fray+.17*lint);
        diffuseColor.rgb=mix(diffuseColor.rgb*.81,vec3(.30,.136,.065),.53*worn);
      ` : `
        float hem=1.-smoothstep(.02,.29,abs(cloth.y-.45));
        float bias=sin(100.*cloth.x+17.*cloth.y);
        diffuseColor.rgb*=vec3(.96,.75,.76)*(.96+.09*hem);
        diffuseColor.rgb+=vec3(.064,.027,.009)*hem*(.6+.3*fray+.2*bias);
      `}
      diffuseColor.rgb*=1.+.12*lint+.115*broad+threads*(.24*weave+.16*twill);
    `);
  };
  material.customProgramCacheKey=()=>cloak?'woven-travel-cloak':'woven-travel-cowl';
  return material;
}

// Seamless grain, bruises, short scuffs and their raised lips. Build once
// per renderer session. Baking relief in tangent space lets the same wear
// catch the light after a shoulder turns or the pack swings.
export function curriedHide(){
  const n=384,count=n*n;
  const data=new Uint8Array(count*4),normal=new Uint8Array(count*4);
  const grain=new Float32Array(count),cut=new Float32Array(count);
  let seed=731;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const index=(x,y)=>(x+n)%n+(y+n)%n*n;
  const mix=(a,b,x)=>a+(b-a)*x*x*(3-2*x);
  for(const [k,strength] of [[3,.39],[6,.31],[13,.23],[31,.19],[79,.22],[167,.29],[384,.35]]){
    const field=Float32Array.from({length:k*k},()=>random()-.5);
    for(let y=0;y<n;y++){
      const v=y*k/n,j=Math.floor(v),r=j*k,s=(j+1)%k*k;
      for(let x=0;x<n;x++){
        const u=x*k/n,i=Math.floor(u),b=(i+1)%k;
        grain[x+y*n]+=strength*mix(mix(field[r+i],field[r+b],u-i),mix(field[s+i],field[s+b],u-i),v-j);
      }
    }
  }
  for(let j=0;j<157;j++){
    const x=random()*n,y=random()*n,a=random()*6.28;
    const length=3+random()**3*64,bend=random()-.5;
    const dx=Math.cos(a),dy=Math.sin(a);
    for(let t=0;t<length;t+=.5){
      const f=t/length,h=6*bend*f*f;
      const i=Math.round(x+dx*t-dy*h),k=Math.round(y+dy*t+dx*h);
      const pressure=Math.sin(f*3.14)*(.16+.49*random());
      cut[index(i,k)]=pressure;
      cut[index(i+Math.round(dy),k-Math.round(dx))]=-pressure*.48;
    }
  }
  const byte=v=>Math.max(125,Math.min(255,v));
  for(let i=0;i<count;i++){
    const g=grain[i],v=193+149*g+cut[i]*169;
    data.set([byte(v+9*g),byte(v),byte(v-9*g),255],i*4);
    grain[i]=g-.62*cut[i];
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=grain[index(x-1,y)]-grain[index(x+1,y)];
    const dy=grain[index(x,y-1)]-grain[index(x,y+1)];
    const mag=127/Math.hypot(dx,dy,1);
    normal.set([128+dx*mag,128+dy*mag,128+mag,255],4*(x+n*y));
  }
  function tile(bytes){
    const tex=new T.DataTexture(bytes,n,n);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.anisotropy=4;
    tex.generateMipmaps=tex.needsUpdate=true;
    return tex;
  }
  return {map:tile(data),normalMap:tile(normal)};
}
