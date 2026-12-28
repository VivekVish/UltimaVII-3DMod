#pragma once
#include <d3d12.h>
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
    static constexpr UINT Frames=2, Shadow=2048, Slots=16384;
    static constexpr auto Color=DXGI_FORMAT_R8G8B8A8_UNORM;
    static constexpr auto SRGB=DXGI_FORMAT_R8G8B8A8_UNORM_SRGB;
    static constexpr auto Depth=DXGI_FORMAT_D32_FLOAT;
    static constexpr auto Read=D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
    static constexpr auto Write=D3D12_RESOURCE_STATE_DEPTH_WRITE;
    static constexpr auto Target=D3D12_RESOURCE_STATE_RENDER_TARGET;
    static constexpr auto Display=D3D12_RESOURCE_STATE_PRESENT;
    static constexpr auto CopyIn=D3D12_RESOURCE_STATE_COPY_DEST;
    static constexpr auto CopyOut=D3D12_RESOURCE_STATE_COPY_SOURCE;
    static constexpr UINT Overlay=~0u, SkyPSO=0x1000, HudPSO=0x2000, ShadowPSO=0x4000;
    UINT width=0,height=0;
    ComPtr<ID3D12Device> device;
    ComPtr<IDXGISwapChain3> swap;
    ComPtr<ID3D12CommandQueue> queue;
    ComPtr<ID3D12GraphicsCommandList> list;
    ComPtr<ID3D12DescriptorHeap> rtv,dsv,srv;
    ComPtr<ID3D12RootSignature> signature;
    std::unordered_map<UINT,ComPtr<ID3D12PipelineState>> pipelines;
    ComPtr<ID3DBlob> worldVS,worldPS,sunVS,sunPS,quadVS,skyPS,hudPS;
    ComPtr<ID3D12Fence> fence;
    HANDLE done=nullptr;
    UINT64 serial=0;
    UINT rStep=0,dStep=0,sStep=0;
    Resource depth,shadow,multisampled;
    UINT samples=1;
    std::vector<UINT> unused;
    struct Mesh {
        Resource buffer;
        D3D12_VERTEX_BUFFER_VIEW vertices;
        D3D12_INDEX_BUFFER_VIEW indices;
    };
    struct Texture { Resource buffer; UINT slot=0; };
    struct Scene {
        std::array<float,80> params;
        std::vector<float> draws, instances;
    };
    struct Page {
        Resource staging, gpu;
        BYTE* mapped;
        UINT used, size;
    };
    struct Frame {
        ComPtr<ID3D12CommandAllocator> allocator;
        Resource target;
        std::vector<Resource> retired;
        std::vector<UINT> slots;
        UINT64 complete=0;
    } frames[Frames];
    Frame* frame=nullptr;
    UINT index=0;
    std::vector<Page> pages;
    std::unordered_map<UINT, Mesh> meshes;
    std::unordered_map<UINT, Texture> textures;
    std::vector<Scene> scenes;
    bool fresh=false;
    static void require(bool ok,const char* reason) {if(!ok)throw std::runtime_error(reason);}

    D3D12_CPU_DESCRIPTOR_HANDLE cpu(ID3D12DescriptorHeap* heap,UINT n,UINT size) {
        return {heap->GetCPUDescriptorHandleForHeapStart().ptr+size_t(n)*size};
    }
    D3D12_GPU_DESCRIPTOR_HANDLE gpu(UINT n) {
        return {srv->GetGPUDescriptorHandleForHeapStart().ptr+UINT64(n)*sStep};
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
        auto state=heap==D3D12_HEAP_TYPE_UPLOAD?D3D12_RESOURCE_STATE_GENERIC_READ:CopyIn;
        return allocate(heap,d,state);
    }
    static BYTE* map(const Resource& r) {
        BYTE* address;
        D3D12_RANGE empty{};
        DX(r->Map(0,&empty,(void**)&address));
        return address;
    }
    Resource image(UINT w,UINT h,bool z,UINT levels=1,UINT count=1,DXGI_FORMAT format=SRGB) {
        D3D12_RESOURCE_DESC d{};
        d.Dimension=D3D12_RESOURCE_DIMENSION_TEXTURE2D; d.Width=w; d.Height=h;
        d.DepthOrArraySize=1;
        d.MipLevels=UINT16(levels);
        d.SampleDesc.Count=count;
        d.Format=z?DXGI_FORMAT_R32_TYPELESS:count>1?DXGI_FORMAT_R8G8B8A8_TYPELESS:format;
        d.Flags=z?D3D12_RESOURCE_FLAG_ALLOW_DEPTH_STENCIL:
            count>1?D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET:D3D12_RESOURCE_FLAG_NONE;
        D3D12_CLEAR_VALUE clear{};
        clear.Format=Depth;
        clear.DepthStencil.Depth=1;
        return allocate(D3D12_HEAP_TYPE_DEFAULT,d,z?Write:count>1?Target:CopyIn,z?&clear:nullptr);
    }
    void makeSRV(ID3D12Resource* res,UINT slot,DXGI_FORMAT format=SRGB,UINT levels=1) {
        D3D12_SHADER_RESOURCE_VIEW_DESC d{};
        d.ViewDimension=D3D12_SRV_DIMENSION_TEXTURE2D;
        d.Shader4ComponentMapping=D3D12_DEFAULT_SHADER_4_COMPONENT_MAPPING;
        d.Format=format;
        d.Texture2D.MipLevels=levels;
        device->CreateShaderResourceView(res,&d,cpu(srv.Get(),slot,sStep));
    }
    void targets() {
        D3D12_RENDER_TARGET_VIEW_DESC color{};
        color.Format=SRGB; color.ViewDimension=D3D12_RTV_DIMENSION_TEXTURE2D;
        for(UINT i=0;i<Frames;++i) {
            DX(swap->GetBuffer(i,IID_PPV_ARGS(&frames[i].target)));
            device->CreateRenderTargetView(frames[i].target.Get(),&color,cpu(rtv.Get(),i,rStep));
        }
        D3D12_DEPTH_STENCIL_VIEW_DESC z{};
        z.Format=Depth; z.ViewDimension=D3D12_DSV_DIMENSION_TEXTURE2D;
        if(samples>1) {
            multisampled=image(width,height,false,1,samples);
            color.ViewDimension=D3D12_RTV_DIMENSION_TEXTURE2DMS;
            device->CreateRenderTargetView(multisampled.Get(),&color,cpu(rtv.Get(),Frames,rStep));
            z.ViewDimension=D3D12_DSV_DIMENSION_TEXTURE2DMS;
        }
        depth=image(width,height,true,1,samples);
        device->CreateDepthStencilView(depth.Get(),&z,cpu(dsv.Get(),0,dStep));
        if(!shadow) {
            z.ViewDimension=D3D12_DSV_DIMENSION_TEXTURE2D;
            shadow=image(Shadow,Shadow,true);
            device->CreateDepthStencilView(shadow.Get(),&z,cpu(dsv.Get(),1,dStep));
            makeSRV(shadow.Get(),0,DXGI_FORMAT_R32_FLOAT);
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
        unused.insert(unused.end(),frame->slots.begin(),frame->slots.end());
        frame->slots.clear();
        DX(frame->allocator->Reset());
        DX(list->Reset(frame->allocator.Get(),nullptr));
    }
    void end(bool sync) {
        DX(list->Close());
        ID3D12CommandList* commands[]={list.Get()};
        queue->ExecuteCommandLists(1,commands);
        HRESULT result=swap->Present(sync?1:0,0);
        if(FAILED(result))DX(device->GetDeviceRemovedReason());
        DX(result);
        frame->complete=++serial;
        DX(queue->Signal(fence.Get(),serial));
        frame=nullptr;
    }
    void compile(const std::string& hlsl) {
        auto shader=[&](const char* name,const char* target,ComPtr<ID3DBlob>& blob) {
            ComPtr<ID3DBlob> error;
            auto hr=D3DCompile(hlsl.data(),hlsl.size(),"world.hlsl",nullptr,nullptr,name,target,
                D3DCOMPILE_ENABLE_STRICTNESS|D3DCOMPILE_OPTIMIZATION_LEVEL3,0,&blob,&error);
            if(FAILED(hr)&&error)throw std::runtime_error((const char*)error->GetBufferPointer());
            DX(hr);
        };
        shader("worldVS","vs_5_1",worldVS); shader("worldPS","ps_5_1",worldPS);
        shader("sunVS","vs_5_1",sunVS); shader("sunPS","ps_5_1",sunPS);
        shader("quadVS","vs_5_1",quadVS); shader("skyPS","ps_5_1",skyPS); shader("hudPS","ps_5_1",hudPS);
        D3D12_ROOT_PARAMETER p[4]{};
        p[0].ParameterType=D3D12_ROOT_PARAMETER_TYPE_CBV;
        p[1].ParameterType=D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        p[1].Constants={1,0,16};
        D3D12_DESCRIPTOR_RANGE ranges[2]{};
        for(UINT i=0;i<2;i++){
            ranges[i]={D3D12_DESCRIPTOR_RANGE_TYPE_SRV,1,i,0,0};
            p[i+2].ParameterType=D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
            p[i+2].DescriptorTable={1,&ranges[i]};
            p[i+2].ShaderVisibility=D3D12_SHADER_VISIBILITY_PIXEL;
        }
        D3D12_STATIC_SAMPLER_DESC samplers[3]{};
        for(UINT i=0;i<3;i++){
            auto& s=samplers[i];
            s.ShaderRegister=i;
            s.Filter=i==0?D3D12_FILTER_ANISOTROPIC:i==1?D3D12_FILTER_COMPARISON_MIN_MAG_LINEAR_MIP_POINT:D3D12_FILTER_MIN_MAG_MIP_LINEAR;
            s.AddressU=s.AddressV=s.AddressW=i?D3D12_TEXTURE_ADDRESS_MODE_CLAMP:D3D12_TEXTURE_ADDRESS_MODE_WRAP;
            s.MaxLOD=D3D12_FLOAT32_MAX; s.MaxAnisotropy=i==0?8:1;
            s.ComparisonFunc=D3D12_COMPARISON_FUNC_LESS_EQUAL;
            s.ShaderVisibility=D3D12_SHADER_VISIBILITY_PIXEL;
        }
        D3D12_ROOT_SIGNATURE_DESC desc{4,p,3,samplers,D3D12_ROOT_SIGNATURE_FLAG_ALLOW_INPUT_ASSEMBLER_INPUT_LAYOUT};
        ComPtr<ID3DBlob> root,err;
        DX(D3D12SerializeRootSignature(&desc,D3D_ROOT_SIGNATURE_VERSION_1,&root,&err));
        DX(device->CreateRootSignature(0,root->GetBufferPointer(),root->GetBufferSize(),IID_PPV_ARGS(&signature)));
    }
    ID3D12PipelineState* pipeline(UINT key) {
        auto& cached=pipelines[key];
        if(cached)return cached.Get();
        constexpr auto perVertex=D3D12_INPUT_CLASSIFICATION_PER_VERTEX_DATA;
        constexpr auto perInstance=D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
        constexpr auto four=DXGI_FORMAT_R32G32B32A32_FLOAT;
        constexpr auto three=DXGI_FORMAT_R32G32B32_FLOAT;
        D3D12_INPUT_ELEMENT_DESC inputs[]={
            {"POSITION",0,three,0,0,perVertex,0},{"NORMAL",0,three,0,12,perVertex,0},
            {"TEXCOORD",0,DXGI_FORMAT_R32G32_FLOAT,0,24,perVertex,0},{"COLOR",0,four,0,32,perVertex,0},
            {"MODEL",0,four,1,0,perInstance,1},{"MODEL",1,four,1,16,perInstance,1},
            {"MODEL",2,four,1,32,perInstance,1},{"MODEL",3,four,1,48,perInstance,1},
            {"TINT",0,four,1,64,perInstance,1}};
        const bool quad=key==SkyPSO||key==HudPSO, sun=key==ShadowPSO;
        auto& vs=quad?quadVS:sun?sunVS:worldVS;
        auto& ps=quad?(key==SkyPSO?skyPS:hudPS):sun?sunPS:worldPS;
        D3D12_GRAPHICS_PIPELINE_STATE_DESC p{};
        p.pRootSignature=signature.Get();
        p.VS={vs->GetBufferPointer(),vs->GetBufferSize()};
        p.PS={ps->GetBufferPointer(),ps->GetBufferSize()};
        if(!quad)p.InputLayout={inputs,9};
        p.SampleMask=UINT_MAX;
        p.SampleDesc.Count=sun||key==HudPSO?1:samples;
        p.RasterizerState.MultisampleEnable=p.SampleDesc.Count>1;
        p.PrimitiveTopologyType=D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
        p.RasterizerState.FillMode=D3D12_FILL_MODE_SOLID;
        p.RasterizerState.FrontCounterClockwise=TRUE;
        p.RasterizerState.CullMode=quad||sun||(key&32)?D3D12_CULL_MODE_NONE:
            (key&64)?D3D12_CULL_MODE_FRONT:D3D12_CULL_MODE_BACK;
        p.RasterizerState.DepthClipEnable=TRUE;
        p.RasterizerState.SlopeScaledDepthBias=sun?1.2f:0;
        p.DepthStencilState.DepthEnable=!quad&&!(key&8);
        p.DepthStencilState.DepthWriteMask=key&4?D3D12_DEPTH_WRITE_MASK_ZERO:D3D12_DEPTH_WRITE_MASK_ALL;
        p.DepthStencilState.DepthFunc=D3D12_COMPARISON_FUNC_LESS_EQUAL;
        p.DSVFormat=quad?DXGI_FORMAT_UNKNOWN:Depth;
        p.NumRenderTargets=sun?0:1;
        if(!sun)p.RTVFormats[0]=SRGB;
        auto& b=p.BlendState.RenderTarget[0];
        b.RenderTargetWriteMask=D3D12_COLOR_WRITE_ENABLE_ALL;
        b.BlendEnable=key==HudPSO||(key&18);
        b.SrcBlend=D3D12_BLEND_SRC_ALPHA;
        b.DestBlend=key&16?D3D12_BLEND_ONE:D3D12_BLEND_INV_SRC_ALPHA;
        b.BlendOp=b.BlendOpAlpha=D3D12_BLEND_OP_ADD;
        b.SrcBlendAlpha=D3D12_BLEND_ONE;b.DestBlendAlpha=D3D12_BLEND_INV_SRC_ALPHA;
        b.LogicOp=D3D12_LOGIC_OP_NOOP;
        DX(device->CreateGraphicsPipelineState(&p,IID_PPV_ARGS(&cached)));
        return cached.Get();
    }

    void viewport(UINT w,UINT h) {
        D3D12_VIEWPORT v{0,0,float(w),float(h),0,1};
        D3D12_RECT r{0,0,LONG(w),LONG(h)};
        list->RSSetViewports(1,&v);
        list->RSSetScissorRects(1,&r);
    }
    void surface(UINT id) {
        auto found=textures.find(id);
        list->SetGraphicsRootDescriptorTable(2,gpu(found==textures.end()?textures.at(0).slot:found->second.slot));
    }
    void draw(const Scene& scene,bool sun) {
        ID3D12PipelineState* current=nullptr;
        for(size_t i=0;i<scene.draws.size();i+=24) {
            auto d=scene.draws.data()+i;
            UINT flags=UINT(d[6]);
            if(sun && (flags&30))continue;
            auto m=meshes.find(UINT(d[0]));
            if(m==meshes.end())continue;
            auto& mesh=m->second;
            UINT first=UINT(d[4]),count=UINT(d[5]),offset=UINT(d[2]),instances=UINT(d[3]);
            if(UINT64(first)+count>mesh.indices.SizeInBytes/4 ||
               UINT64(offset)+instances>scene.instances.size()/20)continue;
            auto p=pipeline(sun?ShadowPSO:(flags&126));
            if(p!=current)list->SetPipelineState(current=p);
            surface(UINT(d[1]));
            float clip[4]{d[6],d[7],0,0};
            list->SetGraphicsRoot32BitConstants(1,4,clip,0);
            list->SetGraphicsRoot32BitConstants(1,12,d+8,4);
            list->IASetVertexBuffers(0,1,&mesh.vertices);
            list->IASetIndexBuffer(&mesh.indices);
            list->DrawIndexedInstanced(count,instances,first,0,offset);
        }
    }
    void paint(const Scene& scene,bool first) {
        const UINT size=UINT(scene.instances.size()*sizeof(float));
        auto constants=buffer(512+size);
        auto memory=map(constants);
        memcpy(memory,scene.params.data(),sizeof(scene.params));
        if(size)memcpy(memory+512,scene.instances.data(),size);
        constants->Unmap(0,nullptr);
        auto address=constants->GetGPUVirtualAddress();
        D3D12_VERTEX_BUFFER_VIEW instances{address+512,size,80};
        list->SetGraphicsRootConstantBufferView(0,address);
        if(size)list->IASetVertexBuffers(1,1,&instances);
        frame->retired.push_back(std::move(constants));
        auto target=cpu(rtv.Get(),samples>1?Frames:index,rStep);
        auto z=cpu(dsv.Get(),0,dStep);
        auto shadowDepth=cpu(dsv.Get(),1,dStep);
        // Keep the shadow map in depth-write state between passes.
        list->ClearDepthStencilView(shadowDepth,D3D12_CLEAR_FLAG_DEPTH,1,0,0,nullptr);
        if(first && scene.params[31]>.01f) {
            viewport(Shadow,Shadow);
            list->OMSetRenderTargets(0,nullptr,FALSE,&shadowDepth);
            draw(scene,true);
        }
        barrier(shadow.Get(),Write,Read);
        list->SetGraphicsRootDescriptorTable(3,gpu(0));
        viewport(width,height);
        if(first) {
            list->OMSetRenderTargets(1,&target,FALSE,nullptr);
            list->SetPipelineState(pipeline(SkyPSO));
            list->DrawInstanced(3,1,0,0);
        }
        list->ClearDepthStencilView(z,D3D12_CLEAR_FLAG_DEPTH,1,0,0,nullptr);
        list->OMSetRenderTargets(1,&target,FALSE,&z);
        draw(scene,false);
        barrier(shadow.Get(),Read,Write);
    }
    void finishPages() {
        for(auto& p:pages) {
            p.staging->Unmap(0,nullptr);
            list->CopyBufferRegion(p.gpu.Get(),0,p.staging.Get(),0,p.used);
            barrier(p.gpu.Get(),CopyIn,D3D12_RESOURCE_STATE_VERTEX_AND_CONSTANT_BUFFER|D3D12_RESOURCE_STATE_INDEX_BUFFER);
            frame->retired.push_back(std::move(p.staging));
        }
        pages.clear();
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
    std::wstring init(HWND window,UINT w,UINT h,const std::string& hlsl) {
        width=w;height=h;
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
            if(support(Color)&&support(SRGB)&&support(Depth)){samples=count;break;}
        }
        rStep=heap(rtv,D3D12_DESCRIPTOR_HEAP_TYPE_RTV,Frames+1);
        dStep=heap(dsv,D3D12_DESCRIPTOR_HEAP_TYPE_DSV,2);
        sStep=heap(srv,D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV,Slots,true);
        for(UINT i=Slots-1;i>0;--i)unused.push_back(i);
        targets();
        compile(hlsl);
        UINT white=0xffffffff;
        texture(0,1,1,(BYTE*)&white);
        return info.Description;
    }
    void resize(UINT w,UINT h) {
        if(!w||!h||(w==width&&h==height))return;
        if(frame)present(false,nullptr);
        wait(serial);
        for(auto& f:frames)f.target.Reset();
        width=w;height=h;
        DX(swap->ResizeBuffers(Frames,w,h,Color,0));
        targets();
    }
    void freeMesh(UINT id) {
        auto it=meshes.find(id);
        if(it==meshes.end())return;
        begin();
        frame->retired.push_back(std::move(it->second.buffer));
        meshes.erase(it);
    }
    void mesh(UINT id,const void* vertices,UINT vs,const void* indices,UINT is) {
        require(vs&&is&&vs%48==0&&is%4==0&&UINT64(vs)+is<UINT_MAX,"Invalid geometry");
        begin();
        freeMesh(id);
        // Pack small meshes into pages, so that a chair, a hinge and a blade
        // of grass need no separate GPU allocations or copy commands.
        if(pages.empty()||pages.back().size-pages.back().used<vs+is) {
            UINT size=std::max(2u*1024*1024,vs+is);
            auto stage=buffer(size);
            pages.push_back({stage,buffer(size,D3D12_HEAP_TYPE_DEFAULT),map(stage),0,size});
        }
        auto& page=pages.back();
        BYTE* dest=page.mapped+page.used;
        auto address=page.gpu->GetGPUVirtualAddress()+page.used;
        memcpy(dest,vertices,vs);
        memcpy(dest+vs,indices,is);
        meshes[id]={page.gpu,{address,vs,48},{address+vs,is,DXGI_FORMAT_R32_UINT}};
        page.used+=vs+is;
    }
    void freeTexture(UINT id) {
        auto it=textures.find(id);
        if(it==textures.end())return;
        begin();
        frame->retired.push_back(std::move(it->second.buffer));
        frame->slots.push_back(it->second.slot);
        textures.erase(it);
    }
    // Downsample color in linear light. Keep straight alpha separate so
    // that transparent edges of foliage do not darken at a distance.
    static void downsample(const BYTE* src,UINT pitch,BYTE* out,UINT nextPitch,UINT w,UINT h) {
        static const struct Gamma {
            UINT linear[256];
            BYTE srgb[4096];
            Gamma(){
                for(int i=0;i<256;i++)linear[i]=UINT(.5+4095*std::pow(i/255.,2.2));
                for(int i=0;i<4096;i++)srgb[i]=BYTE(.5+255*std::pow(i/4095.,1./2.2));
            }
        } table;
        for(UINT y=0;y<std::max(1u,h>>1);y++){
            const BYTE* a=src+2*y*pitch;
            const BYTE* b=h>1?a+pitch:a;
            BYTE* dest=out+y*nextPitch;
            for(UINT x=0;x<std::max(1u,w>>1);x++,dest+=4,a+=8,b+=8){
                const UINT k=w>1?4:0;
                UINT alpha=a[3]+b[3]+a[k+3]+b[k+3];
                dest[3]=BYTE((alpha+2)/4);
                for(UINT c=0;c<3;c++){
                    const auto& f=table.linear;
                    UINT sum=alpha==1020?(f[a[c]]+f[b[c]]+f[a[c+k]]+f[b[c+k]])/4:
                        (f[a[c]]*a[3]+f[b[c]]*b[3]+f[a[c+k]]*a[k+3]+f[b[c+k]]*b[k+3])/std::max(1u,alpha);
                    dest[c]=table.srgb[sum];
                }
            }
        }
    }
    void texture(UINT id,UINT w,UINT h,const BYTE* pixels) {
        require(w&&h&&w<=16384&&h<=16384,"Invalid texture size");
        begin();
        freeTexture(id);
        require(!unused.empty(),"Out of texture descriptors");
        UINT slot=unused.back();
        unused.pop_back();
        struct Level {UINT w,h,pitch,offset;};
        std::array<Level,15> chain{};
        UINT levels=0,total=0;
        for(UINT x=w,y=h;;x=std::max(1u,x/2),y=std::max(1u,y/2)){
            UINT pitch=(x*4+255)&~255u;
            chain[levels++]={x,y,pitch,total};
            total=(total+pitch*y+511)&~511u;
            if(id==Overlay||(x==1&&y==1))break;
        }
        const auto format=id==Overlay?Color:SRGB;
        auto tex=image(w,h,false,levels,1,format);
        auto src=buffer(total);
        auto address=map(src);
        for(UINT i=0;i<h;i++)memcpy(address+i*chain[0].pitch,pixels+i*w*4,w*4);
        // D3D upload heaps may be write-combined. Never read from them.
        if(levels>1){
            std::vector<BYTE> scratch(total-chain[1].offset);
            const BYTE* input=pixels;
            UINT stride=w*4;
            for(UINT i=1;i<levels;i++){
                auto prev=chain[i-1],next=chain[i];
                BYTE* output=scratch.data()+(next.offset-chain[1].offset);
                downsample(input,stride,output,next.pitch,prev.w,prev.h);
                input=output;
                stride=next.pitch;
            }
            memcpy(address+chain[1].offset,scratch.data(),scratch.size());
        }
        src->Unmap(0,nullptr);
        for(UINT i=0;i<levels;i++){
            const auto& m=chain[i];
            auto from=footprint(src.Get(),m.w,m.h,m.pitch,format);
            from.PlacedFootprint.Offset=m.offset;
            auto to=subresource(tex.Get());
            to.SubresourceIndex=i;
            list->CopyTextureRegion(&to,0,0,0,&from,nullptr);
        }
        barrier(tex.Get(),CopyIn,Read);
        makeSRV(tex.Get(),slot,format,levels);
        frame->retired.push_back(std::move(src));
        textures[id]={std::move(tex),slot};
    }
    void scene(const float* params,const float* draws,UINT n,const float* instances,UINT m) {
        require(n%24==0 && m%20==0 && m<(UINT_MAX-512)/4,"Invalid scene layout");
        if(!fresh)scenes.clear();
        fresh=true;
        auto& s=scenes.emplace_back();
        std::copy_n(params,80,s.params.begin());
        if(n)s.draws.assign(draws,draws+n);
        if(m)s.instances.assign(instances,instances+m);
    }
    void hud(UINT w,UINT h,const BYTE* pixels) { texture(Overlay,w,h,pixels); }
    void present(bool sync,BYTE* readback,bool drawHud=true) {
        begin();
        finishPages();
        fresh=false;
        auto target=cpu(rtv.Get(),index,rStep);
        auto color=frame->target.Get();
        barrier(color,Display,Target);
        float clear[]={.008f,.012f,.016f,1};
        if(scenes.empty())list->ClearRenderTargetView(target,clear,0,nullptr);
        list->SetGraphicsRootSignature(signature.Get());
        ID3D12DescriptorHeap* heaps[]={srv.Get()};
        list->SetDescriptorHeaps(1,heaps);
        list->IASetPrimitiveTopology(D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
        for(auto& s:scenes)paint(s,&s==&scenes.front());
        if(samples>1&&!scenes.empty()){
            barrier(multisampled.Get(),Target,D3D12_RESOURCE_STATE_RESOLVE_SOURCE);
            barrier(color,Target,D3D12_RESOURCE_STATE_RESOLVE_DEST);
            list->ResolveSubresource(color,0,multisampled.Get(),0,Color);
            barrier(color,D3D12_RESOURCE_STATE_RESOLVE_DEST,Target);
            barrier(multisampled.Get(),D3D12_RESOURCE_STATE_RESOLVE_SOURCE,Target);
        }
        if(drawHud&&textures.count(Overlay)) {
            viewport(width,height);
            list->OMSetRenderTargets(1,&target,FALSE,nullptr);
            list->SetPipelineState(pipeline(HudPSO));
            surface(Overlay);
            list->DrawInstanced(3,1,0,0);
        }
        Resource capture;
        UINT pitch=(width*4+255)&~255u;
        if(readback) {
            capture=buffer(height*pitch,D3D12_HEAP_TYPE_READBACK);
            barrier(color,Target,CopyOut);
            auto from=subresource(color),to=footprint(capture.Get(),width,height,pitch,Color);
            list->CopyTextureRegion(&to,0,0,0,&from,nullptr);
            barrier(color,CopyOut,Display);
        } else barrier(color,Target,Display);
        end(sync);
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
