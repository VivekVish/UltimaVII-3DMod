// controls.css — keep the guide and settings independently scrollable.
// All text, values and callbacks live in the game's #help dialog.
import {chrome,gold,ivory,system,clamp,read,all} from './ui-chrome.mjs';

export function paintControls(ui){
  const {g,W,H,dialog,hit}=ui;
  const {find,hover,focus,rect,gradient,radial,frame,caps,wrap,measure,label,close,scroll}=chrome(ui);
  const narrow=W<=760,short=H<=660,compact=W<=420;
  const width=Math.min(W*(narrow?.96:.94),1100),height=Math.min(H*(short?.95:.92),730);
  const x=(W-width)/2+9,y=(H-height)/2+9,w=width-18,h=height-18;
  const pad=narrow?12:clamp(15,W*.024,34),py=short?6:clamp(9,H*.0165,16);
  const title=clamp(22,H*.037,31),head=py*2+title*1.15+1;
  const cta=compact?12:clamp(13,W*.0106,22),bh=cta*1.15+(short?16:cta*2.2)+2,foot=bh+py*2+1;
  const top=y+head,bottom=y+h-foot,view=bottom-top;
  const right=narrow?w:clamp(287,w*.31,346),left=narrow?w:w-right;
  const dx=x+pad,dw=left-pad*2,split=x+w-right;
  rect(0,0,W,H,'#030c12af');
  frame(x-9,y-9,width,height);
  rect(x,y,w,head,gradient(x,y,x+w,y+head,'#0b1418','#193032'));
  const mid=y+head*.5;
  g.save();g.translate(dx+10,mid);g.rotate(Math.PI/4);
  rect(-10,-10,20,20,'#0d171a',gold);
  rect(-4,-4,8,8,gradient(-4,-4,4,4,'#ffde95','#886933'));g.restore();
  const to=dx+40+caps(read(find('h2')),dx+40,mid,title,'#f8ebd2',w-pad*2-114)+18;
  rect(to,mid,x+w-pad-50-to,1,gradient(to,mid,x+w-pad-50,mid,'#ceb37573','#ceb37500'));
  close(find('header button'),x+w-pad-12,mid);
  radial(x,top,w,view,x+.2*w,top,w*.85,view*1.06,'#192e31','#0a1418');
  rect(x,top-1,w,1,'#b297604f');

  const guide=find('.guide dl:not([hidden])'),options=find('.options');
  const size=narrow?14:clamp(15,H*.0197,18),lh=size*1.35;
  const keyWidth=narrow?dw*.32:Math.max(dw*.27,136);
  const inset=narrow?8:guide.matches('#packGuide,#travelGuide')?clamp(6,H*.01,11):clamp(8,H*.0145,14);
  const tabSize=narrow?clamp(13,W*.036,16):clamp(15,W*.0157,20);
  const tabsH=tabSize*1.24+clamp(13,H*.023,20)*2+1;
  const rows=all(guide,'dt').map(dt=>{
    const a=wrap(read(dt),keyWidth-13,size,'bold');
    const b=wrap(read(dt.nextElementSibling),dw-keyWidth-18,size);
    return {a,b,h:Math.max(a.length,b.length)*lh+2*inset+1};
  });
  const tableH=rows.reduce((n,r)=>n+r.h,0),guideH=narrow?tabsH+tableH+10:view;
  const settingsY=narrow?top+guideH:top;
  const extra=!!find('#openMultiplayer:not([hidden])');
  const step=short?7:clamp(7,H*.016-(extra?4.5:0),15),sPad=narrow?20:Math.min(W*.02,25);
  const sTop=narrow?14:clamp(12,H*.02,23),sx=split+sPad,sw=right-2*sPad,fs=short?13:14;
  const items=all(options,'h3,button,label,p').map(el=>{
    const control=el.querySelector('select,input');
    const lines=el.tagName==='P'?wrap(read(el),sw,14):null;
    const height=lines?lines.length*20+13:el.tagName==='BUTTON'?(short?30:36):
      !control?25:control.type==='range'?(short?33:40):
      control.type==='checkbox'?18:31;
    return {el,control,lines,height};
  });
  const optH=items.reduce((n,r)=>n+r.height+step,2*sTop-step);
  function paintGuide(gy,limits){
    const tabs=all(dialog,'.guide-tabs button'),tracking=narrow?0:.02;
    const widths=tabs.map(el=>caps(read(el),0,0,tabSize,gold,0,'left',tracking)+(narrow?0:10));
    const TW=widths.reduce((a,b)=>a+b,0);
    const factor=Math.min(1,(dw-12)/TW),gap=(dw-TW*factor)/(tabs.length-1);
    let tx=dx;
    rect(dx,gy+tabsH-1,dw,1,'#bfa56b46');
    tabs.forEach((el,i)=>{
      const active=el.getAttribute('aria-pressed')==='true',tw=widths[i]*factor;
      if(active){
        rect(tx,gy,tw,tabsH,gradient(0,gy,0,gy+tabsH,'#b6934e00','#b6934e18'));
        rect(tx,gy+tabsH-1,tw,2,gold);
      }
      caps(read(el),tx+tw/2,gy+tabsH/2,tabSize,hover(el)?'white':active?gold:'#c6d2ca',tw,'center',tracking);
      if(focus(el))rect(tx,gy+3,tw,tabsH-6,null,gold);
      limits(el,tx,gy,tw,tabsH);
      tx+=tw+gap;
    });
    const table=t=>{
      for(const {a,b,h} of rows){
        const ty=t+inset+lh*.5;
        a.forEach((s,i)=>label(s,dx+5,ty+i*lh,size,gold,keyWidth-13,'left','bold'));
        b.forEach((s,i)=>label(s,dx+keyWidth+8,ty+i*lh,size,'#f8ebd2',dw-keyWidth-16));
        t+=h;rect(dx,t-1,dw,1,'#a1bca619');
      }
    };
    if(narrow)table(gy+tabsH);
    else {
      scroll(guide,dx,gy+tabsH,dw,guideH-tabsH,tableH,table);
      if(focus(guide))rect(dx,gy+tabsH,dw,guideH-tabsH,null,'#ebc78380');
    }
  }
  function paintOptions(oy,limits){
    let t=oy+sTop;
    for(const {el,control,lines,height} of items){
      const cy=t+height/2;
      if(lines){
        rect(sx,t,sw,1,'#bfa56b44');
        lines.forEach((line,i)=>label(line,sx,t+23+i*20,14,'#b7c8c7',sw));
      }else if(el.tagName==='BUTTON'){
        const active=hover(el)||focus(el);
        rect(sx,t,sw,height,active?'#594828':gradient(sx,t,sx,t+height,'#24322e','#0c171b'),active?gold:'#a68d5e');
        caps(read(el),sx+12,cy,short?16:18,active?'white':gold,sw-42);
        label('›',sx+sw-15,cy-1,22,gold,16,'center','',system);
        limits(el,sx,t,sw,height);
      }else if(!control)caps(read(el),sx,cy,21,'#efcf93',sw);
      else {
        const name=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
        if(focus(control)&&control.tagName==='INPUT')rect(sx-4,t-2,sw+8,height+4,null,gold);
        if(control.type==='range'){
          label(name,sx,t+9,fs,ivory,sw-42,'left','',system);
          label(read(el.querySelector('output')),sx+sw,t+9,fs,gold,42,'right','',system);
          const f=(+control.value-control.min)/(control.max-control.min),bar=t+height-8;
          rect(sx+1,bar-3,sw-2,6,'#303031','#91908b');
          rect(sx+1,bar-3,(sw-2)*f,6,gold);
          g.fillStyle=hover(control)?'#ffe4ad':gold;
          g.beginPath();g.arc(sx+8+(sw-16)*f,bar,7.5,0,Math.PI*2);g.fill();
          limits(control,sx,bar-9,sw,18);
        }else if(control.type==='checkbox'){
          const bw=13;
          rect(sx,cy-6,bw,bw,control.checked?gold:'#3b3b3b',control.checked?gold:'#858585');
          if(control.checked)label('✓',sx+bw/2,cy,12,'#241c0e',bw,'center','bold',system);
          label(name,sx+19,cy,fs,ivory,sw-19,'left','',system);
          limits(control,sx,t,sw,height);
        }else{
          const width=Math.max(108,sw*.47),left=sx+sw-width;
          label(name,sx,cy,fs,ivory,sw-width-8,'left','',system);
          rect(left,t,width,height,'#142225',focus(control)||hover(control)?gold:'#b398596b');
          const selected=[...control.options].find(option=>option.value===control.value);
          label(read(selected),left+7,cy,fs,ivory,width-24,'left','',system);
          label('⌄',left+width-11,cy-2,16,ivory,14,'center','',system);
          limits(control,left,t,width,height);
        }
      }
      t+=height+step;
    }
  }
  if(narrow){
    scroll(find('.control-page'),x,top,w,view,guideH+optH,(sy,limits)=>{
      paintGuide(sy,limits);
      rect(split,sy+guideH,right,optH,'#060d118c');
      paintOptions(sy+guideH,limits);
    });
  }else{
    paintGuide(top,hit);
    rect(split,settingsY,right,view,'#060d118c');rect(split,settingsY,1,view,'#bda47940');
    scroll(options,split,settingsY,right,view,optH,paintOptions);
  }
  rect(x,bottom,w,foot,'#0b1215');rect(x,bottom,w,1,'#b297604f');
  // Mirror the fixed footer in controls.css. Exit stays available even
  // when the game cannot open the saved-game gallery (e.g. dialogue).
  const back=find('form button'),saves=find('#manageSaves'),exit=find('#exitGame');
  const by=bottom+py+1,gap=narrow?6:19,spacing=(compact?.06:.18)*cta;
  const insetX=compact?7:narrow?14:cta*2.2;
  const buttonWidth=el=>measure(read(el).toUpperCase(),cta)+read(el).length*spacing+2*insetX+2;
  const saveSize=compact?13:narrow?14:16,saveW=saves.hidden?0:measure(read(saves),saveSize)+(compact?4:12);
  const exitW=exit.hidden?0:buttonWidth(exit),backW=buttonWidth(back);
  const available=w-2*pad-gap*(Number(!exit.hidden)+Number(!saves.hidden));
  const fit=Math.min(1,available/(exitW+saveW+backW));
  function action(el,bx,bw){
    const active=hover(el)||focus(el);
    const fill=el===exit?(active?'#694135':gradient(0,by,0,by+bh,'#412b22','#261a18')):
      active?'#594828':gradient(0,by,0,by+bh,'#1e2826ab','#0c171bf2');
    rect(bx,by,bw,bh,fill,active?gold:'#bb9455');
    rect(bx+4,by+4,bw-8,bh-8,null,'#cfa66859');
    label(read(el).toUpperCase(),bx+bw/2,by+bh/2,cta,active?'white':'#ffecc2',bw-12,'center','',undefined,spacing);
    hit(el,bx,by,bw,bh);
  }
  action(back,x+w-pad-backW*fit,backW*fit);
  if(!exit.hidden)action(exit,dx,exitW*fit);
  if(!saves.hidden){
    const bx=dx+(exit.hidden?0:exitW*fit+gap),bw=saveW*fit;
    label(read(saves),bx+bw/2,by+bh/2,saveSize,hover(saves)||focus(saves)?'white':gold,bw,'center');
    rect(bx,by+bh/2+saveSize,bw,1,'#c2a16d88');
    hit(saves,bx,by,bw,bh);
  }
  return 0;
}
