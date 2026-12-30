// Single-threaded Win32 window. Only an active game captures relative input.
#pragma once
#include <windows.h>
#include <windowsx.h>
#include <vector>
#include <stdexcept>

// The window resources live in player.node. The process executable is Bun.
extern "C" IMAGE_DOS_HEADER __ImageBase;

class GameWindow {
    HWND hwnd = nullptr;
    HICON largeIcon = nullptr, smallIcon = nullptr;
    RECT restored{};
    bool fullscreen = false, locked = false, hidden = false;
    std::vector<int> events;
    void send(int kind,int a=0,int b=0,int c=0,int d=0,int e=0) {
        events.insert(events.end(),{kind,a,b,c,d,e});
    }
    LRESULT message(HWND win, UINT msg, WPARAM w, LPARAM l) {
        switch(msg) {
        case WM_CLOSE: send(0); return 0;
        case WM_KILLFOCUS: capture(false); send(1); break;
        case WM_SETFOCUS: send(2); break;
        case WM_SIZE:
            if(w!=SIZE_MINIMIZED && LOWORD(l) && HIWORD(l)) send(3,LOWORD(l),HIWORD(l));
            break;
        case WM_SYSKEYDOWN: case WM_SYSKEYUP: case WM_KEYDOWN: case WM_KEYUP: {
            if(w==VK_F4 && (l&(1<<29))) break;
            int mods=(GetKeyState(VK_SHIFT)<0) | ((GetKeyState(VK_CONTROL)<0)<<1)
                   | ((GetKeyState(VK_MENU)<0)<<2);
            send(msg==WM_KEYDOWN||msg==WM_SYSKEYDOWN?4:5,(int)w,mods,(l>>30)&1,(l>>16)&255);
            return 0;
        }
        case WM_SETCURSOR:
            if(locked && LOWORD(l)==HTCLIENT){ SetCursor(nullptr); return TRUE; }
            break;
        case WM_MOUSEMOVE: case WM_LBUTTONDOWN: case WM_LBUTTONUP:
        case WM_RBUTTONDOWN: case WM_RBUTTONUP: case WM_MBUTTONDOWN: case WM_MBUTTONUP:
        case WM_MOUSEWHEEL: {
            POINT p{GET_X_LPARAM(l),GET_Y_LPARAM(l)};
            if(msg==WM_MOUSEWHEEL)ScreenToClient(win,&p);
            if(locked && msg==WM_MOUSEMOVE)return 0;
            int button=msg==WM_MBUTTONUP||msg==WM_MBUTTONDOWN?1:msg==WM_RBUTTONUP||msg==WM_RBUTTONDOWN?2:0;
            int buttons=(w&MK_LBUTTON?1:0)|(w&MK_RBUTTON?2:0)|(w&MK_MBUTTON?4:0);
            bool down=msg==WM_LBUTTONDOWN||msg==WM_MBUTTONDOWN||msg==WM_RBUTTONDOWN;
            send(msg==WM_MOUSEMOVE?6:msg==WM_MOUSEWHEEL?9:down?7:8,p.x,p.y,button,buttons,-GET_WHEEL_DELTA_WPARAM(w));
            return 0;
        }
        case WM_INPUT:
            if(locked) {
                RAWINPUT raw{};
                UINT size=sizeof(raw);
                if(GetRawInputData((HRAWINPUT)l,RID_INPUT,&raw,&size,sizeof(RAWINPUTHEADER))==sizeof(raw)
                   && raw.header.dwType==RIM_TYPEMOUSE && !(raw.data.mouse.usFlags&MOUSE_MOVE_ABSOLUTE))
                    send(10,raw.data.mouse.lLastX,raw.data.mouse.lLastY);
            }
            break;
        }
        return DefWindowProcW(win,msg,w,l);
    }
    static LRESULT CALLBACK dispatch(HWND win,UINT msg,WPARAM w,LPARAM l) {
        auto self=(GameWindow*)GetWindowLongPtrW(win,GWLP_USERDATA);
        return self?self->message(win,msg,w,l):DefWindowProcW(win,msg,w,l);
    }
public:
    HWND open(UINT width,UINT height,bool invisible) {
        hidden=invisible;
        SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        WNDCLASSW wc{};
        wc.lpfnWndProc=dispatch;
        wc.hInstance=reinterpret_cast<HINSTANCE>(&__ImageBase);
        wc.hCursor=LoadCursorW(nullptr,IDC_ARROW);
        wc.lpszClassName=L"BritanniaD3D12";
        wc.hbrBackground=(HBRUSH)GetStockObject(BLACK_BRUSH);
        RegisterClassW(&wc);
        RECT r{0,0,(LONG)width,(LONG)height};
        AdjustWindowRect(&r,WS_OVERLAPPEDWINDOW,FALSE);
        hwnd=CreateWindowExW(0,wc.lpszClassName,L"Ultima VII   |   The Black Gate   ·   DirectX 12",
            WS_OVERLAPPEDWINDOW,CW_USEDEFAULT,CW_USEDEFAULT,r.right-r.left,r.bottom-r.top,
            nullptr,nullptr,wc.hInstance,nullptr);
        if(!hwnd)throw std::runtime_error("Win32 window creation failed");
        SetWindowLongPtrW(hwnd,GWLP_USERDATA,(LONG_PTR)this);
        auto setIcon=[&](WPARAM type,int metric) {
            int size=GetSystemMetricsForDpi(metric,GetDpiForWindow(hwnd));
            auto icon=(HICON)LoadImageW(wc.hInstance,MAKEINTRESOURCEW(1),IMAGE_ICON,size,size,0);
            if(icon)SendMessageW(hwnd,WM_SETICON,type,(LPARAM)icon);
            return icon;
        };
        largeIcon=setIcon(ICON_BIG,SM_CXICON);
        smallIcon=setIcon(ICON_SMALL,SM_CXSMICON);
        if(!hidden) {
            RAWINPUTDEVICE mouse{1,2,0,hwnd};
            if(!RegisterRawInputDevices(&mouse,1,sizeof(mouse)))throw std::runtime_error("Raw mouse registration failed");
            ShowWindow(hwnd,SW_SHOW);
        }
        return hwnd;
    }
    void capture(bool enabled) {
        enabled=enabled&&!hidden&&hwnd&&GetForegroundWindow()==hwnd;
        if(locked==enabled)return;
        locked=enabled;
        if(enabled) {
            RECT rect;
            GetClientRect(hwnd,&rect);
            MapWindowPoints(hwnd,nullptr,(POINT*)&rect,2);
            LONG x=(rect.right+rect.left)/2,y=(rect.top+rect.bottom)/2;
            RECT center{x,y,x+1,y+1};
            ClipCursor(&center);
            SetCursor(nullptr);
        } else {
            ClipCursor(nullptr);
            SetCursor(LoadCursorW(nullptr,IDC_ARROW));
        }
    }
    bool confirmQuit() {
        // Hidden QA windows must never prompt or take focus. Exercise
        // the safe default just as if the player had chosen No.
        if(hidden)return false;
        capture(false);
        return MessageBoxW(hwnd,
            L"Quit to the desktop? Progress since your last save will be lost.",
            L"Ultima VII", MB_YESNO|MB_ICONWARNING|MB_DEFBUTTON2)==IDYES;
    }
    void toggle() {
        if(hidden)return;
        capture(false);
        if(!fullscreen) {
            GetWindowRect(hwnd,&restored);
            MONITORINFO m{}; m.cbSize=sizeof(m);
            GetMonitorInfoW(MonitorFromWindow(hwnd,MONITOR_DEFAULTTONEAREST),&m);
            const auto& r=m.rcMonitor;
            SetWindowLongPtrW(hwnd,GWL_STYLE,WS_POPUP|WS_VISIBLE);
            SetWindowPos(hwnd,HWND_TOP,r.left,r.top,r.right-r.left,r.bottom-r.top,SWP_FRAMECHANGED);
        } else {
            SetWindowLongPtrW(hwnd,GWL_STYLE,WS_OVERLAPPEDWINDOW|WS_VISIBLE);
            SetWindowPos(hwnd,nullptr,restored.left,restored.top,restored.right-restored.left,
                restored.bottom-restored.top,SWP_NOZORDER|SWP_FRAMECHANGED);
        }
        fullscreen=!fullscreen;
    }
    // A first encounter with a new scene can compile many materials.
    // Service Win32 paint and focus messages between shader compilations,
    // keeping input queued for the game loop.
    void pump() {
        MSG m;
        while(PeekMessageW(&m,nullptr,0,0,PM_REMOVE)) {
            TranslateMessage(&m);
            DispatchMessageW(&m);
        }
    }
    std::vector<int> poll() {
        pump();
        std::vector<int> out;
        out.swap(events);
        return out;
    }
    ~GameWindow() {
        capture(false);
        if(hwnd)DestroyWindow(hwnd);
        if(largeIcon)DestroyIcon(largeIcon);
        if(smallIcon)DestroyIcon(smallIcon);
    }
};
