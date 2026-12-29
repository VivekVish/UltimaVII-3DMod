// Final overlay shader. Scene and film shaders come from the game materials.
Texture2D albedo : register(t0);
Texture2D vignette : register(t1);
Texture2D compass : register(t2);
SamplerState screenSampler : register(s0);

float4 main(float4 pos:SV_Position,float2 uv:TEXCOORD0):SV_TARGET {
    // The heading strip has transparent padding on all sides. Clamp to
    // that padding outside the strip, pinned at 4% of the window height.
    float2 offset=(uv-float2(.5,.04))/float2(ddx(uv.x),ddy(uv.y));
    uint w,h;
    compass.GetDimensions(w,h);
    float2 stripSize=max(float2(w,h),1); // Null texture when the compass is hidden.
    float4 dial=compass.SampleLevel(screenSampler,offset/stripSize+float2(.5,.25),0);
    float4 under=dial+(1-dial.a)*vignette.SampleLevel(screenSampler,uv,0);
    float4 hud=albedo.SampleLevel(screenSampler,uv,0);
    hud+=(1-hud.a)*under;
    // Skia provides premultiplied sRGB. Undo that before decoding, then
    // combine with the scene in linear space in the hardware blend unit.
    float3 color=saturate(hud.rgb/max(hud.a,.00001));
    float3 linearRGB=lerp(color/12.92,pow((color+.055)/1.055,2.4),step(.04045,color));
    return float4(linearRGB,hud.a);
}
