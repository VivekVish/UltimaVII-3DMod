#pragma once
#include <d3d12.h>
#include <d3d12sdklayers.h>
#include <dxgi1_6.h>
#include <d3dcompiler.h>
#include <wrl/client.h>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>
#include <unordered_map>
#include <algorithm>
#include <stdexcept>

using Microsoft::WRL::ComPtr;
using Resource=ComPtr<ID3D12Resource>;
inline void check(HRESULT result,const char* op) {
    if(FAILED(result)) {
        char text[160];
        snprintf(text,sizeof(text),"%s failed (0x%08lx)",op,(unsigned long)result);
        throw std::runtime_error(text);
    }
}
#define DX(op) check((op),#op)

class Device {
    friend class Raster;
    static constexpr UINT Frames=2;
    static constexpr auto Color=DXGI_FORMAT_R8G8B8A8_UNORM;
    static constexpr auto SRGB=DXGI_FORMAT_R8G8B8A8_UNORM_SRGB;
    static constexpr auto Display=D3D12_RESOURCE_STATE_PRESENT;
    static constexpr auto CopyIn=D3D12_RESOURCE_STATE_COPY_DEST;
    static constexpr auto CopyOut=D3D12_RESOURCE_STATE_COPY_SOURCE;
    UINT width=0,height=0;
    ComPtr<ID3D12Device> device;
    ComPtr<IDXGISwapChain3> swap;
    ComPtr<ID3D12CommandQueue> queue;
    ComPtr<ID3D12GraphicsCommandList> list;
    ComPtr<ID3D12DescriptorHeap> rtv;
    ComPtr<ID3D12Fence> fence;
    HANDLE done=nullptr;
    UINT64 serial=0;
    UINT rStep=0,dStep=0,sStep=0;
    UINT samples=1;
    struct Frame {
        ComPtr<ID3D12CommandAllocator> allocator;
        Resource target;
        std::vector<Resource> retired;
        UINT64 complete=0;
    } frames[Frames];
    Frame* frame=nullptr;
    UINT index=0;
    static void require(bool ok,const char* reason) {if(!ok)throw std::runtime_error(reason);}

    D3D12_CPU_DESCRIPTOR_HANDLE cpu(ID3D12DescriptorHeap* heap,UINT n,UINT size) {
        return {heap->GetCPUDescriptorHandleForHeapStart().ptr+size_t(n)*size};
    }
    void barrier(ID3D12Resource* res,D3D12_RESOURCE_STATES before,D3D12_RESOURCE_STATES after) {
        D3D12_RESOURCE_BARRIER b{};
        b.Type=D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
        b.Transition={res,D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES,before,after};
        list->ResourceBarrier(1,&b);
    }
    Resource allocate(D3D12_HEAP_TYPE type,D3D12_RESOURCE_DESC desc,D3D12_RESOURCE_STATES state,
                      D3D12_CLEAR_VALUE* clear=nullptr) {
        D3D12_HEAP_PROPERTIES h{};
        h.Type=type; h.CreationNodeMask=h.VisibleNodeMask=1;
        Resource result;
        DX(device->CreateCommittedResource(&h,D3D12_HEAP_FLAG_NONE,&desc,state,clear,IID_PPV_ARGS(&result)));
        return result;
    }
    Resource buffer(UINT size,D3D12_HEAP_TYPE heap=D3D12_HEAP_TYPE_UPLOAD) {
        D3D12_RESOURCE_DESC d{};
        d.Dimension=D3D12_RESOURCE_DIMENSION_BUFFER; d.Width=size;
        d.Height=d.DepthOrArraySize=d.MipLevels=d.SampleDesc.Count=1;
        d.Layout=D3D12_TEXTURE_LAYOUT_ROW_MAJOR;
        auto state=heap==D3D12_HEAP_TYPE_UPLOAD?D3D12_RESOURCE_STATE_GENERIC_READ:
            heap==D3D12_HEAP_TYPE_READBACK?CopyIn:D3D12_RESOURCE_STATE_COMMON;
        return allocate(heap,d,state);
    }
    static BYTE* map(const Resource& r) {
        BYTE* address;
        D3D12_RANGE empty{};
        DX(r->Map(0,&empty,(void**)&address));
        return address;
    }
    void targets() {
        D3D12_RENDER_TARGET_VIEW_DESC color{};
        color.Format=SRGB; color.ViewDimension=D3D12_RTV_DIMENSION_TEXTURE2D;
        for(UINT i=0;i<Frames;++i) {
            DX(swap->GetBuffer(i,IID_PPV_ARGS(&frames[i].target)));
            device->CreateRenderTargetView(frames[i].target.Get(),&color,cpu(rtv.Get(),i,rStep));
        }
    }
    void wait(UINT64 n) {
        if(fence->GetCompletedValue()<n){
            DX(fence->SetEventOnCompletion(n,done));
            require(WaitForSingleObject(done,30000)==WAIT_OBJECT_0,"Direct3D 12 GPU timeout");
        }
        if(fence->GetCompletedValue()==UINT64_MAX)DX(device->GetDeviceRemovedReason());
    }
    void begin() {
        if(frame)return;
        index=swap->GetCurrentBackBufferIndex();
        frame=&frames[index];
        wait(frame->complete);
        frame->retired.clear();
        DX(frame->allocator->Reset());
        DX(list->Reset(frame->allocator.Get(),nullptr));
    }
    // Uploads and readbacks share the frame allocator and fence. Only a
    // complete game frame should ever advance the swap chain.
    void submit(bool display=false,bool sync=false) {
        DX(list->Close());
        ID3D12CommandList* commands[]={list.Get()};
        queue->ExecuteCommandLists(1,commands);
        if(display){
            HRESULT result=swap->Present(sync?1:0,0);
            if(FAILED(result))DX(device->GetDeviceRemovedReason());
            DX(result);
        }
        frame->complete=++serial;
        DX(queue->Signal(fence.Get(),serial));
        frame=nullptr;
    }
    static D3D12_TEXTURE_COPY_LOCATION footprint(ID3D12Resource* buffer,UINT w,UINT h,UINT pitch,DXGI_FORMAT fmt) {
        D3D12_TEXTURE_COPY_LOCATION loc{};
        loc.pResource=buffer;
        loc.Type=D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT;
        loc.PlacedFootprint.Footprint={fmt,w,h,1,pitch};
        return loc;
    }
    static D3D12_TEXTURE_COPY_LOCATION subresource(ID3D12Resource* texture) {
        D3D12_TEXTURE_COPY_LOCATION loc{};
        loc.pResource=texture;
        loc.Type=D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX;
        return loc;
    }
public:
    void report(){
        ComPtr<ID3D12InfoQueue> info;
        if(!device||FAILED(device.As(&info)))return;
        UINT64 count=info->GetNumStoredMessages();
        for(UINT64 i=0;i<count;i++){
            SIZE_T size=0;
            info->GetMessage(i,nullptr,&size);
            std::vector<BYTE> data(size);
            auto m=(D3D12_MESSAGE*)data.data();
            if(SUCCEEDED(info->GetMessage(i,m,&size))&&m->Severity<=D3D12_MESSAGE_SEVERITY_WARNING)
                fprintf(stderr,"Direct3D [%d] %s\n",m->ID,m->pDescription);
        }
        info->ClearStoredMessages();
    }
    std::wstring init(HWND window,UINT w,UINT h) {
        width=w;height=h;
        if(getenv("U7_DX12_DEBUG")){
            ComPtr<ID3D12Debug> debug;
            DX(D3D12GetDebugInterface(IID_PPV_ARGS(&debug)));
            debug->EnableDebugLayer();
        }
        ComPtr<IDXGIFactory6> factory;
        DX(CreateDXGIFactory2(0,IID_PPV_ARGS(&factory)));
        ComPtr<IDXGIAdapter1> adapter;
        DXGI_ADAPTER_DESC1 info{};
        for(UINT i=0;;i++) {
            HRESULT hr=factory->EnumAdapterByGpuPreference(i,DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE,IID_PPV_ARGS(&adapter));
            if(hr==DXGI_ERROR_NOT_FOUND)break;
            DX(hr);
            DX(adapter->GetDesc1(&info));
            if(info.Flags&DXGI_ADAPTER_FLAG_SOFTWARE)continue;
            if(SUCCEEDED(D3D12CreateDevice(adapter.Get(),D3D_FEATURE_LEVEL_11_0,IID_PPV_ARGS(&device))))break;
        }
        require(bool(device),"A Direct3D 12 hardware device and a current display driver are required.");
        D3D12_COMMAND_QUEUE_DESC q{};
        DX(device->CreateCommandQueue(&q,IID_PPV_ARGS(&queue)));
        DXGI_SWAP_CHAIN_DESC1 s{};
        s.Width=w; s.Height=h; s.Format=Color;
        s.SampleDesc.Count=1; s.BufferUsage=DXGI_USAGE_RENDER_TARGET_OUTPUT;
        s.BufferCount=Frames;s.SwapEffect=DXGI_SWAP_EFFECT_FLIP_DISCARD;
        ComPtr<IDXGISwapChain1> chain;
        DX(factory->CreateSwapChainForHwnd(queue.Get(),window,&s,nullptr,nullptr,&chain));
        DX(factory->MakeWindowAssociation(window,DXGI_MWA_NO_ALT_ENTER));
        DX(chain.As(&swap));
        DX(device->CreateFence(0,D3D12_FENCE_FLAG_NONE,IID_PPV_ARGS(&fence)));
        done=CreateEventW(nullptr,FALSE,FALSE,nullptr);
        require(done!=nullptr,"Could not create Direct3D 12 fence event");
        for(auto& f:frames)DX(device->CreateCommandAllocator(D3D12_COMMAND_LIST_TYPE_DIRECT,IID_PPV_ARGS(&f.allocator)));
        DX(device->CreateCommandList(0,D3D12_COMMAND_LIST_TYPE_DIRECT,frames[0].allocator.Get(),nullptr,IID_PPV_ARGS(&list)));
        DX(list->Close());
        auto heap=[&](auto& dest,D3D12_DESCRIPTOR_HEAP_TYPE type,UINT count,bool visible=false){
            D3D12_DESCRIPTOR_HEAP_DESC d{type,count,visible?D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE:D3D12_DESCRIPTOR_HEAP_FLAG_NONE,0};
            DX(device->CreateDescriptorHeap(&d,IID_PPV_ARGS(&dest)));
            return device->GetDescriptorHandleIncrementSize(type);
        };
        for(UINT count:{4u,2u}){
            D3D12_FEATURE_DATA_MULTISAMPLE_QUALITY_LEVELS ql{};
            ql.SampleCount=count;
            auto support=[&](DXGI_FORMAT format) {
                ql.Format=format;
                return SUCCEEDED(device->CheckFeatureSupport(D3D12_FEATURE_MULTISAMPLE_QUALITY_LEVELS,&ql,sizeof(ql)))&&ql.NumQualityLevels;
            };
            if(support(Color)&&support(SRGB)&&support(DXGI_FORMAT_D32_FLOAT)&&support(DXGI_FORMAT_R16G16B16A16_FLOAT)){samples=count;break;}
        }
        rStep=heap(rtv,D3D12_DESCRIPTOR_HEAP_TYPE_RTV,Frames);
        dStep=device->GetDescriptorHandleIncrementSize(D3D12_DESCRIPTOR_HEAP_TYPE_DSV);
        sStep=device->GetDescriptorHandleIncrementSize(D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);
        targets();
        return info.Description;
    }
    void resize(UINT w,UINT h) {
        if(!w||!h||(w==width&&h==height))return;
        if(frame)submit();
        wait(serial);
        for(auto& f:frames)f.target.Reset();
        width=w;height=h;
        DX(swap->ResizeBuffers(Frames,w,h,Color,0));
        targets();
    }
    UINT sampleCount()const{return samples;}
    UINT presentCount()const{
        UINT count=0;
        DX(swap->GetLastPresentCount(&count));
        return count;
    }
    void finish(bool display,bool sync,BYTE* readback) {
        begin();
        auto color=frame->target.Get();
        Resource capture;
        UINT pitch=(width*4+255)&~255u;
        if(readback) {
            capture=buffer(height*pitch,D3D12_HEAP_TYPE_READBACK);
            barrier(color,Display,CopyOut);
            auto from=subresource(color),to=footprint(capture.Get(),width,height,pitch,Color);
            list->CopyTextureRegion(&to,0,0,0,&from,nullptr);
            barrier(color,CopyOut,Display);
        }
        submit(display,sync);
        if(readback) {
            wait(serial);
            BYTE* src;
            DX(capture->Map(0,nullptr,(void**)&src));
            for(UINT i=0;i<height;i++)memcpy(readback+i*width*4,src+i*pitch,width*4);
            capture->Unmap(0,nullptr);
        }
    }
    size_t bytes()const{return size_t(width)*height*4;}
    ~Device(){
        if(done) {
            try {wait(serial);}catch(...) {}
            CloseHandle(done);
        }
    }
};
