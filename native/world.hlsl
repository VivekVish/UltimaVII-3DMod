// Final overlay shader. Scene and film shaders come from the game materials.
Texture2D albedo : register(t0);
SamplerState screenSampler : register(s0);

float4 main(float4 pos:SV_Position,float2 uv:TEXCOORD0):SV_TARGET {
    // Skia provides premultiplied sRGB. Undo that before decoding, then
    // combine with the scene in linear space in the hardware blend unit.
    float4 hud=albedo.SampleLevel(screenSampler,uv,0);
    float3 color=saturate(hud.rgb/max(hud.a,.00001));
    float3 linearRGB=lerp(color/12.92,pow((color+.055)/1.055,2.4),step(.04045,color));
    return float4(linearRGB,hud.a);
}
