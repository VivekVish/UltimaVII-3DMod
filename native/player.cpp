// Node-API boundary. The native side always copies input before returning,
// including data that scene workers and the HUD reuse on the next frame.
#include <node_api.h>
#include <memory>
#include <immintrin.h>
#include "window.h"
#include "device.h"

struct Player {
    GameWindow window;
    Device gpu;
    bool hidden=false;
};
static std::unique_ptr<Player> player;

struct Args {
    napi_env env;
    napi_value v[5]{};
    size_t count=5;
    Args(napi_env e,napi_callback_info info):env(e){
        napi_get_cb_info(env,info,&count,v,nullptr,nullptr);
    }
    UINT num(size_t i) {
        uint32_t n;
        if(i>=count||napi_get_value_uint32(env,v[i],&n)!=napi_ok)throw std::runtime_error("Expected number");
        return n;
    }
    std::string text(size_t i) {
        size_t n;
        if(i>=count||napi_get_value_string_utf8(env,v[i],nullptr,0,&n)!=napi_ok)throw std::runtime_error("Expected shader source");
        std::string value(n,' ');
        napi_get_value_string_utf8(env,v[i],value.data(),n+1,&n);
        return value;
    }
    struct Data { void* ptr; UINT length; const float* floats(){return (const float*)ptr;} };
    Data array(size_t i,napi_typedarray_type expected) {
        void* ptr=nullptr; size_t n=0;
        napi_typedarray_type kind;
        if(i>=count || napi_get_typedarray_info(env,v[i],&kind,&n,&ptr,nullptr,nullptr)!=napi_ok ||
           (kind!=expected && !(expected==napi_uint8_array && kind==napi_uint8_clamped_array)) ||
           n>UINT_MAX/4 || (!ptr&&n)) throw std::runtime_error("Invalid native array");
        return {ptr,UINT(n)};
    }
};
// Apply the four bone weights to position and normal together. The bind
// matrices and indices are shared by every vertex of an animated actor.
static void skin(Args& a){
    auto v=a.array(0,napi_float32_array), joints=a.array(1,napi_uint16_array);
    auto weights=a.array(2,napi_float32_array), palette=a.array(3,napi_float32_array);
    if(v.length%12||joints.length!=v.length/3||weights.length!=joints.length||palette.length%16)
        throw std::runtime_error("Invalid actor data");
    auto* vertex=static_cast<float*>(v.ptr);
    auto* ids=static_cast<uint16_t*>(joints.ptr);
    for(UINT i=0;i<joints.length;i+=4,vertex+=12){
        __m128 x=_mm_setzero_ps(),y=x,z=x,t=x;
        for(UINT j=i;j<i+4;j++){
            float w=weights.floats()[j];
            if(w==0)continue;
            if(ids[j]>=palette.length/16)throw std::runtime_error("Invalid bone index");
            auto m=palette.floats()+ids[j]*16;
            auto weight=_mm_set1_ps(w);
            x=_mm_add_ps(x,_mm_mul_ps(weight,_mm_loadu_ps(m)));
            y=_mm_add_ps(y,_mm_mul_ps(weight,_mm_loadu_ps(m+4)));
            z=_mm_add_ps(z,_mm_mul_ps(weight,_mm_loadu_ps(m+8)));
            t=_mm_add_ps(t,_mm_mul_ps(weight,_mm_loadu_ps(m+12)));
        }
        auto transform=[&](float* p){
            return _mm_add_ps(_mm_mul_ps(x,_mm_set1_ps(p[0])),
                _mm_add_ps(_mm_mul_ps(y,_mm_set1_ps(p[1])),_mm_mul_ps(z,_mm_set1_ps(p[2]))));
        };
        auto position=_mm_add_ps(t,transform(vertex)),normal=transform(vertex+3);
        float uv=vertex[6];
        _mm_storeu_ps(vertex,position);
        _mm_storeu_ps(vertex+3,normal);
        vertex[6]=uv;
    }
}
static void morph(Args& a){
    auto v=a.array(0,napi_float32_array),base=a.array(1,napi_float32_array);
    auto delta=a.array(2,napi_float32_array);
    UINT flags=a.num(3);
    double weight=0;
    if(v.length%12||base.length!=v.length||delta.length!=v.length/4||flags>3||
       napi_get_value_double(a.env,a.v[4],&weight)!=napi_ok)
        throw std::runtime_error("Invalid morph target");
    UINT offset=flags&1?3:0;
    auto out=static_cast<float*>(v.ptr)+offset;
    auto original=base.floats()+offset;
    for(UINT i=0;i<delta.length;i+=3,out+=12,original+=12)
        for(UINT c=0;c<3;c++)out[c]+=float(weight)*(delta.floats()[i+c]-(flags&2?0:original[c]));
}
enum Op {Init,Poll,Toggle,Capture,Resize,Mesh,FreeMesh,Texture,FreeTexture,Scene,Hud,Present,Close,Skin,Morph};

template<Op op> static napi_value run(napi_env e,napi_callback_info info) {
    napi_value result=nullptr;
    try {
        Args a(e,info);
        if(op==Skin){skin(a);return nullptr;}
        if(op==Morph){morph(a);return nullptr;}
        if(op==Close){ player.reset(); return nullptr; }
        if(op==Init) {
            if(player)throw std::runtime_error("Player already initialized");
            auto p=std::make_unique<Player>();
            auto w=a.num(0),h=a.num(1);
            p->hidden=a.num(2)!=0;
            auto name=p->gpu.init(p->window.open(w,h,p->hidden),w,h,a.text(3));
            napi_create_string_utf16(e,(const char16_t*)name.c_str(),name.size(),&result);
            player=std::move(p);
            return result;
        }
        if(!player)throw std::runtime_error("Player is closed");
        auto& g=player->gpu;
        auto& window=player->window;
        if(op==Toggle)window.toggle();
        if(op==Capture)window.capture(a.num(0)!=0);
        if(op==Poll) {
            auto values=window.poll();
            void* raw; napi_value data;
            size_t n=values.size()*sizeof(int);
            if(napi_create_arraybuffer(e,n,&raw,&data)!=napi_ok)throw std::bad_alloc();
            if(n)memcpy(raw,values.data(),n);
            napi_create_typedarray(e,napi_int32_array,values.size(),data,0,&result);
        }
        if(op==Resize)g.resize(a.num(0),a.num(1));
        if(op==Mesh) {
            auto v=a.array(1,napi_float32_array),i=a.array(2,napi_uint32_array);
            g.mesh(a.num(0),v.ptr,v.length*4,i.ptr,i.length*4);
        }
        if(op==FreeMesh)g.freeMesh(a.num(0));
        if(op==Texture||op==Hud) {
            size_t i=op==Hud?0:1;
            UINT w=a.num(i),h=a.num(i+1);
            auto data=a.array(i+2,napi_uint8_array);
            if(w>16384||h>16384||data.length!=UINT64(w)*h*4)throw std::runtime_error("Invalid pixels");
            if(op==Hud)g.hud(w,h,(BYTE*)data.ptr);
            else g.texture(a.num(0),w,h,(BYTE*)data.ptr);
        }
        if(op==FreeTexture)g.freeTexture(a.num(0));
        if(op==Scene) {
            auto p=a.array(0,napi_float32_array),d=a.array(1,napi_float32_array),i=a.array(2,napi_float32_array);
            if(p.length!=80)throw std::runtime_error("Invalid lighting");
            g.scene(p.floats(),d.floats(),d.length,i.floats(),i.length);
        }
        if(op==Present) {
            void* rgba=nullptr;
            if(a.num(0)&&napi_create_buffer(e,g.bytes(),&rgba,&result)!=napi_ok)throw std::bad_alloc();
            g.present(!player->hidden,(BYTE*)rgba,a.num(0)!=2);
        }
    } catch(const std::exception& error) {
        napi_throw_error(e,nullptr,error.what());
        return nullptr;
    }
    return result;
}

NAPI_MODULE_INIT() {
#define METHOD(name,op) {#name,nullptr,run<op>,nullptr,nullptr,nullptr,napi_default,nullptr}
    napi_property_descriptor methods[]={
        METHOD(init,Init),METHOD(poll,Poll),METHOD(toggle,Toggle),METHOD(capture,Capture),METHOD(resize,Resize),
        METHOD(mesh,Mesh),METHOD(freeMesh,FreeMesh),METHOD(texture,Texture),METHOD(freeTexture,FreeTexture),
        METHOD(scene,Scene),METHOD(hud,Hud),METHOD(present,Present),METHOD(close,Close),
        METHOD(skin,Skin),METHOD(morph,Morph)
    };
    napi_define_properties(env,exports,std::size(methods),methods);
    napi_add_env_cleanup_hook(env,[](void*){player.reset();},nullptr);
    return exports;
}
