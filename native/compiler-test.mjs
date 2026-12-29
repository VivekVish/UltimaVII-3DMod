// Only the shader compiler is required. D3DCompile verifies the generated
// entry points without starting a device, window, campaign, or audio.
import assert from 'node:assert/strict'
import test from 'node:test'
import {GL} from '@luma.gl/constants'
import {compileProgram,validateProgram} from './compiler.mjs'
import {createRenderer} from '../dist/first-person/intro-render.js'

const header='#version 300 es\nprecision highp float;\n'
function link(v,f,locations){
  const result=compileProgram(header+v,header+f,locations)
  validateProgram(result)
  return result
}

test('Shared constants, struct arrays and matrix attributes use stable byte offsets',()=>{
  const p=link(`
    in mat4 instanceMatrix;
    in vec3 position;
    in vec3 normal;
    uniform mat4 projectionMatrix;
    uniform float t;
    out vec2 v;
    flat out vec3 tint;
    void main(){
      gl_Position=projectionMatrix*instanceMatrix*vec4(position,t);
      v=position.xy;
      tint=vec3(float(gl_InstanceID));
    }`,`
    struct Light { vec3 dir; vec3 rgb; float intensity; };
    uniform Light lights[2];
    uniform float t;
    uniform mat3 transforms[2];
    uniform int index;
    flat in vec3 tint;
    in vec3 unused;
    in vec2 v;
    out vec4 color;
    void main(){
      Light l=lights[index];
      color=vec4(tint+l.rgb*dot(l.dir,transforms[0]*vec3(v,t)),l.intensity);
    }`,{position:0})
  assert.equal(p.attributes.length,2)
  assert.equal(p.attributes.find(v=>v.name==='position').location,0)
  assert.equal(p.attributes.find(v=>v.name==='instanceMatrix').location,1)
  assert.equal(p.uniforms.filter(v=>v.name==='t').length,1)
  const field=name=>p.uniforms.find(v=>v.name===name)
  assert.equal(field('lights[0].rgb').offset-field('lights[0].dir').offset,16)
  assert.equal(field('lights[1].intensity').offset-field('lights[0].dir').offset,60)
  assert.equal(field('transforms[0]').stride,48)
  assert.equal(field('transforms[0]').size,2)
  assert.match(p.vs,/TEXCOORD4/)
  assert.match(p.vs,/gl_Position.y = -gl_Position.y/)
  assert.match(p.vs,/gl_Position.z = \(gl_Position.z \+ gl_Position.w\) \* 0.5/)
  assert.match(p.vs,/SV_InstanceID/)
  assert.match(p.ps,/packoffset/)
  assert.ok(!p.gs)
})

test('Point sprites preserve varying interpolation, depth samplers and texture arrays',()=>{
  const p=link(`
    in vec3 position;
    uniform highp sampler2DArray morphs;
    out vec3 tint;
    void main(){
      vec3 v=texelFetch(morphs,ivec3(gl_VertexID,0,1),0).xyz;
      gl_Position=vec4(position+v,1.);
      gl_PointSize=14.;
      tint=position;
    }`,`
    uniform highp sampler2DArrayShadow depth;
    uniform sampler2D colors[2];
    in vec3 tint;
    out vec4 color;
    void main(){
      color=vec4(tint,1.)*texture(colors[1],gl_PointCoord)
        *texture(depth,vec4(gl_PointCoord,1.,.45));
    }`)
  const field=name=>p.uniforms.find(v=>v.name===name)
  assert.equal(field('morphs').type,GL.SAMPLER_2D_ARRAY)
  assert.equal(field('depth').type,GL.SAMPLER_2D_ARRAY_SHADOW)
  assert.equal(field('colors[0]').size,2)
  assert.equal(new Set(p.uniforms.map(v=>v.unit)).size,3)
  assert.match(p.ps,/SamplerComparisonState/)
  assert.match(p.vs,/SV_VertexID/)
  assert.match(p.gs,/maxvertexcount\(4\)/)
  // The ending-hall dust shader reads its tint first. GS and PS must
  // still agree on register order for the generated point coordinates.
  for(const stage of [p.gs,p.ps])
    assert.match(stage,/u7PointCoord : TEXCOORD0;\s+float3 tint : TEXCOORD1;/)
  assert.ok(p.viewportOffset+8<=p.byteLength)
})

test('The introduction scenery, plasma and portrait compile with their original GLSL',()=>{
  const programs=[]
  const commands=new Proxy({
    createProgram:()=>[],createShader:()=>({}),shaderSource:(s,text)=>{s.text=text},
    attachShader:(program,shader)=>program.push(shader.text),
    linkProgram:pair=>programs.push(compileProgram(...pair)),
    getShaderParameter:()=>true,getProgramParameter:()=>true
  },{get:(obj,key)=>obj[key]??(()=>{})})
  createRenderer({getContext:()=>commands},{width:1,height:1,layers:[],profile:[0]},
    {width:1,height:1,pixels:new Uint8Array(4)}).dispose()
  assert.equal(programs.length,3)
  for(const p of programs){
    validateProgram(p)
    assert.match(p.vs,/SV_VertexID/)
  }
  assert.ok(programs[1].uniforms.some(v=>v.type===GL.SAMPLER_2D_ARRAY))
  assert.ok(programs[2].uniforms.some(v=>v.name==='plates'&&v.type===GL.SAMPLER_2D))
})
