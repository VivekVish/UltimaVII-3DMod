// Node-API boundary. The native side always copies input before returning,
// including data that scene workers and the HUD reuse on the next frame.
#include <node_api.h>
#include <memory>
#include "window.h"
#include "device.h"
#include "raster.h"

struct Player {
    GameWindow window;
    Device gpu;
    std::unique_ptr<Raster> raster;
    bool hidden=false;
};
// A shader worker may use D3DCompile without a window or device. Its
// environment cleanup must never release the game thread's player.
static thread_local std::unique_ptr<Player> player;

// A normal Windows timeout can round a short wait up to an entire frame.
// Arm the timer before queuing the wait so engine timers and audio callbacks
// can keep running on the JS thread. Each wait owns its handle until completion.
struct FrameWait {
    HANDLE timer=CreateWaitableTimerExW(nullptr,nullptr,CREATE_WAITABLE_TIMER_HIGH_RESOLUTION,
                                       TIMER_MODIFY_STATE|SYNCHRONIZE);
    napi_async_work work=nullptr;
    napi_deferred done=nullptr;
    ~FrameWait(){if(timer)CloseHandle(timer);}

    static void wait(napi_env,void* data) {
        WaitForSingleObject(static_cast<FrameWait*>(data)->timer,INFINITE);
    }
    static void complete(napi_env env,napi_status,void* data) {
        std::unique_ptr<FrameWait> frame(static_cast<FrameWait*>(data));
        napi_value value;
        napi_get_undefined(env,&value);
        napi_resolve_deferred(env,frame->done,value);
        napi_delete_async_work(env,frame->work);
    }
    static napi_value start(napi_env env,UINT microseconds) {
        auto frame=std::make_unique<FrameWait>();
        LARGE_INTEGER due;
        due.QuadPart=-10LL*microseconds;
        // Older Windows versions can fall back to the JS timer.
        if(!frame->timer||!SetWaitableTimer(frame->timer,&due,0,nullptr,nullptr,FALSE))return nullptr;
        napi_value name,promise;
        if(napi_create_string_utf8(env,"frame",NAPI_AUTO_LENGTH,&name)!=napi_ok||
           napi_create_promise(env,&frame->done,&promise)!=napi_ok||
           napi_create_async_work(env,nullptr,name,wait,complete,frame.get(),&frame->work)!=napi_ok)
            throw std::runtime_error("Cannot create frame timer");
        if(napi_queue_async_work(env,frame->work)!=napi_ok){
            napi_delete_async_work(env,frame->work);
            throw std::runtime_error("Cannot queue frame timer");
        }
        frame.release();
        return promise;
    }
};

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
    struct Data { void* ptr; UINT length; };
    Data array(size_t i,napi_typedarray_type expected) {
        void* ptr=nullptr; size_t n=0;
        napi_typedarray_type kind;
        if(i>=count || napi_get_typedarray_info(env,v[i],&kind,&n,&ptr,nullptr,nullptr)!=napi_ok ||
           (kind!=expected && !(expected==napi_uint8_array && kind==napi_uint8_clamped_array)) ||
           n>UINT_MAX/4 || (!ptr&&n)) throw std::runtime_error("Invalid native array");
        return {ptr,UINT(n)};
    }
};
enum Op {Init,Poll,Toggle,Capture,Resize,Hud,Present,Close,Compile,Program,Stream,Samples,Warm,PipelineStats,ConfirmQuit,WaitFrame};

template<Op op> static napi_value run(napi_env e,napi_callback_info info) {
    napi_value result=nullptr;
    try {
        Args a(e,info);
        if(op==Close){ player.reset(); return nullptr; }
        if(op==Init) {
            if(player)throw std::runtime_error("Player already initialized");
            auto p=std::make_unique<Player>();
            auto w=a.num(0),h=a.num(1);
            p->hidden=a.num(2)!=0;
            auto name=p->gpu.init(p->window.open(w,h,p->hidden),w,h);
            p->raster=std::make_unique<Raster>(p->gpu,a.text(3));
            napi_create_string_utf16(e,(const char16_t*)name.c_str(),name.size(),&result);
            player=std::move(p);
            return result;
        }
        if(!player&&op!=Compile)throw std::runtime_error("Player is closed");
        if(op==WaitFrame)return FrameWait::start(e,a.num(0));
        if(op==Compile||op==Stream){
            std::vector<BYTE> output;
            if(op==Compile){
                if(player)player->window.pump();
                output=Raster::compile(a.text(0),a.num(1));
            }
            else{
                auto packet=a.array(0,napi_uint32_array);
                auto data=a.count>1?a.array(1,napi_uint8_array):Args::Data{};
                const auto before=player->raster->pipelineStats().lazy;
                output=player->raster->execute((UINT*)packet.ptr,packet.length,(BYTE*)data.ptr,data.length);
                if(before!=player->raster->pipelineStats().lazy)napi_get_boolean(e,true,&result);
            }
            if(!output.empty()&&napi_create_buffer_copy(e,output.size(),output.data(),nullptr,&result)!=napi_ok)throw std::bad_alloc();
            return result;
        }
        auto& g=player->gpu;
        auto& window=player->window;
        if(op==Program){
            auto bytes=[&](UINT i){
                auto data=a.array(i,napi_uint8_array);
                auto ptr=(BYTE*)data.ptr;
                return data.length?std::vector<BYTE>(ptr,ptr+data.length):std::vector<BYTE>{};
            };
            player->raster->program(a.num(0),bytes(1),bytes(2),bytes(3));
        }
        if(op==Warm){
            window.pump();
            auto packet=a.array(0,napi_uint32_array);
            const bool created=player->raster->warm((const UINT*)packet.ptr,packet.length);
            napi_get_boolean(e,created,&result);
        }
        if(op==PipelineStats){
            const auto counts=player->raster->pipelineStats();
            napi_create_object(e,&result);
            auto add=[&](const char* key,UINT count){
                napi_value value;
                napi_create_uint32(e,count,&value);
                napi_set_named_property(e,result,key,value);
            };
            add("warmed",counts.warmed);
            add("lazy",counts.lazy);
            add("fullscreen",counts.fullscreen);
            add("presented",g.presentCount());
        }
        if(op==Toggle)window.toggle();
        if(op==ConfirmQuit)napi_get_boolean(e,window.confirmQuit(),&result);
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
        if(op==Samples)napi_create_uint32(e,g.sampleCount(),&result);
        if(op==Hud) {
            UINT w=a.num(0),h=a.num(1);
            auto data=a.array(2,napi_uint8_array);
            if(!w||!h||w>16384||h>16384||data.length!=UINT64(w)*h*4)throw std::runtime_error("Invalid pixels");
            player->raster->hud(w,h,(BYTE*)data.ptr,a.count>3?a.num(3):0);
        }
        if(op==Present) {
            // Mode 2 is an offscreen save thumbnail. The next game frame
            // will repaint the same back buffer with the HUD before display.
            const UINT mode=a.num(0);
            const bool display=mode!=2;
            void* rgba=nullptr;
            if(mode&&napi_create_buffer(e,g.bytes(),&rgba,&result)!=napi_ok)throw std::bad_alloc();
            player->raster->compose(display);
            g.finish(display,!player->hidden,(BYTE*)rgba);
            if(getenv("U7_DX12_DEBUG"))g.report();
        }
    } catch(const std::exception& error) {
        if(player)player->gpu.report();
        napi_throw_error(e,nullptr,error.what());
        return nullptr;
    }
    return result;
}

NAPI_MODULE_INIT() {
#define METHOD(name,op) {#name,nullptr,run<op>,nullptr,nullptr,nullptr,napi_default,nullptr}
    napi_property_descriptor methods[]={
        METHOD(init,Init),METHOD(poll,Poll),METHOD(toggle,Toggle),METHOD(capture,Capture),METHOD(resize,Resize),
        METHOD(compile,Compile),METHOD(program,Program),METHOD(stream,Stream),
        METHOD(warm,Warm),METHOD(pipelineStats,PipelineStats),METHOD(confirmQuit,ConfirmQuit),
        METHOD(waitFrame,WaitFrame),
        METHOD(samples,Samples),METHOD(hud,Hud),METHOD(present,Present),METHOD(close,Close)
    };
    napi_define_properties(env,exports,std::size(methods),methods);
    napi_add_env_cleanup_hook(env,[](void*){player.reset();},nullptr);
    return exports;
}
