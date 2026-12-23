import * as T from 'three';
import {seed} from './terrain.js';

// Repeating fields in cloud space. Keep the large weather systems, the
// lobes of each bank and the fine turbulent edges at independent scales.
// Each is filtered down to the horizon by the texture's mip pyramid.
function cloudMap(){
  const size=512,bytes=new Uint8ClampedArray(size*size*4),random=seed(55,817);
  const points=new Float32Array(size),left=new Uint16Array(size),right=new Uint16Array(size);
  function octave(count,channel,weight){
    const grid=new Float32Array(count*count);
    for(let i=0;i<grid.length;i++)grid[i]=(random()-.5)*weight;
    for(let i=0;i<size;i++){
      const pos=i*count/size;
      left[i]=Math.floor(pos);
      right[i]=(left[i]+1)%count;
      const t=pos-left[i];
      points[i]=t*t*(3-2*t);
    }
    for(let y=0;y<size;y++){
      const a=left[y]*count,b=right[y]*count,v=points[y];
      for(let x=0;x<size;x++){
        const i=left[x],j=right[x],u=points[x];
        const f=grid[a+i]*(1-u)+grid[a+j]*u;
        const g=grid[b+i]*(1-u)+grid[b+j]*u;
        const index=4*(y*size+x)+channel;
        bytes[index]+=f*(1-v)+g*v;
      }
    }
  }
  bytes.fill(128);
  for(let i=0;i<7;i++){
    octave(5<<i,0,135*.61**i);
    if(i<5)octave(19<<i,2,148*.58**i);
    if(i<3)octave(89<<i,3,180*.61**i);
  }
  // Distances to randomly placed centres give the rising lobes rounded
  // edges. Wrap the centres across the texture boundary as well.
  const cells=22,jitter=Float32Array.from({length:cells*cells*2},()=>.06+.88*random());
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x*cells/size,v=y*cells/size;
    let best=1;
    for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++)for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++){
      const k=2*((i+cells)%cells+cells*((j+cells)%cells));
      const a=i+jitter[k]-u,b=j+jitter[k+1]-v;
      best=Math.min(best,a*a+b*b);
    }
    bytes[4*(y*size+x)+1]=255*Math.exp(-5*best);
  }
  const map=new T.DataTexture(new Uint8Array(bytes.buffer),size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}

export function dome(skyHDR) {
  // The horizon hills and distant trees sample this same 256² field.
  const random=seed(998,4);
  const data=new Uint8Array(256*256);
  for(let i=0;i<data.length;i++)data[i]=random()*256;
  const noise=new T.DataTexture(data,256,256,T.RedFormat);
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.minFilter=noise.magFilter=T.LinearFilter;
  noise.needsUpdate=true;
  const sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    uniforms:{panorama:{value:skyHDR},noiseTex:{value:noise},cloudTex:{value:cloudMap()},
      time:{value:0},cloudOffset:{value:new T.Vector2()},sun:{value:new T.Vector3()},sky:{value:new T.Color()},haze:{value:new T.Color()},
      day:{value:1},lunarDay:{value:0},overcast:{value:0},flash:{value:0},flashDir:{value:new T.Vector3(0,1,0)}},
    vertexShader:'varying vec3 ray;void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec3 ray;
      uniform float time,day,lunarDay,overcast,flash;
      uniform vec2 cloudOffset;
      uniform sampler2D noiseTex,panorama,cloudTex;
      uniform vec3 sun,haze,sky,flashDir;
      float n(vec2 p){return texture2D(noiseTex,p).r;}
      vec3 moon(vec3 dir,vec3 center,float size,float phase,vec3 tint){
        vec3 v=(dir-normalize(center))/size;
        float d=length(v);
        float halo=exp(-d*.57)*.34;
        float z=sqrt(max(0.,1.-d*d));
        float lit=smoothstep(-.03,.07,z*cos(phase)+v.x*sin(phase));
        float albedo=.7+.26*n(v.xy*.06)+.22*n(v.xy*.013);
        return tint*(halo+(1.-smoothstep(.956,1.,d))*(.08+lit*albedo));
      }
      float depthAt(vec2 q){
        vec4 a=texture2D(cloudTex,q);
        return dot(a-.5,vec4(.83,.19,.30,.12));
      }
      // Intersect two altitudes on a curved layer. Where that layer is
      // thickest the upper edge rises, so cloud bases and tops move through
      // the line of sight at different rates. Sample again towards the sun
      // to estimate how much of each lobe is in its neighbour's shadow.
      vec3 clouds(vec3 dir,vec3 background,float h,float s,float low,vec3 gold,vec3 moonlight){
        vec2 slope=dir.xz*inversesqrt(h*h+.027);
        vec2 wind=time*vec2(.00086,.00033);
        vec2 highUV=mat2(.16,.048,-.19,.096)*(slope+cloudOffset*3.)-wind*1.35;
        vec4 high=texture2D(cloudTex,highUV);
        float cirrus=smoothstep(.48,.79,high.r*.72+high.b*.28);
        background=mix(background,mix(vec3(.87,.93,1.),gold,low)*(.025+.86*day),cirrus*.19);

        vec2 base=.141*slope-wind+cloudOffset;
        vec4 curl=texture2D(cloudTex,base*2.71+wind*.79);
        vec4 detail=texture2D(cloudTex,base*9.1+wind*2.3+curl.rb*.025);
        vec2 bend=.012*(curl.rb-.5)+.003*(detail.ga-.5);
        vec2 uv=base+bend;
        vec4 layer=texture2D(cloudTex,uv);
        vec2 rise=.019*slope*(.52+layer.r);
        float bottom=dot(layer-.5,vec4(.83,.19,.30,.12));
        float top=depthAt(uv+rise)-.048;
        float bank=mix(bottom,top,smoothstep(-.108,.108,top-bottom))+
          .048*(curl.a-.5)+dot(detail.rgb-.5,vec3(.068,.045,.052));
        float rain=smoothstep(.36,.97,overcast);
        float mass=bank+.355*overcast-.052;
        float alpha=smoothstep(-.045,.117,mass);
        float airmass=1.-smoothstep(.05,.38,h);
        float shade=depthAt(uv+sun.xz*.021+rise*.27)*.6+depthAt(uv+sun.xz*.057+rise*.6)*.4;
        float depth=clamp(.5+(shade-bank)*3.3+.85*mass,0.,1.);
        float broad=smoothstep(.04,.30,mass);
        float edge=1.-smoothstep(.01,.147,mass);
        float light=(1.-depth)*(.73-.48*broad)+.43*edge;
        vec3 deep=mix(vec3(.147,.232,.359),vec3(.083,.076,.13),low);
        vec3 tint=mix(vec3(.92,.955,1.),gold,low);
        vec3 cloud=deep+tint*(light*(.98+1.5*pow(s,11.))+.04*pow(s,5.));
        cloud=mix(cloud,vec3(.072,.104,.167)*(.37+.67*(1.-broad))
          +vec3(.26,.27,.34)*light+.033*pow(s,5.),rain);
        cloud*=mix(vec3(.025,.029,.046),vec3(1.),day);
        cloud+=moonlight*(1.-.89*rain)*(.63-.39*broad)*(1.-day);
        cloud=mix(cloud,haze,airmass*.48);
        vec3 lit=mix(background,cloud,alpha);
        // Broad penumbrae projected by gaps in the upper layer through
        // haze below the bank. They converge on the live light direction.
        vec2 toSun=.141*(sun.xz*inversesqrt(sun.y*sun.y+.027)-slope);
        float gap=depthAt(uv+toSun*.37)+depthAt(uv+toSun*.54)+depthAt(uv+toSun*.76);
        lit+=gold*(.22*pow(s,7.)*day*(1.-rain)*(1.-smoothstep(-.25,.31,gap))*(1.-.82*alpha));
        float bolt=max(0.,dot(dir,flashDir));
        lit+=vec3(.59,.76,1.)*flash*(.16+.76*pow(bolt,7.)+1.8*pow(bolt,45.))*(1.04-.52*broad-.3*depth);
        return lit;
      }
      void main(){
        vec3 dir=normalize(ray);
        float h=max(dir.y,0.);
        float s=max(dot(dir,sun),0.);
        float low=1.-smoothstep(.302,.64,sun.y);
        float twilight=4.*day*(1.-day);
        vec3 gold=mix(vec3(1.,.94,.82),vec3(1.5,.515,.124),low);
        vec3 col=mix(haze,sky*vec3(.47,.63,.76),pow(smoothstep(0.,.84,h),.32));
        // Keep the photographed cirrus, but limit radiance in the plate.
        // Its fixed sunrise below the moving sun must not create a second disc.
        float az=atan(dir.z,dir.x)-atan(sun.z,sun.x);
        vec2 uv=vec2(az*.15915494+.6,asin(clamp(h*.94,.014,.999))*.31830989+.5);
        vec3 hdr=min(texture2D(panorama,uv).rgb*vec3(.096,.132,.23),vec3(.56));
        col=mix(col,hdr,day*.19);
        col+=vec3(.024,.047,.11)*(1.-day)*h;
        col+=vec3(.53,.103,.036)*(twilight+.38*day*low)*pow(s,4.)*(1.-smoothstep(.04,.73,h));
        col+=gold*(pow(s,13.)*.35+pow(s,210.)*.91+smoothstep(.99946,.99969,s)*3.25)*day;
        vec2 stars=(dir.xz/(1.+abs(dir.y)))*326.;
        float star=n((floor(stars)+.5)/256.);
        float spark=1.-smoothstep(.01,.27,length(fract(stars)-.5));
        col+=vec3(.83,.91,1.)*spark*smoothstep(.979,1.,star)*(1.-day)*.45;
        float orbit=fract(lunarDay)*6.283185;
        vec3 moonlight=moon(dir,vec3(-sin(orbit-.92),.23+.38*cos(orbit),-.83),.039,lunarDay*.449,vec3(.75,.83,1.));
        moonlight+=moon(dir,vec3(-sin(orbit-1.76),.43+.16*cos(orbit),-.42),.019,lunarDay*.898+1.,vec3(1.,.69,.43));
        col+=moonlight*(1.-day);
        col=mix(col,haze,overcast*overcast*.82);
        vec3 lit=clouds(dir,col,h,s,low,gold,moonlight);
        gl_FragColor=vec4(mix(haze,lit,smoothstep(.005,.21,h)),1.);
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(new T.SphereGeometry(116,36,16),sky);
  mesh.renderOrder=3;
  return mesh;
}
