// The game links each complete pair of expanded GLSL stages synchronously.
// glslang parses the source and preprocessor, SPIRV-Cross generates SM 5.1.
import {createRequire} from 'node:module'
import {GL} from '@luma.gl/constants'

const cross=createRequire(import.meta.url)('../build/dx12/compiler.node')
// Use the synchronous entry points from the pinned glslang-wasm 1.2.2
// Emscripten module after its one-time asynchronous initialization.
const {default:load}=await import(new URL('./glslang.js',import.meta.resolve('glslang-wasm')))
const glsl=await load({print(){},printErr(){}})
if(!glsl._initialize())throw Error('Could not initialize glslang')

function parse(source,vertex){
  const version=/^[ \t]*#[ \t]*version\b[^\n]*/m
  const point=vertex?'gl_PointSize':'gl_PointCoord'
  const usesPoint=source.includes(point)
  if(usesPoint)source=source.replaceAll(point,vertex?'u7PointSize':'u7PointCoord')
  // OpenGL SPIR-V requires ES 3.10. Keep ES precision and preprocessor
  // semantics, and preserve the original source line numbers in diagnostics.
  const declaration=usesPoint?(vertex?'out highp float u7PointSize;':'in highp vec2 u7PointCoord;'):''
  // glslang reserves "average" in 3.10. Three's common chunk defines a
  // scalar helper with this name in 3.00.
  const text='#version 310 es\n#define average u7Average\n'+declaration+'\n#line 1\n'+source.replace(version,'')
  const src=glsl.stringToNewUTF8(text),empty=glsl.stringToNewUTF8('')
  try{
    // EShLangVertex/EShLangFragment, OpenGL rules, SPIR-V 1.0, auto-map.
    const log=glsl.UTF8ToString(glsl._check(src,empty,vertex?0:4,1,100,1,0,empty,0,0x10000,0,0,1,1))
    const length=glsl._spirvLength(),start=glsl._spirvData()/4
    if(!length||log.includes('ERROR:'))throw Error((vertex?'Vertex':'Fragment')+' shader\n'+log)
    const words=glsl.HEAPU32.slice(start,start+length)
    return {...cross.reflect(words),words,bindings:[]}
  }finally{
    glsl._free(src)
    glsl._free(empty)
  }
}

function glType(v){
  const scalar=v.base==='uint'?'UNSIGNED_INT':v.base.toUpperCase()
  let key=scalar
  if(v.sampler){
    const suffix=v.sampler.replace('Array','_ARRAY').replace('Shadow','_SHADOW').toUpperCase()
    key=(scalar==='FLOAT'?'':scalar+'_')+'SAMPLER_'+suffix
  }else if(v.columns>1){
    key+='_MAT'+v.columns+(v.rows===v.columns?'':'x'+v.rows)
  }else if(v.rows>1)key+='_VEC'+v.rows
  const type=GL[key]
  if(type===undefined)throw Error('Unsupported GLSL input '+v.name+' ('+key+')')
  return type
}

const slots=v=>v.columns*(v.count??1)
function attributes(stage,requested){
  const bound=requested instanceof Map?requested:new Map(Object.entries(requested))
  const used=new Set(),result=[]
  // Apply bindAttribLocation first, then fit remaining arrays and matrices
  // into contiguous TEXCOORD slots in source order.
  stage.inputs.sort((a,b)=>Number(bound.has(b.name))-Number(bound.has(a.name))||a.location-b.location)
  for(const v of stage.inputs){
    let location=bound.get(v.name)??v.location
    const free=()=>{for(let j=0;j<slots(v);j++)if(used.has(location+j))return false;return true}
    if(!free()){
      if(bound.has(v.name))throw Error('Overlapping attribute '+v.name)
      for(location=0;!free();location++);
    }
    for(let j=0;j<slots(v);j++)used.add(location+j)
    stage.bindings.push(v.id,0,location)
    result.push({name:v.name,type:glType(v),size:v.count??1,location})
  }
  return result
}

function varyings(vertex,fragment){
  let location=0
  const outputs=new Map(vertex.outputs.map(v=>[v.name,v]))
  let coord=-1
  // The generated point quad adds u7PointCoord as the first VS/GS field.
  // FXC assigns physical registers in declaration order, so the PS must
  // start with it too, even if a fragment reads another varying first.
  fragment.inputs.sort((a,b)=>Number(b.name==='u7PointCoord')-Number(a.name==='u7PointCoord'))
  for(const input of fragment.inputs){
    const output=outputs.get(input.name)
    if(input.name==='u7PointCoord')coord=location
    else{
      if(!output||glType(output)!==glType(input)||slots(input)!==slots(output))
        throw Error('Unmatched varying '+input.name)
      vertex.bindings.push(output.id,0,location)
      outputs.delete(input.name)
    }
    fragment.bindings.push(input.id,0,location)
    location+=slots(input)
  }
  for(const output of outputs.values()){
    vertex.bindings.push(output.id,0,location)
    location+=slots(output)
  }
  return {coord,size:outputs.has('u7PointSize')}
}

const row=n=>(n+15)&~15
// HLSL cbuffer scalar/vector members can share a 16-byte register. Arrays,
// matrices and structures start new registers. Emit individual WebGL names
// for struct leaves so Three can address lights[0].color etc. directly.
function fields(v,name,offset,uniforms){
  const size=v.count??1
  if(v.members){
    offset=row(offset)
    for(let i=0;i<size;i++){
      const prefix=v.count?name+'['+i+'].':name+'.'
      for(const member of v.members)offset=fields(member,prefix+member.name,offset,uniforms)
      offset=row(offset)
    }
    return offset
  }
  const stride=v.columns*16
  if(v.count||v.columns>1||(offset&15)+v.rows*4>16)offset=row(offset)
  uniforms.push({name:name+(v.count?'[0]':''),type:glType(v),size,offset,stride})
  return offset+(size-1)*stride+(v.columns-1)*16+v.rows*4
}

function layout(stages,points){
  let bytes=0,units=0
  const constants=new Map(),textures=new Map(),uniforms=[]
  for(const stage of stages){
    for(const v of stage.uniforms){
      if(!constants.has(v.name)){
        constants.set(v.name,bytes/16)
        bytes=row(fields(v,v.name,bytes,uniforms))
      }
      stage.bindings.push(v.id,2,constants.get(v.name))
    }
    for(const v of stage.textures){
      if(!textures.has(v.name)){
        const size=v.count??1
        textures.set(v.name,units)
        uniforms.push({name:v.name+(v.count?'[0]':''),type:glType(v),size,unit:units})
        units+=size
      }
      stage.bindings.push(v.id,1,textures.get(v.name))
    }
  }
  const viewportOffset=points?bytes:undefined
  if(points)bytes+=16
  if(units>32||bytes>65536)throw Error('Shader resource limits exceeded')
  return {uniforms,byteLength:Math.max(bytes,16),viewportOffset}
}

function hlsl(stage){
  const source=cross.translate(stage.words,new Uint32Array(stage.bindings))
  const records=[]
  const decl=/^uniform (\w+ u7Constant(\d+)(?:\[\d+\])?);$/gm
  let at
  const text=source.replace(decl,(_,field,index,start)=>{
    at??=start
    records.push('    '+field+' : packoffset(c'+index+');')
    return ''
  })
  if(records.length!==stage.uniforms.length)throw Error('Missing constant layout in generated HLSL')
  if(!records.length)return text
  // SPIRV-Cross transposes matrix operations in HLSL. Each GLSL column
  // becomes an HLSL row, with the same 16-byte spacing in memory.
  const block='cbuffer Constants : register(b0)\n{\n'+records.join('\n')+'\n};\n'
  return '#pragma pack_matrix(row_major)\n'+text.slice(0,at)+block+text.slice(at)
}

function pointShader(result,point){
  // Expand after vertex processing so vertex IDs, attributes and all user
  // varyings refer to the original point. This path also handles indexed draws.
  if(point.coord>=0){
    result.vs=result.vs.replace('struct SPIRV_Cross_Output\n{',
      'struct SPIRV_Cross_Output\n{\n    float2 u7PointCoord : TEXCOORD'+point.coord+';')
      .replace('return stage_output;', 'stage_output.u7PointCoord = 0;\n    return stage_output;')
  }
  const signature=result.vs.match(/struct SPIRV_Cross_Output\s*\{[^}]+\};/)[0]
  return `${signature}
cbuffer Constants : register(b0) { float2 viewport : packoffset(c${result.viewportOffset/16}); };
[maxvertexcount(4)]
void main(point SPIRV_Cross_Output inputPoints[1], inout TriangleStream<SPIRV_Cross_Output> outputStream)
{
    SPIRV_Cross_Output v = inputPoints[0];
    float4 center = v.gl_Position;
    float2 radius = ${point.size?'v.u7PointSize':'1.0'} * center.w / viewport;
    [unroll] for (int i = 0; i < 4; ++i)
    {
        float2 uv = float2(i & 1, i >> 1);
        v.gl_Position.xy = center.xy + (2.0 * uv - 1.0) * radius;
        ${point.coord>=0?'v.u7PointCoord = uv;':''}
        outputStream.Append(v);
    }
}`
}

export function compileProgram(vertexSource,fragmentSource,attribLocations={}){
  const vertex=parse(vertexSource,true),fragment=parse(fragmentSource,false)
  const inputs=attributes(vertex,attribLocations),point=varyings(vertex,fragment)
  const points=point.size||point.coord>=0
  const result={attributes:inputs,...layout([vertex,fragment],points),vs:hlsl(vertex),ps:hlsl(fragment)}
  if(points)result.gs=pointShader(result,point)
  return result
}

export function validateProgram(program){
  const warnings=[]
  for(const key of ['vs','ps','gs'])if(program[key]){
    const message=cross.validate(program[key],key+'_5_1')
    if(message)warnings.push(message)
  }
  return warnings
}
