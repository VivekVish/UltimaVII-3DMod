// SPIRV-Cross is built as a separate Node addon. No shader tool processes
// or temporary shader files are required while the game is running.
#include <node_api.h>
#include "spirv_hlsl.hpp"
#include <d3dcompiler.h>
#include <stdexcept>
#include <string>
#include <vector>

using namespace spirv_cross;
using std::string;

struct Args {
    napi_env env;
    napi_value argv[2]{};
    Args(napi_env e,napi_callback_info info):env(e){
        size_t n=2;
        napi_get_cb_info(e,info,&n,argv,nullptr,nullptr);
    }
    std::vector<uint32_t> words(size_t i) const {
        napi_typedarray_type kind;
        void* data=nullptr;
        size_t length=0;
        if(napi_get_typedarray_info(env,argv[i],&kind,&length,&data,nullptr,nullptr)!=napi_ok||kind!=napi_uint32_array)
            throw std::runtime_error("Expected SPIR-V or resource assignments");
        auto p=static_cast<uint32_t*>(data);
        return length?std::vector<uint32_t>(p,p+length):std::vector<uint32_t>();
    }
    string text(size_t i) const {
        size_t n;
        if(napi_get_value_string_utf8(env,argv[i],nullptr,0,&n)!=napi_ok)throw std::runtime_error("Expected shader source");
        string s(n,'\0');
        napi_get_value_string_utf8(env,argv[i],s.data(),n+1,&n);
        return s;
    }
    napi_value js(const string& s) const {napi_value v;napi_create_string_utf8(env,s.data(),s.size(),&v);return v;}
    napi_value js(uint32_t u) const {napi_value v;napi_create_uint32(env,u,&v);return v;}
    napi_value array() const {napi_value v;napi_create_array(env,&v);return v;}
    napi_value object() const {napi_value v;napi_create_object(env,&v);return v;}
    void add(napi_value dst,const char* key,napi_value v) const {napi_set_named_property(env,dst,key,v);}
    void push(napi_value dst,napi_value v) const {
        uint32_t n=0;
        napi_get_array_length(env,dst,&n);
        napi_set_element(env,dst,n,v);
    }
};

static napi_value describe(const Args& a,CompilerHLSL& compiler,const SPIRType& t,const string& name){
    auto item=a.object();
    a.add(item,"name",a.js(name));
    if(!t.array.empty()){
        if(t.array.size()!=1||!t.array_size_literal[0])throw std::runtime_error("Unsupported dimensions for "+name);
        a.add(item,"count",a.js(t.array[0]));
    }
    if(t.basetype==SPIRType::Struct){
        auto members=a.array();
        for(uint32_t i=0;i<t.member_types.size();i++)
            a.push(members,describe(a,compiler,compiler.get_type(t.member_types[i]),compiler.get_member_name(t.self,i)));
        a.add(item,"members",members);
        return item;
    }
    auto base=t.basetype;
    if(base==SPIRType::SampledImage){
        base=compiler.get_type(t.image.type).basetype;
        const char* dim=t.image.dim==spv::Dim2D?"2D":t.image.dim==spv::DimCube?"Cube":t.image.dim==spv::Dim3D?"3D":nullptr;
        if(!dim)throw std::runtime_error("Unsupported texture dimension for "+name);
        a.add(item,"sampler",a.js(string(dim)+(t.image.arrayed?"Array":"")+(t.image.depth?"Shadow":"")));
    }
    const char* scalar=base==SPIRType::Float?"float":base==SPIRType::Int?"int":base==SPIRType::UInt?"uint":
        base==SPIRType::Boolean?"bool":nullptr;
    if(!scalar)throw std::runtime_error("Unsupported GLSL type for "+name);
    a.add(item,"base",a.js(string(scalar)));
    a.add(item,"columns",a.js(t.columns));
    a.add(item,"rows",a.js(t.vecsize));
    return item;
}

static napi_value reflect(const Args& a){
    CompilerHLSL compiler(a.words(0));
    auto resources=compiler.get_shader_resources(compiler.get_active_interface_variables());
    if(!resources.uniform_buffers.empty())throw std::runtime_error("Explicit GLSL uniform blocks need separate buffer bindings");
    auto out=a.object();
    auto variables=[&](const char* key,const auto& list){
        auto entries=a.array();
        for(const auto& v:list){
            auto item=describe(a,compiler,compiler.get_type(v.type_id),v.name);
            a.add(item,"id",a.js(v.id));
            a.add(item,"location",a.js(compiler.get_decoration(v.id,spv::DecorationLocation)));
            a.push(entries,item);
        }
        a.add(out,key,entries);
    };
    variables("inputs",resources.stage_inputs);
    variables("outputs",resources.stage_outputs);
    variables("uniforms",resources.gl_plain_uniforms);
    variables("textures",resources.sampled_images);
    return out;
}

static napi_value translate(const Args& a){
    CompilerHLSL compiler(a.words(0));
    auto active=compiler.get_active_interface_variables();
    // OpenGL targets SPIR-V 1.0, whose interface lists also contain unused
    // declarations. The HLSL writer otherwise assigns semantics to them,
    // which can alias live inputs when stages have different active sets.
    const auto resources=compiler.get_shader_resources();
    for(const auto& v:resources.stage_inputs)if(!active.count(v.id))compiler.set_remapped_variable_state(v.id,true);
    for(const auto& v:resources.stage_outputs)if(!active.count(v.id))compiler.set_remapped_variable_state(v.id,true);
    compiler.set_enabled_interface_variables(std::move(active));
    auto hlsl=compiler.get_hlsl_options();
    hlsl.shader_model=51;
    hlsl.flatten_matrix_vertex_input_semantics=true;
    compiler.set_hlsl_options(hlsl);
    auto opts=compiler.get_common_options();
    opts.vertex.flip_vert_y=true;
    opts.vertex.fixup_clipspace=true;
    compiler.set_common_options(opts);
    auto assignments=a.words(1);
    if(assignments.size()%3)throw std::runtime_error("Incomplete shader binding");
    for(size_t i=0;i<assignments.size();i+=3){
        uint32_t id=assignments[i],kind=assignments[i+1],value=assignments[i+2];
        switch(kind){
        case 0:
            compiler.set_decoration(id,spv::DecorationLocation,value);
            break;
        case 1:
            compiler.set_decoration(id,spv::DecorationBinding,value);
            compiler.set_name(id,"u7Texture"+std::to_string(value));
            break;
        case 2:
            compiler.unset_decoration(id,spv::DecorationBinding);
            compiler.set_name(id,"u7Constant"+std::to_string(value));
            break;
        default:throw std::runtime_error("Invalid shader binding");
        }
    }
    return a.js(compiler.compile());
}

// Used by compiler-test.mjs to verify the generated source on Windows.
static napi_value validate(const Args& a){
    auto source=a.text(0),profile=a.text(1);
    ID3DBlob *code=nullptr,*errors=nullptr;
    HRESULT hr=D3DCompile(source.data(),source.size(),"generated",nullptr,nullptr,"main",profile.c_str(),
        D3DCOMPILE_ENABLE_STRICTNESS,0,&code,&errors);
    string log;
    if(errors){
        log=static_cast<const char*>(errors->GetBufferPointer());
        errors->Release();
    }
    if(code)code->Release();
    if(FAILED(hr))throw std::runtime_error(log.empty()?"D3DCompile failed":log);
    return a.js(log);
}

template<napi_value (*fn)(const Args&)>
static napi_value invoke(napi_env env,napi_callback_info info){
    try{return fn(Args(env,info));}
    catch(const std::exception& e){napi_throw_error(env,nullptr,e.what());return nullptr;}
}
NAPI_MODULE_INIT(){
    napi_property_descriptor methods[]={
        {"reflect",nullptr,invoke<reflect>,nullptr,nullptr,nullptr,napi_default,nullptr},
        {"translate",nullptr,invoke<translate>,nullptr,nullptr,nullptr,napi_default,nullptr},
        {"validate",nullptr,invoke<validate>,nullptr,nullptr,nullptr,napi_default,nullptr}
    };
    napi_define_properties(env,exports,sizeof(methods)/sizeof(methods[0]),methods);
    return exports;
}
