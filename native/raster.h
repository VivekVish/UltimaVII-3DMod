#pragma once
#include "device.h"
#include <memory>

// Native draw packets use the game's GL enumerants for state keys. Only this
// class owns the graphics API objects. Coordinates in offscreen surfaces use
// the game's bottom-left origin. Flip once when presenting or reading pixels.
class Raster {
public:
    struct PipelineStats {UINT warmed=0,lazy=0,fullscreen=0;};
private:
    PipelineStats stats;
    Device& d;
    using Heap=ComPtr<ID3D12DescriptorHeap>;
    using PSO=ComPtr<ID3D12PipelineState>;
    static constexpr UINT Bindings=32;
    static constexpr auto ShaderRead=D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE|D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
    static constexpr auto Target=D3D12_RESOURCE_STATE_RENDER_TARGET;
    static constexpr auto Write=D3D12_RESOURCE_STATE_DEPTH_WRITE;
    static constexpr auto Present=D3D12_RESOURCE_STATE_PRESENT;
    static constexpr auto Unorm=DXGI_FORMAT_R8G8B8A8_UNORM;
    static constexpr auto Depth=DXGI_FORMAT_D32_FLOAT;
    // Shared by surface allocation, startup pipeline descriptors and mip passes.
    struct Surface {DXGI_FORMAT format;UINT stride;};
    static constexpr Surface surfaces[]={
        {Unorm,4},{DXGI_FORMAT_R8G8B8A8_UNORM_SRGB,4},
        {DXGI_FORMAT_R16G16B16A16_FLOAT,8},{DXGI_FORMAT_R32G32B32A32_FLOAT,16},
        {DXGI_FORMAT_R8_UNORM,1},{Depth,4},{DXGI_FORMAT_R32_FLOAT,4},
        {DXGI_FORMAT_R16_FLOAT,2},{DXGI_FORMAT_R8G8_UNORM,2},{DXGI_FORMAT_R16G16_FLOAT,4}
    };
    static constexpr auto Views=D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV;
    static constexpr auto Samplers=D3D12_DESCRIPTOR_HEAP_TYPE_SAMPLER;
    static constexpr auto RTV=D3D12_DESCRIPTOR_HEAP_TYPE_RTV;
    static constexpr auto DSV=D3D12_DESCRIPTOR_HEAP_TYPE_DSV;
    static constexpr UINT MaxViews=65536,MaxSamplers=2048;
    struct Table {
        Heap views,samplers;
        UINT used=0,usedSamplers=0;
        std::unordered_map<std::string,UINT> offsets;
    };
    struct Arena {
        Resource upload;
        UINT size,used;
        BYTE* ptr;
    };
    struct WorkingSet {
        UINT64 serial=~UINT64(0);
        std::vector<Arena> pages;
        Arena hud{};
        std::vector<std::unique_ptr<Table>> heaps;
        UINT page=0,heap=0;
    } work[2];
    WorkingSet* current=nullptr;
    Heap colorSlots,depthSlots;
    UINT samplerSize=0;
    struct Image {
        Resource res;
        DXGI_FORMAT format;
        D3D12_RESOURCE_STATES state;
        UINT width,height,layers,levels,samples,bytes,kind;
        bool depth() const {return format==Depth;}
    };
    struct Geometry {
        Resource buffer;
        D3D12_GPU_VIRTUAL_ADDRESS address;
        UINT size;
    };
    struct Shader {
        std::vector<BYTE> vs,ps,gs;
        std::unordered_map<std::string,PSO> pipelines;
    };
    std::unordered_map<UINT,Geometry> buffers;
    std::unordered_map<UINT,Image> images;
    std::unordered_map<UINT,Shader> shaders;
    ComPtr<ID3D12RootSignature> signature;
    UINT screen=0;
    UINT hudLayers=0;
    bool cinema=false,menu=false;
    static void ensure(bool valid,const char* reason){if(!valid)throw std::runtime_error(reason);}
    static Surface surface(UINT type){
        ensure(type<std::size(surfaces),"Unknown surface format");
        return surfaces[type];
    }
    ID3D12GraphicsCommandList* cmd()const {return d.list.Get();}
    Heap heap(D3D12_DESCRIPTOR_HEAP_TYPE type,UINT count,bool visible){
        Heap result;
        D3D12_DESCRIPTOR_HEAP_DESC desc{type,count,visible?D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE:D3D12_DESCRIPTOR_HEAP_FLAG_NONE,0};
        DX(d.device->CreateDescriptorHeap(&desc,IID_PPV_ARGS(&result)));
        return result;
    }
    void begin(){
        d.begin();
        current=&work[d.index];
        if(current->serial!=d.serial){
            previous.pipeline=nullptr;
            current->serial=d.serial;
            current->page=current->heap=0;
            current->hud.used=0;
            for(auto& p:current->pages)p.used=0;
            for(auto& h:current->heaps){
                h->used=h->usedSamplers=0;
                h->offsets.clear();
            }
        }
    }
    // Use persistent pages for uniforms and staging. Each page is reset
    // only after the fence protecting its last submission has completed.
    struct Upload {ID3D12Resource* resource;UINT offset;BYTE* ptr;
        UINT64 address()const{return resource->GetGPUVirtualAddress()+offset;}};
    Upload reserve(UINT bytes,UINT align=256){
        auto& w=*current;
        for(;;){
            if(w.page>=w.pages.size()){
                UINT capacity=std::max(2u<<20,bytes);
                auto data=d.buffer(capacity);
                w.pages.push_back({data,capacity,0,Device::map(data)});
            }
            auto& p=w.pages[w.page];
            UINT offset=(p.used+align-1)&~(align-1);
            if(UINT64(offset)+bytes<=p.size){
                p.used=offset+bytes;
                return {p.upload.Get(),offset,p.ptr+offset};
            }
            ++w.page;
        }
    }
    void transition(Image& image,D3D12_RESOURCE_STATES next){
        if(image.state==next)return;
        d.barrier(image.res.Get(),image.state,next);
        image.state=next;
    }
    void substate(Image& image,UINT mip,D3D12_RESOURCE_STATES from,D3D12_RESOURCE_STATES to){
        D3D12_RESOURCE_BARRIER b{};
        b.Type=D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
        b.Transition={image.res.Get(),mip,from,to};
        cmd()->ResourceBarrier(1,&b);
    }
    Image& image(UINT id){
        const auto it=images.find(id);
        if(it==images.end())throw std::runtime_error("Unknown texture "+std::to_string(id));
        return it->second;
    }
    void release(UINT id){
        auto it=images.find(id);
        if(it!=images.end()){
            d.frame->retired.push_back(std::move(it->second.res));
            images.erase(it);
        }
        if(screen==id)screen=0;
    }
    void create(const UINT* p){
        UINT id=p[1],w=p[2],h=p[3],layers=p[4],type=p[5],levels=p[6],samples=p[7],kind=p[8];
        ensure(w&&w<=16384&&h&&h<=16384&&layers&&layers<=2048&&levels&&levels<=15,"Invalid surface dimensions");
        release(id);
        const auto [format,stride]=surface(type);
        bool depth=format==Depth;
        D3D12_RESOURCE_DESC desc{};
        desc.Dimension=kind==3?D3D12_RESOURCE_DIMENSION_TEXTURE3D:D3D12_RESOURCE_DIMENSION_TEXTURE2D;
        desc.Width=w;desc.Height=h;desc.DepthOrArraySize=UINT16(layers);desc.MipLevels=UINT16(levels);
        desc.Format=depth?DXGI_FORMAT_R32_TYPELESS:format;
        desc.SampleDesc.Count=samples;
        const bool renderable=kind!=3&&(p[9]||levels>1||samples>1);
        desc.Flags=depth?D3D12_RESOURCE_FLAG_ALLOW_DEPTH_STENCIL:
            renderable?D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET:D3D12_RESOURCE_FLAG_NONE;
        D3D12_CLEAR_VALUE clear{};
        clear.Format=format;
        if(depth)clear.DepthStencil.Depth=1;
        auto resource=d.allocate(D3D12_HEAP_TYPE_DEFAULT,desc,D3D12_RESOURCE_STATE_COMMON,
            depth||renderable?&clear:nullptr);
        images[id]={resource,format,D3D12_RESOURCE_STATE_COMMON,w,h,layers,levels,samples,stride,kind};
    }
    void upload(const UINT* p,const BYTE* data,size_t length){
        auto& t=image(p[1]);
        UINT level=p[2],x=p[3],y=p[4],z=p[5],w=p[6],h=p[7],layers=p[8];
        ensure(level<t.levels&&UINT64(x)+w<=std::max(t.width>>level,1u)&&UINT64(y)+h<=std::max(t.height>>level,1u)
            &&UINT64(z)+layers<=(t.kind==3?std::max(t.layers>>level,1u):t.layers)
            &&t.samples==1,"Texture update exceeds allocation");
        UINT row=w*t.bytes,pitch=(row+255)&~255u;
        ensure(UINT64(row)*h*layers<=length&&UINT64(pitch)*h<=UINT_MAX,"Not enough source texture data");
        transition(t,D3D12_RESOURCE_STATE_COPY_DEST);
        for(UINT k=0;k<layers;k++){
            UINT total=pitch*h;
            Resource dedicated;
            Upload dest{};
            if(total<=1024*1024)dest=reserve(total,512);
            else if(p[1]==Overlay&&!current->hud.used){
                // Keep one mapped HUD buffer per fenced frame. Replace it on
                // growth so resizing never retains a page per window size.
                auto& slot=current->hud;
                if(total>slot.size){
                    auto buffer=d.buffer(total);
                    slot={buffer,total,0,Device::map(buffer)};
                }
                slot.used=total;
                dest={slot.upload.Get(),0,slot.ptr};
            }else{
                // One-off images and extra HUD copies in this submission
                // must leave the earlier copy's source untouched.
                dedicated=d.buffer(total);
                dest={dedicated.Get(),0,Device::map(dedicated)};
            }
            if(row==pitch)memcpy(dest.ptr,data,total);
            else for(UINT i=0;i<h;i++)memcpy(dest.ptr+i*pitch,data+i*row,row);
            auto from=Device::footprint(dest.resource,w,h,pitch,t.format);
            from.PlacedFootprint.Offset=dest.offset;
            auto to=Device::subresource(t.res.Get());
            // Depth slices of a 3D mip share one subresource, unlike array layers.
            to.SubresourceIndex=t.kind==3?level:level+(z+k)*t.levels;
            cmd()->CopyTextureRegion(&to,x,y,t.kind==3?z+k:0,&from,nullptr);
            data+=row*h;
            if(dedicated){
                dedicated->Unmap(0,nullptr);
                d.frame->retired.push_back(std::move(dedicated));
            }
        }
    }
    void removeBuffer(UINT id){
        auto it=buffers.find(id);
        if(it==buffers.end())return;
        d.frame->retired.push_back(std::move(it->second.buffer));
        buffers.erase(it);
    }
    // Immutable and replacement vertex and index streams share packed pages.
    // A write to a buffer never mutates data referenced by an earlier draw.
    struct StreamPage {Resource data;BYTE* address=nullptr;UINT capacity=0,used=0;};
    StreamPage streams[2];
    std::vector<UINT> immutable;
    // Move completed batches of static meshes into video memory. The first
    // few draws can already reference the upload page, so retain that page
    // until submission finishes. Dynamic geometry stays CPU-visible.
    void finishStaticPage(){
        auto& page=streams[0];
        if(!page.used)return;
        page.data->Unmap(0,nullptr);
        Resource gpu;
        for(UINT id:immutable){
            auto it=buffers.find(id);
            if(it==buffers.end()||it->second.buffer.Get()!=page.data.Get())continue;
            if(!gpu){
                gpu=d.buffer(page.used,D3D12_HEAP_TYPE_DEFAULT);
                cmd()->CopyBufferRegion(gpu.Get(),0,page.data.Get(),0,page.used);
                d.barrier(gpu.Get(),D3D12_RESOURCE_STATE_COPY_DEST,
                    D3D12_RESOURCE_STATE_VERTEX_AND_CONSTANT_BUFFER|D3D12_RESOURCE_STATE_INDEX_BUFFER);
            }
            auto& dest=it->second;
            dest.address=gpu->GetGPUVirtualAddress()+(dest.address-page.data->GetGPUVirtualAddress());
            dest.buffer=gpu;
        }
        immutable.clear();
        d.frame->retired.push_back(std::move(page.data));
        page={};
    }
    void uploadBuffer(UINT id,const BYTE* bytes,UINT length,bool dynamic){
        removeBuffer(id);
        if(!length)return;
        auto& page=streams[dynamic];
        if(length>page.capacity-page.used){
            if(!dynamic)finishStaticPage();
            UINT capacity=std::max(2u<<20,(length+15)&~15u);
            auto r=d.buffer(capacity);
            page={r,Device::map(r),capacity,0};
        }
        memcpy(page.address+page.used,bytes,length);
        buffers[id]={page.data,page.data->GetGPUVirtualAddress()+page.used,length};
        page.used+=(length+15)&~15u;
        if(!dynamic){
            immutable.push_back(id);
            if(page.used==page.capacity)finishStaticPage();
        }
    }
    D3D12_CPU_DESCRIPTOR_HANDLE rtv(Image& t,UINT level=0){
        auto cpu=d.cpu(colorSlots.Get(),0,d.rStep);
        D3D12_RENDER_TARGET_VIEW_DESC desc{};
        desc.Format=t.format;
        desc.ViewDimension=t.samples>1?D3D12_RTV_DIMENSION_TEXTURE2DMS:D3D12_RTV_DIMENSION_TEXTURE2D;
        if(t.samples==1)desc.Texture2D.MipSlice=level;
        d.device->CreateRenderTargetView(t.res.Get(),&desc,cpu);
        return cpu;
    }
    D3D12_CPU_DESCRIPTOR_HANDLE dsv(Image& t){
        auto cpu=d.cpu(depthSlots.Get(),0,d.dStep);
        D3D12_DEPTH_STENCIL_VIEW_DESC desc{};
        desc.Format=Depth;
        desc.ViewDimension=t.samples>1?D3D12_DSV_DIMENSION_TEXTURE2DMS:D3D12_DSV_DIMENSION_TEXTURE2D;
        d.device->CreateDepthStencilView(t.res.Get(),&desc,cpu);
        return cpu;
    }
    void view(Image* t,D3D12_CPU_DESCRIPTOR_HANDLE handle,int level=-1){
        D3D12_SHADER_RESOURCE_VIEW_DESC v{};
        v.Format=!t?Unorm:t->depth()?DXGI_FORMAT_R32_FLOAT:t->format;
        v.Shader4ComponentMapping=D3D12_DEFAULT_SHADER_4_COMPONENT_MAPPING;
        UINT base=level<0?0u:UINT(level),levels=level<0&&t?t->levels:1;
        if(t&&t->samples>1)v.ViewDimension=D3D12_SRV_DIMENSION_TEXTURE2DMS;
        else if(t&&t->kind==3){
            v.ViewDimension=D3D12_SRV_DIMENSION_TEXTURE3D;
            v.Texture3D.MostDetailedMip=base;
            v.Texture3D.MipLevels=levels;
        }else if(t&&t->kind==2){
            v.ViewDimension=D3D12_SRV_DIMENSION_TEXTURECUBE;
            v.TextureCube.MipLevels=levels;
        }else if(t&&t->kind==1){
            v.ViewDimension=D3D12_SRV_DIMENSION_TEXTURE2DARRAY;
            v.Texture2DArray.MipLevels=levels;
            v.Texture2DArray.MostDetailedMip=base;
            v.Texture2DArray.ArraySize=t->layers;
        }else {
            v.ViewDimension=D3D12_SRV_DIMENSION_TEXTURE2D;
            v.Texture2D.MostDetailedMip=base;
            v.Texture2D.MipLevels=levels;
        }
        d.device->CreateShaderResourceView(t?t->res.Get():nullptr,&v,handle);
    }
    static D3D12_SAMPLER_DESC sampler(UINT flags){
        D3D12_SAMPLER_DESC s{};
        s.AddressU=D3D12_TEXTURE_ADDRESS_MODE(1+(flags&3));
        s.AddressV=D3D12_TEXTURE_ADDRESS_MODE(1+((flags>>2)&3));
        s.AddressW=D3D12_TEXTURE_ADDRESS_MODE(1+((flags>>17)&3));
        s.MinLOD=0;
        s.MaxLOD=(flags&128)?D3D12_FLOAT32_MAX:0;
        s.MaxAnisotropy=std::max(1u,(flags>>8)&31);
        UINT compare=(flags>>13)&15;
        s.ComparisonFunc=D3D12_COMPARISON_FUNC(compare?compare:1);
        UINT filter=(flags&16?16:0)|(flags&32?4:0)|(flags&64?1:0);
        if(s.MaxAnisotropy>1)filter=0x55;
        s.Filter=D3D12_FILTER(filter|(compare?128:0));
        return s;
    }
    void bindings(const UINT* pairs,UINT count,int level=-1){
        if(!count)return;
        ensure(count<=Bindings,"Material uses too many texture slots");
        std::array<UINT,Bindings> flags{};
        for(UINT i=0;i<count;i++)flags[i]=pairs[2*i+1];
        std::string key((char*)flags.data(),count*4);
        auto& w=*current;
        for(;;){
            if(w.heap>=w.heaps.size()){
                auto h=std::make_unique<Table>();
                h->views=heap(Views,MaxViews,true);
                h->samplers=heap(Samplers,MaxSamplers,true);
                w.heaps.push_back(std::move(h));
            }
            auto& h=*w.heaps[w.heap];
            if(h.used+Bindings>MaxViews||h.usedSamplers+Bindings>MaxSamplers){++w.heap;continue;}
            auto [it,added]=h.offsets.try_emplace(key,h.usedSamplers);
            const UINT offset=it->second;
            for(UINT i=0;i<count;i++){
                const UINT id=pairs[i*2];
                auto* t=id?&image(id):nullptr;
                if(t&&level<0)transition(*t,ShaderRead);
                view(t,d.cpu(h.views.Get(),h.used+i,d.sStep),level);
                if(added){
                    auto s=sampler(flags[i]);
                    d.device->CreateSampler(&s,d.cpu(h.samplers.Get(),offset+i,samplerSize));
                }
            }
            if(added)h.usedSamplers+=count;
            ID3D12DescriptorHeap* heaps[]={h.views.Get(),h.samplers.Get()};
            cmd()->SetDescriptorHeaps(2,heaps);
            cmd()->SetGraphicsRootDescriptorTable(1,{h.views->GetGPUDescriptorHandleForHeapStart().ptr+UINT64(h.used)*d.sStep});
            cmd()->SetGraphicsRootDescriptorTable(2,{h.samplers->GetGPUDescriptorHandleForHeapStart().ptr+UINT64(offset)*samplerSize});
            h.used+=count;
            break;
        }
    }
    using Pipeline=D3D12_GRAPHICS_PIPELINE_STATE_DESC;
    Pipeline pipeline(Shader& shader,DXGI_FORMAT color,UINT samples,bool depth){
        Pipeline p{};
        p.pRootSignature=signature.Get();
        p.VS={shader.vs.data(),shader.vs.size()};
        p.PS={shader.ps.data(),shader.ps.size()};
        if(!shader.gs.empty())p.GS={shader.gs.data(),shader.gs.size()};
        p.SampleMask=UINT_MAX;
        p.SampleDesc.Count=samples;
        p.PrimitiveTopologyType=D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
        p.NumRenderTargets=color!=DXGI_FORMAT_UNKNOWN;
        p.RTVFormats[0]=color;
        p.DSVFormat=depth?Depth:DXGI_FORMAT_UNKNOWN;
        auto& rs=p.RasterizerState;
        rs.FillMode=D3D12_FILL_MODE_SOLID;
        rs.CullMode=D3D12_CULL_MODE_NONE;
        rs.MultisampleEnable=samples>1;
        rs.DepthClipEnable=TRUE;
        p.DepthStencilState.DepthFunc=D3D12_COMPARISON_FUNC_ALWAYS;
        auto& b=p.BlendState.RenderTarget[0];
        b.RenderTargetWriteMask=D3D12_COLOR_WRITE_ENABLE_ALL;
        b.SrcBlend=b.SrcBlendAlpha=D3D12_BLEND_ONE;
        b.DestBlend=b.DestBlendAlpha=D3D12_BLEND_ZERO;
        b.BlendOp=b.BlendOpAlpha=D3D12_BLEND_OP_ADD;
        return p;
    }
    static D3D12_BLEND blend(UINT mode,bool alpha){
        switch(mode){
        case 0:return D3D12_BLEND_ZERO;
        case 1:return D3D12_BLEND_ONE;
        case 768:return alpha?D3D12_BLEND_SRC_ALPHA:D3D12_BLEND_SRC_COLOR;
        case 769:return alpha?D3D12_BLEND_INV_SRC_ALPHA:D3D12_BLEND_INV_SRC_COLOR;
        case 770:return D3D12_BLEND_SRC_ALPHA;
        case 771:return D3D12_BLEND_INV_SRC_ALPHA;
        case 772:return D3D12_BLEND_DEST_ALPHA;
        case 773:return D3D12_BLEND_INV_DEST_ALPHA;
        case 774:return alpha?D3D12_BLEND_DEST_ALPHA:D3D12_BLEND_DEST_COLOR;
        case 775:return alpha?D3D12_BLEND_INV_DEST_ALPHA:D3D12_BLEND_INV_DEST_COLOR;
        case 776:return D3D12_BLEND_SRC_ALPHA_SAT;
        case 32769:case 32771:return D3D12_BLEND_BLEND_FACTOR;
        case 32770:case 32772:return D3D12_BLEND_INV_BLEND_FACTOR;
        default:throw std::runtime_error("Unknown blend factor");
        }
    }
    static D3D12_BLEND_OP operation(UINT mode){
        switch(mode){
        case 32774:return D3D12_BLEND_OP_ADD;
        case 32775:return D3D12_BLEND_OP_MIN;
        case 32776:return D3D12_BLEND_OP_MAX;
        case 32778:return D3D12_BLEND_OP_SUBTRACT;
        case 32779:return D3D12_BLEND_OP_REV_SUBTRACT;
        default:throw std::runtime_error("Unknown blend operation");
        }
    }
    static DXGI_FORMAT attribute(UINT type,UINT size,bool normalized){
        static constexpr DXGI_FORMAT formats[][4]={
#define ENTRY(X,Y,C) {DXGI_FORMAT_R##X##_##C,DXGI_FORMAT_R##X##G##X##_##C,Y,DXGI_FORMAT_R##X##G##X##B##X##A##X##_##C}
            ENTRY(8,DXGI_FORMAT_UNKNOWN,SINT),ENTRY(8,DXGI_FORMAT_UNKNOWN,UINT),
            ENTRY(16,DXGI_FORMAT_UNKNOWN,SINT),ENTRY(16,DXGI_FORMAT_UNKNOWN,UINT),
            ENTRY(32,DXGI_FORMAT_R32G32B32_SINT,SINT),ENTRY(32,DXGI_FORMAT_R32G32B32_UINT,UINT),
            ENTRY(32,DXGI_FORMAT_R32G32B32_FLOAT,FLOAT),ENTRY(16,DXGI_FORMAT_UNKNOWN,FLOAT),
            ENTRY(8,DXGI_FORMAT_UNKNOWN,SNORM),ENTRY(8,DXGI_FORMAT_UNKNOWN,UNORM),
            ENTRY(16,DXGI_FORMAT_UNKNOWN,SNORM),ENTRY(16,DXGI_FORMAT_UNKNOWN,UNORM)
#undef ENTRY
        };
        UINT index=type==5131?7:type-5120;
        ensure(index<8&&size&&size<=4,"Invalid attribute format");
        auto format=formats[index+(normalized&&index<4?8:0)][size-1];
        ensure(format!=DXGI_FORMAT_UNKNOWN,"Three-lane packed attribute must be expanded");
        return format;
    }
    static FLOAT asFloat(UINT bits){FLOAT value;memcpy(&value,&bits,4);return value;}
    void clear(const UINT* p){
        if(p[1]&&(p[3]&0x4000)){
            auto& t=image(p[1]);transition(t,Target);
            FLOAT color[]={asFloat(p[4]),asFloat(p[5]),asFloat(p[6]),asFloat(p[7])};
            cmd()->ClearRenderTargetView(rtv(t),color,0,nullptr);
        }
        if(p[2]&&(p[3]&0x100)){
            auto& t=image(p[2]);transition(t,Write);
            cmd()->ClearDepthStencilView(dsv(t),D3D12_CLEAR_FLAG_DEPTH,asFloat(p[8]),0,0,nullptr);
        }
    }
    static void validateDraw(const UINT* p,UINT length){
        ensure(length>=33&&p[0]==7&&p[31]<=32&&p[32]<=Bindings&&
            length==33+8*p[31]+2*p[32],"Invalid draw packet");
    }
    // Adjacent meshes usually use one camera and the same render targets.
    // Keep the command list's bindings for that run only. Copy packet
    // values here because JS reuses the packet on its very next draw.
    struct DrawBindings {
        ID3D12PipelineState* pipeline=nullptr;
        std::array<UINT,10> output; // color, depth, viewport and scissor
        D3D12_PRIMITIVE_TOPOLOGY topology;
        UINT textures;
        std::array<UINT,2*Bindings> pairs;
    } previous;
    // Startup and draw use the same PSO key. Buffer identities, offsets,
    // textures, and disabled depth/blend parameters do not affect the PSO.
    ID3D12PipelineState* drawState(const UINT* p,DXGI_FORMAT format,UINT samples,bool depth,bool warm){
        auto& shader=shaders.at(p[1]);
        const UINT n=p[31],mode=p[12];
        std::array<UINT,17+32*3> key;
        key[0]=format;key[1]=samples;key[2]=depth;key[3]=mode;
        std::copy_n(p+18,13,key.data()+4);
        if(!depth||!p[18])key[4]=key[5]=0;
        if(!p[27])std::fill_n(key.data()+9,6,0u);
        for(UINT i=0;i<n;i++){
            auto a=p+33+8*i;
            key[17+3*i]=a[0];key[18+3*i]=attribute(a[2],a[3],a[4]);key[19+3*i]=a[7];
        }
        auto& state=shader.pipelines[std::string((char*)key.data(),(17+3*n)*sizeof(UINT))];
        if(!state){
            std::array<D3D12_INPUT_ELEMENT_DESC,32> attrs;
            for(UINT i=0;i<n;i++){
                const UINT* a=key.data()+17+3*i;
                attrs[i]={"TEXCOORD",a[0],DXGI_FORMAT(a[1]),i,0,a[2]?D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA:
                    D3D12_INPUT_CLASSIFICATION_PER_VERTEX_DATA,a[2]};
            }
            auto desc=pipeline(shader,format,samples,depth);
            desc.InputLayout={attrs.data(),n};
            desc.PrimitiveTopologyType=mode==0?D3D12_PRIMITIVE_TOPOLOGY_TYPE_POINT:
                mode<4?D3D12_PRIMITIVE_TOPOLOGY_TYPE_LINE:D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
            auto& ds=desc.DepthStencilState;
            if(depth&&p[18]){
                ds.DepthEnable=TRUE;
                ds.DepthFunc=D3D12_COMPARISON_FUNC(p[18]-511);
                ds.DepthWriteMask=p[19]?D3D12_DEPTH_WRITE_MASK_ALL:D3D12_DEPTH_WRITE_MASK_ZERO;
            }
            auto& r=desc.RasterizerState;
            r.CullMode=p[21]==1029?D3D12_CULL_MODE_BACK:p[21]==1028?D3D12_CULL_MODE_FRONT:D3D12_CULL_MODE_NONE;
            r.FrontCounterClockwise=p[22];
            r.SlopeScaledDepthBias=asFloat(p[29]);
            r.DepthBias=int(asFloat(p[30]));
            auto& b=desc.BlendState.RenderTarget[0];
            b.RenderTargetWriteMask=BYTE(p[20]);
            if(p[27]){
                b.BlendEnable=TRUE;
                b.SrcBlend=blend(p[23],false);b.DestBlend=blend(p[24],false);
                b.SrcBlendAlpha=blend(p[25],true);b.DestBlendAlpha=blend(p[26],true);
                b.BlendOp=operation(p[27]);b.BlendOpAlpha=operation(p[28]);
            }
            DX(d.device->CreateGraphicsPipelineState(&desc,IID_PPV_ARGS(&state)));
            if(warm)++stats.warmed;else ++stats.lazy;
        }
        return state.Get();
    }
    void draw(const UINT* p,UINT length,const BYTE* constants,UINT bytes){
        validateDraw(p,length);
        ensure(bytes<=65536,"Invalid constant buffer size");
        const UINT n=p[31],textures=p[32],mode=p[12];
        Image *color=p[2]?&image(p[2]):nullptr,*depth=p[3]?&image(p[3]):nullptr;
        ensure(color||depth,"Missing attachment");
        auto& target=color?*color:*depth;
        DXGI_FORMAT format=color?color->format:DXGI_FORMAT_UNKNOWN;
        std::array<D3D12_VERTEX_BUFFER_VIEW,32> views;
        for(UINT i=0;i<n;i++){
            auto a=p+33+8*i;
            const auto& v=buffers.at(a[1]);
            ensure(a[6]<=v.size,"Invalid attribute offset");
            views[i]={v.address+a[6],v.size-a[6],a[5]};
        }
        D3D12_PRIMITIVE_TOPOLOGY topology=mode==0?D3D_PRIMITIVE_TOPOLOGY_POINTLIST:
            mode==1?D3D_PRIMITIVE_TOPOLOGY_LINELIST:mode==3?D3D_PRIMITIVE_TOPOLOGY_LINESTRIP:
            mode==5?D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP:D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST;
        auto pipeline=drawState(p,format,target.samples,depth!=nullptr,false);
        const bool first=!previous.pipeline;
        if(pipeline!=previous.pipeline)cmd()->SetPipelineState(pipeline);
        if(first)cmd()->SetGraphicsRootSignature(signature.Get());
        previous.pipeline=nullptr; // Do not reuse any partial state on error.
        if(bytes){
            auto data=reserve(bytes);
            memcpy(data.ptr,constants,bytes);
            cmd()->SetGraphicsRootConstantBufferView(0,data.address());
        }
        const bool changedOutput=first||!std::equal(p+2,p+12,previous.output.begin());
        const UINT* pairs=p+33+8*n;
        if(changedOutput||textures!=previous.textures||!std::equal(pairs,pairs+2*textures,previous.pairs.begin())){
            bindings(pairs,textures);
            previous.textures=textures;
            std::copy_n(pairs,2*textures,previous.pairs.begin());
        }
        if(changedOutput){
            D3D12_CPU_DESCRIPTOR_HANDLE rt{},ds{};
            if(color){transition(*color,Target);rt=rtv(*color);}
            if(depth){transition(*depth,Write);ds=dsv(*depth);}
            cmd()->OMSetRenderTargets(color?1:0,&rt,FALSE,depth?&ds:nullptr);
            D3D12_VIEWPORT vp{float(INT(p[4])),float(INT(p[5])),float(p[6]),float(p[7]),0,1};
            D3D12_RECT rect{LONG(p[8]),LONG(p[9]),LONG(p[8]+p[10]),LONG(p[9]+p[11])};
            cmd()->RSSetViewports(1,&vp);cmd()->RSSetScissorRects(1,&rect);
            std::copy_n(p+2,10,previous.output.begin());
        }
        if(first||topology!=previous.topology)cmd()->IASetPrimitiveTopology(topology);
        previous.topology=topology;
        if(n)cmd()->IASetVertexBuffers(0,n,views.data());
        if(p[16]){
            const auto& v=buffers.at(p[16]);
            ensure((p[17]==2||p[17]==4)&&UINT64(p[13])+UINT64(p[14])*p[17]<=v.size,"Invalid index range");
            D3D12_INDEX_BUFFER_VIEW indices{v.address,v.size,p[17]==2?DXGI_FORMAT_R16_UINT:DXGI_FORMAT_R32_UINT};
            cmd()->IASetIndexBuffer(&indices);
            cmd()->DrawIndexedInstanced(p[14],p[15],p[13]/p[17],0,0);
        }else cmd()->DrawInstanced(p[14],p[15],p[13],0);
        previous.pipeline=pipeline;
    }
    static constexpr UINT Overlay=UINT_MAX,Vignette=Overlay-1,Compass=Overlay-2,Bearing=Overlay-3;
    Shader mip,flip,depthResolve,overlay,blur,panel;
    ID3D12PipelineState* fullscreenState(Shader& shader,DXGI_FORMAT format,bool warm){
        const bool depth=format==Depth;
        auto& state=shader.pipelines[std::to_string(format)];
        if(!state){
            auto desc=pipeline(shader,depth?DXGI_FORMAT_UNKNOWN:format,1,depth);
            if(depth){
                desc.DepthStencilState.DepthEnable=TRUE;
                desc.DepthStencilState.DepthWriteMask=D3D12_DEPTH_WRITE_MASK_ALL;
            }
            if(&shader==&overlay||&shader==&panel){
                auto& b=desc.BlendState.RenderTarget[0];
                b.BlendEnable=TRUE;
                b.SrcBlend=&shader==&panel?D3D12_BLEND_ONE:D3D12_BLEND_SRC_ALPHA;
                b.DestBlend=b.DestBlendAlpha=D3D12_BLEND_INV_SRC_ALPHA;
            }
            DX(d.device->CreateGraphicsPipelineState(&desc,IID_PPV_ARGS(&state)));
            if(warm)++stats.fullscreen;else ++stats.lazy;
        }
        return state.Get();
    }
    void fullscreen(Shader& shader,UINT source,DXGI_FORMAT format,UINT width,UINT height,int level=-1){
        cmd()->SetGraphicsRootSignature(signature.Get());
        cmd()->SetPipelineState(fullscreenState(shader,format,false));
        // Keep the shade and moving heading under the foreground art. A
        // null SRV samples transparent black when a layer isn't visible.
        constexpr UINT linearClamp=10+16+32;
        UINT pairs[]={source,linearClamp,hudLayers>=1?Vignette:0,linearClamp,
                      hudLayers>=2?Compass:0,linearClamp,hudLayers>=3?Bearing:0,linearClamp};
        bindings(pairs,&shader==&overlay?4:1,level);
        float w=float(width),h=float(height);
        if(cinema && &shader==&flip){
            float scale=std::min(w/16,h/9);
            w=scale*16;h=scale*9;
        }
        D3D12_VIEWPORT vp{(width-w)*.5f,(height-h)*.5f,w,h,0,1};
        D3D12_RECT rect{0,0,LONG(width),LONG(height)};
        cmd()->RSSetViewports(1,&vp);cmd()->RSSetScissorRects(1,&rect);
        cmd()->IASetPrimitiveTopology(D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
        cmd()->DrawInstanced(3,1,0,0);
    }
    void generate(UINT id){
        auto& t=image(id);
        if(t.levels<=1)return;
        ensure(t.layers==1&&!t.depth(),"Expected a 2D mip surface");
        transition(t,ShaderRead);
        for(UINT i=1;i<t.levels;i++){
            substate(t,i,ShaderRead,Target);
            auto handle=rtv(t,i);
            cmd()->OMSetRenderTargets(1,&handle,FALSE,nullptr);
            fullscreen(mip,id,t.format,std::max(t.width>>i,1u),std::max(t.height>>i,1u),i-1);
            substate(t,i,Target,ShaderRead);
        }
    }
    void resolve(UINT source,UINT destination){
        auto& a=image(source);auto& b=image(destination);
        ensure(a.width==b.width&&a.height==b.height&&a.format==b.format&&b.samples==1,"Mismatched resolve surfaces");
        if(a.samples==1){
            transition(a,D3D12_RESOURCE_STATE_COPY_SOURCE);transition(b,D3D12_RESOURCE_STATE_COPY_DEST);
            auto from=Device::subresource(a.res.Get()),to=Device::subresource(b.res.Get());
            cmd()->CopyTextureRegion(&to,0,0,0,&from,nullptr);
        }else if(a.depth()){
            transition(b,Write);
            auto ds=dsv(b);
            cmd()->OMSetRenderTargets(0,nullptr,FALSE,&ds);
            fullscreen(depthResolve,source,Depth,b.width,b.height);
        }else{
            transition(a,D3D12_RESOURCE_STATE_RESOLVE_SOURCE);transition(b,D3D12_RESOURCE_STATE_RESOLVE_DEST);
            cmd()->ResolveSubresource(b.res.Get(),0,a.res.Get(),0,a.format);
        }
    }
    std::vector<BYTE> read(UINT id,bool unpremultiply){
        auto& t=image(id);
        ensure(t.samples==1&&t.bytes==4,"Readback requires a resolved RGBA surface");
        UINT width=t.width*4,pitch=(width+255)&~255u;
        Resource data=d.buffer(pitch*t.height,D3D12_HEAP_TYPE_READBACK);
        transition(t,D3D12_RESOURCE_STATE_COPY_SOURCE);
        auto from=Device::subresource(t.res.Get()),to=Device::footprint(data.Get(),t.width,t.height,pitch,t.format);
        cmd()->CopyTextureRegion(&to,0,0,0,&from,nullptr);
        d.submit();
        d.wait(d.serial);
        std::vector<BYTE> result(width*t.height);
        BYTE* bytes;
        DX(data->Map(0,nullptr,(void**)&bytes));
        for(UINT i=0;i<t.height;i++)memcpy(result.data()+width*i,bytes+pitch*(t.height-i-1),width);
        data->Unmap(0,nullptr);
        if(unpremultiply)for(size_t j=0;j<result.size();j+=4){
            UINT a=result[j+3];
            if(a&&a<255)for(UINT c=0;c<3;c++)result[j+c]=BYTE(std::min(255u,(result[j+c]*255u+a/2)/a));
        }
        return result;
    }
public:
    static std::vector<BYTE> compile(const std::string& source,UINT stage){
        ComPtr<ID3DBlob> shader,errors;
        auto result=D3DCompile(source.data(),source.size(),nullptr,nullptr,nullptr,"main",
            stage==0?"vs_5_1":stage==1?"ps_5_1":"gs_5_1",D3DCOMPILE_OPTIMIZATION_LEVEL1,0,&shader,&errors);
        if(FAILED(result)&&errors)throw std::runtime_error((const char*)errors->GetBufferPointer());
        DX(result);
        auto ptr=static_cast<BYTE*>(shader->GetBufferPointer());
        return {ptr,ptr+shader->GetBufferSize()};
    }
    explicit Raster(Device& device,const std::string& hudShader):d(device){
        colorSlots=heap(RTV,1,false);
        depthSlots=heap(DSV,1,false);
        samplerSize=d.device->GetDescriptorHandleIncrementSize(Samplers);
        D3D12_DESCRIPTOR_RANGE ranges[2]={{D3D12_DESCRIPTOR_RANGE_TYPE_SRV,Bindings,0,0,0},
            {D3D12_DESCRIPTOR_RANGE_TYPE_SAMPLER,Bindings,0,0,0}};
        D3D12_ROOT_PARAMETER params[3]{};
        params[0].ParameterType=D3D12_ROOT_PARAMETER_TYPE_CBV;
        for(UINT i=0;i<2;i++){
            params[i+1].ParameterType=D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
            params[i+1].DescriptorTable={1,ranges+i};
        }
        D3D12_ROOT_SIGNATURE_DESC desc{3,params,0,nullptr,D3D12_ROOT_SIGNATURE_FLAG_ALLOW_INPUT_ASSEMBLER_INPUT_LAYOUT};
        ComPtr<ID3DBlob> data,error;
        DX(D3D12SerializeRootSignature(&desc,D3D_ROOT_SIGNATURE_VERSION_1,&data,&error));
        DX(d.device->CreateRootSignature(0,data->GetBufferPointer(),data->GetBufferSize(),IID_PPV_ARGS(&signature)));
        panel.vs=blur.vs=overlay.vs=mip.vs=flip.vs=depthResolve.vs=compile(R"(
            struct Vertex {float4 p:SV_Position;float2 uv:TEXCOORD0;};
            Vertex main(uint id:SV_VertexID) {
                Vertex v;
                v.uv=float2((id<<1)&2,id&2);
                v.p=float4(v.uv*float2(2,-2)+float2(-1,1),0,1);
                return v;
            })",0);
        const std::string prefix="Texture2D tex:register(t0); SamplerState s:register(s0); float4 main(float4 p:SV_Position,float2 uv:TEXCOORD0):SV_Target {";
        // A single bilinear tap covers a 2x2 box, but misses whole rows
        // or columns when halving odd sizes (including the bloom pyramid).
        // For 2n+1 -> n, output i overlaps three source texels in the ratio
        // (n-i) : n : (i+1). Two equal bilinear taps give those weights.
        mip.ps=compile(prefix+R"(
            uint w,h;
            tex.GetDimensions(w,h);
            bool x=w>1 && (w&1), y=h>1 && (h&1);
            if(!x && !y)return tex.SampleLevel(s,uv,0);
            float2 size=float2(w,h),odd=float2(x,y);
            float2 lo=lerp(uv,(2*p.xy-.5+2*p.xy/size)/size,odd);
            float2 hi=lo+odd*(1+1/size)/size;
            float4 sum=tex.SampleLevel(s,lo,0)+tex.SampleLevel(s,hi,0);
            if(!x || !y)return .5*sum;
            return .25*(sum+tex.SampleLevel(s,float2(lo.x,hi.y),0)
                            +tex.SampleLevel(s,float2(hi.x,lo.y),0));
        })",1);
        overlay.ps=compile(hudShader,1);
        flip.ps=compile(prefix+"return tex.SampleLevel(s,float2(uv.x,1-uv.y),0);}",1);
        // Blur the scene under a modal, in window rather than internal
        // render pixels. The menu texture itself stays crisp. Match CSS
        // compositing by blending premultiplied Skia colors in sRGB here.
        panel.ps=compile(prefix+"return tex.SampleLevel(s,uv,0);}",1);
        blur.ps=compile(prefix+R"(
            float2 pixel=float2(ddx(uv.x),ddy(uv.y));
            uv.y=1-uv.y;
            float4 result=0;
            [unroll] for(int i=-2;i<=2;++i)
            [unroll] for(int j=-2;j<=2;++j){
                float weight=exp(-.5*(i*i+j*j));
                result+=weight*tex.SampleLevel(s,uv+float2(i,j)*pixel*5,0);
            }
            return result/6.168924;
        })",1);
        // Sample zero lies near one edge of the pixel. Using it alone can
        // blur a mostly covered face or sharpen the background. At 4x use
        // the second-nearest depth so half coverage favors the foreground,
        // without inventing a surface between the subject and background.
        depthResolve.ps=compile(R"(
            Texture2DMS<float> tex:register(t0);
            float main(float4 p:SV_Position):SV_Depth {
                uint w,h,samples;
                tex.GetDimensions(w,h,samples);
                int2 xy=int2(p.xy);
                float a=tex.Load(xy,0);
                if(samples!=4)return a;
                float b=tex.Load(xy,1),c=tex.Load(xy,2),d=tex.Load(xy,3);
                return min(max(min(a,b),min(c,d)),min(max(a,b),max(c,d)));
            })",1);
        fullscreenState(overlay,Device::SRGB,true);
        fullscreenState(flip,Unorm,true);
        fullscreenState(blur,Unorm,true);
        fullscreenState(panel,Unorm,true);
        fullscreenState(depthResolve,Depth,true);
        for(const auto& s:surfaces)if(s.format!=Depth)fullscreenState(mip,s.format,true);
    }
    ~Raster(){try{d.wait(d.serial);}catch(...){}}
    void program(UINT id,std::vector<BYTE> vs,std::vector<BYTE> ps,std::vector<BYTE> gs){
        shaders.try_emplace(id,Shader{std::move(vs),std::move(ps),std::move(gs),{}});
    }
    // No command list or live buffers are required. Replace the draw's
    // attachment IDs and viewport X with color format, depth flag and samples.
    bool warm(const UINT* p,UINT length){
        validateDraw(p,length);
        const auto format=p[2]==UINT_MAX?DXGI_FORMAT_UNKNOWN:surface(p[2]).format;
        ensure(p[3]<=1&&format!=Depth&&(p[3]||format!=DXGI_FORMAT_UNKNOWN),"Invalid pipeline attachments");
        ensure(p[4]==1||p[4]==2||p[4]==4,"Invalid pipeline sample count");
        ensure(shaders.count(p[1]),"Unknown pipeline program");
        const UINT before=stats.warmed;
        drawState(p,format,p[4],p[3]!=0,true);
        return before!=stats.warmed;
    }
    PipelineStats pipelineStats()const{return stats;}
    std::vector<BYTE> execute(const UINT* p,UINT size,const BYTE* bytes,UINT length){
        static const UINT minimum[]={0,10,9,2,3,2,9,33,3,2,3,3};
        ensure(size&&p[0]&&p[0]<std::size(minimum)&&size>=minimum[p[0]],"Malformed raster command");
        begin();
        // A clear, upload, resolve or readback can replace resources,
        // transition images or close this command list.
        if(p[0]!=7)previous.pipeline=nullptr;
        switch(p[0]){
        case 1:create(p);break;
        case 2:upload(p,bytes,length);break;
        case 3:release(p[1]);break;
        case 4:uploadBuffer(p[1],bytes,length,p[2]);break;
        case 5:removeBuffer(p[1]);break;
        case 6:clear(p);break;
        case 7:draw(p,size,bytes,length);break;
        case 8:resolve(p[1],p[2]);break;
        case 9:generate(p[1]);break;
        case 10:
            screen=p[1];cinema=p[2];menu=size>3&&p[3];
            hudLayers=size>4?p[4]:0;
            break;
        case 11:return read(p[1],p[2]);
        }
        return {};
    }
    void hud(UINT w,UINT h,const BYTE* pixels,UINT layer){
        ensure(layer<=3,"Invalid HUD layer");
        previous.pipeline=nullptr;
        begin();
        const UINT id=Overlay-layer;
        auto it=images.find(id);
        if(it==images.end()||it->second.width!=w||it->second.height!=h){
            UINT allocate[]={1,id,w,h,1,0,1,1,0,0};
            create(allocate);
        }
        UINT copy[]={2,id,0,0,0,0,w,h,1};
        upload(copy,pixels,4*w*h);
    }
    void compose(bool drawHud){
        previous.pipeline=nullptr;
        begin();
        auto target=d.frame->target.Get();
        d.barrier(target,Present,Target);
        auto rt=d.cpu(colorSlots.Get(),0,d.rStep);
        d.device->CreateRenderTargetView(target,nullptr,rt);
        cmd()->OMSetRenderTargets(1,&rt,FALSE,nullptr);
        if(cinema||!screen){
            FLOAT black[]={0,0,0,1};
            cmd()->ClearRenderTargetView(rt,black,0,nullptr);
        }
        const bool modal=drawHud&&menu&&!cinema;
        if(screen)fullscreen(modal?blur:flip,screen,Unorm,d.width,d.height);
        if(modal&&images.count(Overlay)){
            fullscreen(panel,Overlay,Unorm,d.width,d.height);
        }else if(drawHud&&images.count(Overlay)){
            auto srgb=d.cpu(d.rtv.Get(),d.index,d.rStep);
            cmd()->OMSetRenderTargets(1,&srgb,FALSE,nullptr);
            fullscreen(overlay,Overlay,Device::SRGB,d.width,d.height);
        }
        d.barrier(target,Target,Present);
    }
};
