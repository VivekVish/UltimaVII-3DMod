// Only the shader compiler is required. D3DCompile verifies the generated
// entry points without starting a device, window, campaign, or audio.
import assert from 'node:assert/strict'
import test from 'node:test'
import {GL} from '@luma.gl/constants'
import {compileProgram,validateProgram} from './compiler.mjs'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {registerModules} from './modules.mjs'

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

test('Compile the plasma, depth mask and both animated Guardian materials',async t=>{
  const dist=join(import.meta.dirname,'..','dist')
  registerModules(dist)
  const {createApparition}=await import('../dist/first-person/intro-render.js')
  const {createHead}=await import('../dist/first-person/guardian-head.js')
  const {Group,Object3D}=await import('three')
  const face=gunzipSync(readFileSync(join(dist,'first-person','guardian-face.bin')))
  function check(material){
    const prefix='#version 300 es\n'+Object.keys(material.defines).map(key=>'#define '+key+' 1\n').join('')
    const program=compileProgram(prefix+material.vertexShader,prefix+material.fragmentShader)
    validateProgram(program)
    assert.match(program.vs,/SV_VertexID/)
    return program.uniforms.filter(v=>v.type===GL.SAMPLER_2D_ARRAY)
  }
  let scene
  const film=createApparition({clear(){},render(s){scene=s}},
    {width:1,height:1,layers:[new Uint8Array(1)]},face)
  t.after(()=>film.dispose())
  film.draw(2,{emerge:.6,layer:2,face:0,snow:false,off:-1})
  assert.equal(scene.children.filter(o=>o.visible).length,3)
  // The geometry uses morph layers in both passes. Only the shaded head
  // also samples the installed game's animated reveal masks.
  assert.deepEqual(scene.children.map(o=>check(o.material).length).sort(),[0,1,2])
  const faceMesh=scene.children.find(o=>o.material.transparent)
  const jaw=()=>faceMesh.material.uniforms.acting.value.x
  const speech={emerge:1,layer:36,face:1,snow:false,off:-1}
  film.draw(9.1,speech)
  const open=jaw()
  assert.ok(open>.2)
  film.draw(8.1,speech)
  assert.ok(jaw()<.01)
  film.draw(9.1,speech)
  assert.equal(jaw(),open)
  assert.equal(scene.children.filter(o=>o.visible).length,2)

  const body=new Group()
  const perform=createHead(body,face)
  const head=body.children[0]
  assert.equal(check(head.material).length,1)
  perform(new Object3D(),{t:18,first:16.5})
  assert.ok(head.material.uniforms.weights.value.some(w=>w>0))
  perform(new Object3D(),{t:19.1,first:16.5})
  assert.ok(head.material.uniforms.acting.value.x<.01,'Closed M in the final warning')
})
