// Matrices are column-major. World and lighting calculations are linear,
// with sRGB decoding on the color maps and encoding on the swap-chain RTV.
struct PointLight { float4 positionRange; float4 colorPower; };
cbuffer Scene : register(b0) {
    float4x4 vp;
    float4 eyeTime, fogNear, skyFar, sunDir, sunColor, ambientSky, ambientGround;
    float4 weather; // cloud cover, lightning, daylight, sky visibility
    PointLight lights[4];
};
cbuffer Surface : register(b1) {
    float4 flagsClip;
    float4 base;
    float4 emission;
    float4 repeatOffset;
};
Texture2D albedo : register(t0);
Texture2D<float> shadowMap : register(t1);
SamplerState surfaceSampler : register(s0);
SamplerComparisonState shadowSampler : register(s1);
SamplerState screenSampler : register(s2);

struct Vertex {
    float3 pos : POSITION;
    float3 normal : NORMAL;
    float2 uv : TEXCOORD;
    float4 color : COLOR;
    float4 col0 : MODEL0;
    float4 col1 : MODEL1;
    float4 col2 : MODEL2;
    float4 col3 : MODEL3;
    float4 tint : TINT;
};
struct Varying {
    float4 pos : SV_POSITION;
    float3 world : POSITION;
    float3 normal : NORMAL;
    float2 uv : TEXCOORD;
    float4 color : COLOR;
};
bool feature(uint flag) { return ((uint)flagsClip.x & flag)!=0; }

float3 sunProjection(float3 world) {
    float3 z=normalize(sunDir.xyz+0.000001);
    float3 x=normalize(cross(float3(0,0,1),z));
    float3 y=cross(z,x);
    float3x3 basis=float3x3(x,y,-z);
    float3 center=mul(basis,eyeTime.xyz);
    center.xy=round(center.xy*32.0)/32.0;
    return (mul(basis,world)-center)*float3(1.0/32,1.0/32,1.0/128)+float3(0,0,.5);
}
Varying worldVS(Vertex v) {
    Varying o;
    o.world=v.col0.xyz*v.pos.x+v.col1.xyz*v.pos.y+v.col2.xyz*v.pos.z+v.col3.xyz;
    if(feature(1024))
        o.world.xz+=float2(.024,.012)*sin(eyeTime.w*1.8+o.world.x*.6+o.world.z*.4)*saturate(v.pos.y);
    o.pos=mul(vp,float4(o.world,1));
    float3 a=v.col0.xyz, b=v.col1.xyz, c=v.col2.xyz;
    float3 n=cross(b,c)*v.normal.x+cross(c,a)*v.normal.y+cross(a,b)*v.normal.z;
    o.normal=normalize(n*sign(dot(cross(a,b),c))+float3(0,1e-9,0));
    o.uv=(feature(256)?o.world.xz*float2(1,-1):v.uv)*repeatOffset.xy+repeatOffset.zw;
    o.color=v.color*v.tint*base;
    return o;
}
Varying sunVS(Vertex v) {
    Varying o=worldVS(v);
    o.pos=float4(sunProjection(o.world),1);
    return o;
}
void sunPS(Varying p) {
    clip(albedo.Sample(surfaceSampler,p.uv).a*p.color.a-max(.001,flagsClip.y));
}
float sunlight(float3 world,float ndl) {
    float3 p=sunProjection(world);
    float edge=max(abs(p.x),abs(p.y));
    float lit=1;
    if(edge<1&&p.z>0&&p.z<1){
        float2 uv=p.xy*float2(.5,-.5)+.5;
        float depth=p.z-.00015-.00035*(1-ndl);
        float sum=0;
        [unroll] for(int y=-1;y<=1;y++) [unroll] for(int x=-1;x<=1;x++)
            sum+=shadowMap.SampleCmpLevelZero(shadowSampler,uv+float2(x,y)/2048.0,depth);
        lit=lerp(sum/9,1,smoothstep(.82,1,edge));
    }
    return lit;
}
float3 exposed(float3 c) {
    c=max(c,0);
    return saturate(c*(1+c*.16)/(1+c*.62));
}
float4 worldPS(Varying p,bool front:SV_IsFrontFace) : SV_TARGET {
    float4 diffuse=albedo.Sample(surfaceSampler,p.uv)*p.color;
    clip(diffuse.a-max(.001,flagsClip.y));
    float3 n=normalize(p.normal)*(front?1:-1);
    float3 dir=eyeTime.xyz-p.world;
    float distance=length(dir);
    dir/=max(.0001,distance);
    float3 color=diffuse.rgb;
    if(!feature(1)) {
        float rough=clamp(emission.w,.08,1);
        if(feature(512)){
            float2 ripple=sin(p.world.xz*5.8+eyeTime.w*float2(1.6,2.3))+
                          cos(p.world.zx*10.3+eyeTime.w*float2(-1.7,.7));
            n=normalize(float3(.045*ripple.x,1,.045*ripple.y));
            color=lerp(color,skyFar.rgb,.12+.56*pow(1-saturate(dot(n,dir)),4));
            rough=.15;
        }
        float3 light=lerp(ambientGround.rgb,ambientSky.rgb,n.y*.5+.5)*sunColor.w;
        float ndl=saturate(dot(n,sunDir.xyz));
        float occlusion=sunlight(p.world,ndl);
        float3 sun=sunColor.rgb*(sunDir.w*ndl*occlusion);
        light+=sun;
        [unroll] for(int i=0;i<4;i++){
            float3 delta=lights[i].positionRange.xyz-p.world;
            float d2=max(dot(delta,delta),.0001);
            float r=max(.0001,lights[i].positionRange.w);
            float fade=saturate(1-d2/(r*r));
            light+=lights[i].colorPower.rgb*lights[i].colorPower.w*fade*fade*
                saturate(dot(n,delta*rsqrt(d2)))/max(.25,d2);
        }
        float sheen=pow(saturate(dot(n,normalize(sunDir.xyz+dir))),lerp(110,6,rough));
        color=color*(.065+light*.31831)+sun*sheen*(1-rough)*.095;
    }
    color+=emission.rgb;
    if(!feature(128))color=lerp(color,fogNear.rgb,smoothstep(fogNear.w,max(fogNear.w+.01,skyFar.w),distance));
    return float4(exposed(color),diffuse.a);
}
struct Quad { float4 pos:SV_POSITION; float2 uv:TEXCOORD; };
Quad quadVS(uint id:SV_VertexID) {
    Quad o;
    o.uv=float2((id<<1)&2,id&2);
    o.pos=float4(o.uv*float2(2,-2)+float2(-1,1),0,1);
    return o;
}
float skyNoise(float2 cell) {
    float3 v=frac(float3(cell.x,cell.y,cell.x)*float3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return frac((v.x+v.y)*v.z);
}
float skyField(float2 st) {
    float2 i=floor(st),f=frac(st);
    f=f*f*(3-2*f);
    return lerp(lerp(skyNoise(i),skyNoise(i+float2(1,0)),f.x),
                lerp(skyNoise(i+float2(0,1)),skyNoise(i+1),f.x),f.y);
}
float bank(float2 st) {
    float value=0, amplitude=.49;
    [unroll] for(int i=0;i<5;i++){
        value+=amplitude*skyField(st);
        st=mul(float2x2(1.71,-1.21,1.21,1.71),st)+float2(11,29);
        amplitude*=.54;
    }
    return value;
}
float4 skyPS(Quad p):SV_TARGET {
    if(weather.w<.5)return float4(exposed(fogNear.rgb),1);
    float3 forward=normalize(vp[3].xyz);
    float3 right=vp[0].xyz, up=vp[1].xyz;
    float3 ray=normalize(forward+right*(p.uv.x*2-1)/dot(right,right)+up*(1-p.uv.y*2)/dot(up,up));
    float horizon=smoothstep(.0,.25,ray.y);
    float3 sky=lerp(fogNear.rgb,skyFar.rgb*(1.0-.41*ray.y),smoothstep(-.015,.44,ray.y));
    float sun=saturate(dot(ray,sunDir.xyz));
    float dawn=1-smoothstep(.33,.63,sunDir.y);
    float3 glow=lerp(float3(1,.92,.79),float3(1.15,.44,.16),dawn);
    float night=1-weather.z;
    sky+=glow*weather.z*(.37*pow(sun,18)+1.9*pow(sun,300)+5.2*smoothstep(.99980,.99987,sun));
    float2 stars=ray.xz/(1+abs(ray.y))*670;
    float strength=saturate(1-length(frac(stars)-.5)*3.8);
    sky+=strength*smoothstep(.997,1,skyNoise(floor(stars)))*night*horizon;
    float moon=saturate(dot(ray,normalize(float3(-.42,.43,-.78))));
    sky+=float3(.57,.75,1)*night*(.12*pow(moon,36)+smoothstep(.9986,.9989,moon));
    // Project a curved cloud layer in world space. Sample along the light
    // direction for bright rims on the sunward side of each formation.
    float2 slope=ray.xz*rsqrt(ray.y*ray.y+.027);
    float2 uv=1.5*slope+eyeTime.xz*.009-eyeTime.w*float2(.0086,.0033);
    float mass=bank(uv)+.37*weather.x;
    float cover=smoothstep(.51,.67,mass)*horizon;
    float depth=saturate(.58+3.1*(bank(uv+sunDir.xz*.13)+.37*weather.x-mass)+.91*(mass-.65));
    float rim=(1-depth)*(.62+1.2*pow(sun,10));
    float3 cloud=lerp(float3(.21,.29,.43)+glow*rim,float3(.11,.14,.2)+rim*.21,weather.x);
    cloud*=.045+.955*weather.z;
    sky=lerp(sky,cloud,cover)+weather.y*float3(.55,.69,.89)*(.3+cover*.4);
    return float4(exposed(sky),1);
}
float4 hudPS(Quad p):SV_TARGET {
    // Skia provides premultiplied sRGB. Undo that before decoding, then
    // combine with the scene in linear space in the hardware blend unit.
    float4 hud=albedo.SampleLevel(screenSampler,p.uv,0);
    float3 color=saturate(hud.rgb/max(hud.a,.00001));
    float3 linearRGB=lerp(color/12.92,pow((color+.055)/1.055,2.4),step(.04045,color));
    return float4(linearRGB,hud.a);
}
