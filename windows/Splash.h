#pragma once
#include <math.h>
#include <stdint.h>
#include <string.h>
#include <stdlib.h>
#ifdef _WIN32
#include <windows.h>
#endif

// Original concert-hall art. The background is built once, never in the input loop.
namespace Splash {
namespace detail {
constexpr int W=760, H=450, mid=W/2;
struct Light {
    float r,g,b;
    Light operator+(Light q) const {return {r+q.r,g+q.g,b+q.b};}
    Light operator*(float f) const {return {r*f,g*f,b*f};}
    static int channel(float n){return n>255?255:n<0?0:int(n+0.5f);}
    uint32_t pixel() const {return (channel(r)<<16)|(channel(g)<<8)|channel(b);}
};
constexpr Light gold{255,199,116}, ivory{255,239,205};
constexpr Light notes[5]={{36,229,132},{255,76,96},{255,215,76},{54,152,255},{255,139,50}};
inline float sat(float f){return f<0?0:f>1?1:f;}
inline float sq(float f){return f*f;}
inline float line(float d,float width=1){return sat(width*.5f+.5f-fabsf(d));}
inline Light blend(Light p,Light q,float a){return p*(1-a)+q*a;}
inline unsigned randStep(unsigned &v){return (v=v*1664525u+1013904223u)>>8;}
inline void background(uint32_t *pixels){
    for(int row=0;row<H;++row){
        const float y=row+0.5f,dy=y-205;
        for(int col=0;col<mid;++col){
            const float x=mid-col-0.5f;
            // Midnight, with amber backlighting below the proscenium.
            const float vig=1.f/(1+sq(x*.0039f)+sq(dy*.005f));
            Light p=Light{6,6,15}+Light{19,15,32}*vig+Light{52,18,6}*
                    (1.f/(1+sq(x*.005f)+sq((y-70)*.011f)));
            // Folds of velvet drawn to the sides.
            const float edge=x-333+0.00097f*sq(y-309);
            if(edge>0){
                float fold=.55f+.32f*sinf(edge*.186f)+.11f*cosf(edge*.41f);
                p=blend(p,Light{15,6,21}+Light{89,19,29}*(fold*fold*(1-y*.0018f)),sat(edge/13));
            }
            // Concentric gilded arch and studded balcony rails.
            const float arch=sqrtf(x*x+sq(y-334)*1.40f);
            if(y<334){
                float light=line(arch-363)*.63f+line(arch-358)*.28f+line(arch-341)*.3f;
                if(fabsf(arch-350)<4){
                    float t=atan2f(x,(334-y)*1.1832f)*350;
                    float d=sq(fmodf(t+7,14)-7)+sq(arch-350);
                    light+=.85f/(1+d*.68f);
                }
                p=p+gold*(light*(.22f+.78f*sat((x-148)/136)));
            }
            // Thin sweeping beams from the fly loft.
            for(int k=0;k<2;++k){
                float d=(x-248-k*57+(y-30)*(.25f+k*.13f))/(12+y*.138f);
                p=p+Light{255,157,87}*(.11f*sq(sat(1-d*d))*sat((260-y)/228));
            }
            // Strings fan toward the viewer and vanish into the dark stage.
            if(y>244){
                float opacity=sat((y-244)/95)*sat((439-y)/42);
                for(int i=0;i<=2;++i){
                    float d=x-i*(58+(y-289)*.22f);
                    p=p+gold*((line(d,.7f)*.14f+.038f/(1+sq(d*.21f)))*opacity);
                }
                float d=y-361+sq(x)*.00038f;
                p=p+gold*((.22f*line(d)+.084f*line(d-6)+.04f/(1+sq(d/13)))*sat(x/185));
            }
            // Delicate double frame, with inset corners.
            float fx=col+.5f,fy=y<H-y?y:H-y,m=fx<fy?fx:fy;
            float stroke=.64f*line(m-1.5f)+.18f*line(m-9.5f);
            if(m>=14 && fx+fy<66)stroke+=.65f*(line(m-15.5f)+line(fx+fy-44));
            p=p+gold*stroke;
            pixels[W*row+col]=pixels[W*row+W-1-col]=p.pixel();
        }
    }
    // Amber dust motes. Leave the title clear.
    unsigned seed=2608;
    for(int i=0;i<235;++i){
        int x=11+int(randStep(seed)%(W-22)),y=11+int(randStep(seed)%(H-22));
        if(abs(x-mid)<232 && y>94 && y<251)continue;
        float shine=.14f+.63f*(randStep(seed)/16777216.f);
        for(int oy=-4;oy<=4;++oy)for(int ox=-4;ox<=4;++ox){
            auto &pixel=pixels[(y+oy)*W+x+ox];
            Light c{float((pixel>>16)&255),float((pixel>>8)&255),float(pixel&255)};
            pixel=(c+gold*(shine/(1.f+(ox*ox+oy*oy)*3))).pixel();
        }
    }
}
inline void notesAndTrack(uint32_t *pixels,float seconds,bool done){
    // Each fret has a metal bezel, luminous face, reflected edge and soft aura.
    for(int i=0;i<5;++i){
        const int cx=mid+(i-2)*58,cy=292;
        float pulse=done?1:sq(sat(cosf(3.15f*seconds-.87f*i)));
        for(int oy=-42;oy<=42;++oy)for(int ox=-42;ox<=42;++ox){
            int px=(cy+oy)*W+cx+ox;
            float x=ox+.5f,y=oy+.5f,r=sqrtf(x*x+y*y);
            auto b=pixels[px];
            Light p{float((b>>16)&255),float((b>>8)&255),float(b&255)};
            Light base=notes[i];
            float intensity=(.29f+.32f*pulse)*sq(sat(1-r/43));
            p=p+base*intensity;
            p=blend(p,base*(.5f+.24f*pulse),sat(16.5f-r));
            p=blend(p,{11,10,25},sat(15.35f-r));
            p=blend(p,base*(.64f+.28f*sat(.45f-y*.069f)+.12f*pulse),sat(13.25f-r));
            p=p+ivory*((.15f+.12f*pulse)*line(r-11.3f)+.54f*sq(sat(1-sq((y+6)/5)-sq(x/10))));
            pixels[px]=p.pixel();
        }
    }
    // An indeterminate glint. No fictional load percentage.
    float head=.5f-.5f*cosf(seconds*2.7f);
    for(int i=-129;i<129;++i){
        float t=(i+129)/258.f;
        float glow=done?1:1.f/(1+sq((t-head)*9));
        for(int j=0;j<2;++j)pixels[W*(343+j)+mid+i]=(Light{75,55,45}+gold*(.75f*glow)).pixel();
    }
}
} // detail
#ifdef _WIN32
namespace detail {
// The UI thread only writes the request and a copy of the status. No synchronous
// calls into the game or its updater from this worker.
inline HANDLE worker=nullptr;
inline SRWLOCK statusLock=SRWLOCK_INIT;
inline wchar_t status[140]={};
enum Request { Active, Finish, Dismiss };
inline volatile LONG request=Active;
inline LONG requested(){return InterlockedCompareExchange(&request,Active,Active);}

struct Scene {
    HDC canvas=nullptr;
    HBITMAP image=nullptr;
    HGDIOBJ previous=nullptr;
    uint32_t *backdrop=nullptr,*pixels=nullptr;
    HFONT mainTitle=nullptr,subtitle=nullptr,caption=nullptr;
    bool start(){
        canvas=CreateCompatibleDC(nullptr);
        if(!canvas)return false;
        BITMAPINFO bi={};
        bi.bmiHeader.biSize=sizeof(BITMAPINFOHEADER);
        bi.bmiHeader.biWidth=W;bi.bmiHeader.biHeight=-H;
        bi.bmiHeader.biPlanes=1;bi.bmiHeader.biBitCount=32;
        bi.bmiHeader.biCompression=BI_RGB;
        void *bits=nullptr;
        image=CreateDIBSection(canvas,&bi,DIB_RGB_COLORS,&bits,nullptr,0);
        if(!image||!bits)return false;
        pixels=static_cast<uint32_t*>(bits);
        previous=SelectObject(canvas,image);
        backdrop=static_cast<uint32_t*>(HeapAlloc(GetProcessHeap(),0,W*H*sizeof(uint32_t)));
        if(!backdrop || !previous)return false;
        auto font=[](int height,LPCWSTR family){
            return CreateFontW(-height,0,0,0,FW_NORMAL,FALSE,FALSE,FALSE,DEFAULT_CHARSET,
                OUT_DEFAULT_PRECIS,CLIP_DEFAULT_PRECIS,ANTIALIASED_QUALITY,DEFAULT_PITCH,family);
        };
        mainTitle=font(88,L"Georgia");subtitle=font(25,L"Georgia");caption=font(17,L"Segoe UI");
        background(backdrop);
        SetBkMode(canvas,TRANSPARENT);
        return true;
    }
    void label(LPCWSTR text,HFONT face,int y,int track,COLORREF color){
        HGDIOBJ saved=face?SelectObject(canvas,face):nullptr;
        SetTextCharacterExtra(canvas,track);SetTextColor(canvas,color);
        RECT r={42+track,y-55,W-42,y+55};
        DrawTextW(canvas,text,-1,&r,DT_CENTER|DT_VCENTER|DT_SINGLELINE|DT_NOPREFIX|DT_END_ELLIPSIS);
        if(saved)SelectObject(canvas,saved);
    }
    void paint(HWND w,float sec,bool done){
        GdiFlush();
        memcpy(pixels,backdrop,W*H*sizeof(uint32_t));
        notesAndTrack(pixels,sec,done);
        wchar_t copy[140]={};
        AcquireSRWLockShared(&statusLock);
        lstrcpynW(copy,status,140);
        ReleaseSRWLockShared(&statusLock);
        label(L"ENCORE",mainTitle,149,9,RGB(255,239,205));
        label(L"A Midnight Concerto",subtitle,222,3,RGB(255,222,175));
        label(done?L"Ready":copy,caption,376,0,RGB(249,231,210));
        PAINTSTRUCT ps={}; HDC dc=BeginPaint(w,&ps);
        RECT r;GetClientRect(w,&r);
        if(r.right==W && r.bottom==H)BitBlt(dc,0,0,W,H,canvas,0,0,SRCCOPY);
        else {
            SetStretchBltMode(dc,HALFTONE);SetBrushOrgEx(dc,0,0,nullptr);
            StretchBlt(dc,0,0,r.right,r.bottom,canvas,0,0,W,H,SRCCOPY);
        }
        EndPaint(w,&ps);
    }
    void release(){
        if(previous)SelectObject(canvas,previous);
        if(image)DeleteObject(image);
        if(canvas)DeleteDC(canvas);
        if(mainTitle)DeleteObject(mainTitle);
        if(subtitle)DeleteObject(subtitle);
        if(caption)DeleteObject(caption);
        if(backdrop)HeapFree(GetProcessHeap(),0,backdrop);
    }
    ULONGLONG born=0,fade=0;
};
inline LRESULT CALLBACK display(HWND w,UINT m,WPARAM a,LPARAM b){
    Scene *scene=reinterpret_cast<Scene*>(GetWindowLongPtrW(w,GWLP_USERDATA));
    if(m==WM_ERASEBKGND)return TRUE;
    if(m==WM_MOUSEACTIVATE)return MA_NOACTIVATE;
    if(m==WM_LBUTTONDOWN||m==WM_RBUTTONDOWN||m==WM_CLOSE){
        DestroyWindow(w);return 0;
    }
    if(m==WM_DESTROY){PostQuitMessage(0);return 0;}
    if(!scene)return DefWindowProcW(w,m,a,b);
    const ULONGLONG elapsed=GetTickCount64()-scene->born;
    const LONG cmd=requested();
    if(m==WM_PAINT){
        scene->paint(w,float(elapsed)*.001f,cmd==Finish);return 0;
    }
    if(m==WM_TIMER){
        if(cmd==Dismiss || elapsed>=20000){DestroyWindow(w);return 0;}
        if(!scene->fade && ((cmd==Finish && elapsed>=850) || elapsed>=19780))scene->fade=elapsed;
        int alpha=elapsed>=150?255:int(elapsed*255/150);
        if(scene->fade){
            if(elapsed-scene->fade>=170){DestroyWindow(w);return 0;}
            alpha=255-int((elapsed-scene->fade)*255/170);
        }
        SetLayeredWindowAttributes(w,0,BYTE(alpha),LWA_ALPHA);
        InvalidateRect(w,nullptr,FALSE);
        return 0;
    }
    return DefWindowProcW(w,m,a,b);
}
inline DWORD WINAPI run(void*){
    Scene scene;
    if(!scene.start()||requested()==Dismiss){scene.release();return 0;}
    WNDCLASSW wc={};wc.lpfnWndProc=display;wc.hInstance=GetModuleHandleW(nullptr);
    wc.lpszClassName=L"Encore.ConcertSplash.1";
    wc.hCursor=LoadCursorW(nullptr,IDC_ARROW);
    if(!RegisterClassW(&wc) && GetLastError()!=ERROR_CLASS_ALREADY_EXISTS){
        scene.release();return 0;
    }
    POINT cursor={};GetCursorPos(&cursor);
    MONITORINFO monitor={sizeof monitor};
    if(!GetMonitorInfoW(MonitorFromPoint(cursor,MONITOR_DEFAULTTOPRIMARY),&monitor))
        SystemParametersInfoW(SPI_GETWORKAREA,0,&monitor.rcWork,0);
    RECT r=monitor.rcWork;
    int width=W;
    if(width>r.right-r.left-20)width=r.right-r.left-20;
    if(width>(r.bottom-r.top-20)*W/H)width=(r.bottom-r.top-20)*W/H;
    if(width<2)width=W;
    int height=width*H/W;
    HWND w=CreateWindowExW(WS_EX_TOOLWINDOW|WS_EX_NOACTIVATE|WS_EX_LAYERED,
        wc.lpszClassName,L"Encore",WS_POPUP,
        (r.left+r.right-width)/2,(r.top+r.bottom-height)/2,
        width,height,nullptr,nullptr,wc.hInstance,nullptr);
    if(w && SetTimer(w,1,26,nullptr)){
        scene.born=GetTickCount64();
        SetWindowLongPtrW(w,GWLP_USERDATA,reinterpret_cast<LONG_PTR>(&scene));
        SetLayeredWindowAttributes(w,0,0,LWA_ALPHA);
        // Allow the game window or another application to come to the front.
        ShowWindow(w,SW_SHOWNOACTIVATE);
        MSG msg;
        while(GetMessageW(&msg,nullptr,0,0)>0){
            TranslateMessage(&msg);DispatchMessageW(&msg);
        }
    }
    if(w && IsWindow(w))DestroyWindow(w);
    UnregisterClassW(wc.lpszClassName,wc.hInstance);
    scene.release();
    return 0;
}
} // detail

inline void stage(const wchar_t *message){
    AcquireSRWLockExclusive(&detail::statusLock);
    lstrcpynW(detail::status,message?message:L"",140);
    ReleaseSRWLockExclusive(&detail::statusLock);
}
inline void ready(){
    InterlockedCompareExchange(&detail::request,detail::Finish,detail::Active);
}
inline void close(){
    if(!detail::worker)return;
    InterlockedExchange(&detail::request,detail::Dismiss);
    if(WaitForSingleObject(detail::worker,650)==WAIT_OBJECT_0){
        CloseHandle(detail::worker);detail::worker=nullptr;
    }
}
inline void show(){
    close();
    if(detail::worker)return;
    stage(L"Preparing the concert hall");
    InterlockedExchange(&detail::request,detail::Active);
    detail::worker=CreateThread(nullptr,0,detail::run,nullptr,0,nullptr);
}
#endif
} // namespace Splash
