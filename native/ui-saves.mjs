// saves.css. The gallery owns the live selection, confirmation, file I/O,
// keyboard navigation and access rules. Never substitute a slot by index.
import {chrome,gold,ivory,system,clamp,read,all} from './ui-chrome.mjs';

export function paintSaves(ui){
  const {g,W,H,dialog:d,hit,art}=ui;
  const {find,rect,gradient,frame,backdrop,radial,hover,focus,cover,measure,label,caps,wrap,close,key,field,scroll}=chrome(ui);
  const action=name=>find('[data-action="'+name+'"]');
  const narrow=W<=640,compact=W<=830||H<=560;
  const edge=compact?7:9,em=clamp(14,H*.021,19),pad=narrow?10:compact?12:clamp(14,H*.024,29);
  const w=(compact?W*.96:Math.min(W*.95,H*1.42,1190))-edge*2;
  const h=Math.min(H*(compact?.96:.92),805)-edge*2;
  const quit=action('quit'),both=quit&&!quit.hidden;
  const x=(W-w)/2,y=(H-h)/2,head=clamp(50,H*.091,86),foot=clamp(38,H*.068,64)+(both&&narrow?20:0);
  const top=y+head,bottom=y+h-foot,bodyH=bottom-top,rim='#b89b6659';
  const left=narrow?w:w*.36,indexH=narrow?Math.max(105,bodyH*.32):bodyH;
  const muted='#bfc9c7',dateSize=em*.77,fy=bottom+foot/2+(both&&narrow?10:0);
  backdrop();frame(x-edge,y-edge,w+edge*2,h+edge*2,edge-1);
  cover(art?.wood,x,y,w,h);
  rect(x,y,w,h,gradient(x,y,x+w,y+h,'#122326f5','#030b0ff7'));
  radial(x,y,w,h,x+w*.8,y+h*.22,w*.8,h*.8,'#2d494ddd','#2d494d00');
  rect(x,y,w,head,gradient(x,y,x+w,y,'#081216','#0e1c207d'));
  rect(x,top-1,w,1,rim);
  const cy=y+head/2,r=head*.325;
  g.save();g.translate(x+pad+r,cy);g.scale(r/32,r/32);
  g.strokeStyle=gold;
  for(const size of [24,20]){
    g.beginPath();g.arc(0,0,size,0,Math.PI*2);g.stroke();g.setLineDash([1,3]);
  }
  g.setLineDash([]);
  for(const path of all(d,'header svg path')){
    const p=new Path2D(path.getAttribute('d'));
    g.fillStyle=path.getAttribute('fill')==='currentColor'?gold:'#132227';
    g.fill(p);g.stroke(p);
  }
  g.restore();
  const tx=x+pad+2*r+em;
  const end=tx+caps(read(find('h2')),tx,cy,(narrow?1.44:1.72)*em,'#ffe7b8',w-2*pad-2*r-5*em,'left',.065)+em;
  rect(end,cy,x+w-pad-end-3*em,1,gradient(end,cy,x+w-pad,cy,rim,'#b89b6600'));
  close(action('close'),x+w-pad-em,cy,em*1.8);
  const create=action('new'),rows=find('.save-rows'),entries=all(rows,'button');
  rect(x,top,left,indexH,'#07111587');
  if(narrow)rect(x,top+indexH-1,left,1,rim);
  else rect(x+left-1,top,1,indexH,rim);
  function row(el,l,t,width,height){
    const selected=el.getAttribute('aria-pressed')==='true';
    if(selected||hover(el))rect(l,t,width,height,selected?gradient(l,t,l+width,t,'#39717a91','#2e505948'):'#ad915b17');
    if(selected)rect(l,t,3,height,'#d7af65');
    if(hover(el)||focus(el))return '#fff4db';
    return selected?'#ffe2a4':'#f7ebd2';
  }
  let listTop=top+(narrow?6:pad);
  if(!create.hidden){
    const height=(narrow?2:2.78)*em;
    const ink=row(create,x+pad,listTop,left-2*pad,height);
    rect(x+pad,listTop,left-2*pad,height,null,rim);
    label('＋   New save',x+left/2,listTop+height/2,1.07*em,focus(create)?ink:gold,left-2*pad-12,'center');
    hit(create,x+pad,listTop,left-2*pad,height);
    listTop+=height+em*(narrow?.25:.7);
  }
  const thumb=narrow?Math.min(72,(left-2*pad)*.17):.3*(left-2*pad);
  const rowH=Math.max(thumb/1.55,(narrow?1.55:2.84)*em)+em*(narrow?.64:1.56)+1;
  const listHeight=top+indexH-listTop-(narrow?6:pad);
  const active=entries.findIndex(focus);
  if(active>=0&&rows.lastActive!==entries[active]){
    rows.lastActive=entries[active];
    rows.scrollTop=clamp((active+1)*rowH-listHeight,rows.scrollTop,active*rowH);
  }
  scroll(rows,x,listTop,left,listHeight,entries.length*rowH,(t,limits)=>{
    if(!entries.length){
      const prompt='Press F5 during play to keep a quicksave alongside your named saves.';
      wrap(prompt,left-2*pad,em).forEach((s,i)=>label(s,x+pad,t+em*(1+i*1.45),em,muted,left-2*pad));
    }
    entries.forEach((el,i)=>{
      const yy=t+i*rowH,mid=yy+rowH/2;
      if(yy>listTop+listHeight||yy+rowH<listTop)return;
      const ink=row(el,x,yy,left-1,rowH);
      const image=el.querySelector('img')?.nativeImage;
      rect(x+pad,mid-thumb/3.1,thumb,thumb/1.55,'#131e21','#bc9459aa');
      if(image)cover(image,x+pad+1,mid-thumb/3.1+1,thumb-2,thumb/1.55-2);
      else label('✧',x+pad+thumb/2,mid,em,gold,thumb,'center');
      const px=x+pad+thumb+(compact?9:.85*em),space=x+left-pad-px;
      label(read(el.querySelector('b')),px,narrow?mid:mid-em*.65,em*1.06,ink,narrow?space*.55:space);
      label(read(el.querySelector('small')),narrow?px+space:px,narrow?mid:mid+em*.75,compact?11:dateSize,muted,
        narrow?space*.42:space,narrow?'right':'left','',system);
      rect(x,yy+rowH-1,left-1,1,'#c8a36826');
      limits(el,x,yy,left-1,rowH);
    });
  });
  function button(el,l,t,width,height,primary){
    const plain=el===action('remove');
    if(!plain)rect(l,t,width,height,primary?gradient(0,t,0,t+height,hover(el)?'#ffeecc':'#f7dca0','#bc8c4c'):'#051015ad',
      primary?'#ffdc9fa8':hover(el)?gold:'#a68d61a1');
    if(primary)rect(l+3,t+3,width-6,height-6,null,'#5f461e95');
    if(focus(el))rect(l-2,t-2,width+4,height+4,null,gold);
    const caption=!quit&&read(el)==='Save and return'?'Save and exit':read(el);
    label(caption,plain?l:l+width/2,t+height/2,em,primary?'#281b08':plain?'#dfaa98':hover(el)?'white':ivory,width-6,plain?'left':'center');
  }
  const dx=narrow?x:x+left,dy=narrow?top+indexH:top,dw=narrow?w:w-left,dh=bottom-dy;
  const side=compact?pad:pad*1.28,l=dx+side,width=dw-2*side;
  const editable=!find('.save-detail label').hidden;
  const factsH=dateSize*(compact?2.5:3.4),nameH=editable?em*3.94:em*1.89,buttonH=em*2.58;
  // Reduce the picture before letting actions fall below the footer in
  // the stacked layout. Keep enough room for the location and clock.
  const sceneH=Math.max(narrow?5*em:110,dh-pad*3-factsH-nameH-buttonH);
  const detail=find('.save-detail');
  scroll(detail,dx,dy,dw,dh,sceneH+factsH+nameH+3*pad+buttonH,(sy,limits)=>{
    const scene=sy+pad,photo=find('.save-scene img'),pic=!photo.hidden&&photo.nativeImage;
    rect(l,scene,width,sceneH,'#0f1d25','#b99255');
    cover(pic||art?.title,l+1,scene+1,width-2,sceneH-2);
    if(!pic)rect(l,scene,width,sceneH,gradient(0,scene,0,scene+sceneH,'#001b3388','#031418aa'));
    const edge=scene+sceneH;
    rect(l+1,edge-5*em,width-2,5*em-1,gradient(0,edge-5*em,0,edge,'#01090c00','#01090cce'));
    rect(l+4,scene+4,width-8,sceneH-8,null,'#f6d79e63');
    const clock=read(find('.save-scene span')),fs=narrow?em*.92:em*1.05,ext=measure(clock,fs);
    label(read(find('.save-scene b')),l+1.25*em,edge-2*em,em*(compact?1.5:1.84),ivory,width-3*em-ext);
    label(clock,l+width-1.25*em,edge-1.72*em,fs,'#ffe0a5',ext+1,'right');
    const factY=edge+factsH/2;
    const date=read(find('.save-date')),dateW=measure(date,dateSize,'',system);
    label(date,l+width,factY,dateSize,muted,dateW+2,'right','',system);
    let fx=l;
    for(const fact of all(d,'.save-facts > *:not(.save-date)')){
      if(narrow&&fact.matches('.save-party'))continue;
      const s=read(fact),max=l+width-dateW-em-fx;
      label(s,fx,factY,dateSize,fact.tagName==='B'?'#e7cf9a':muted,max,'left','',system);
      fx+=measure(s,dateSize,'',system)+1.1*dateSize;
    }
    const ny=edge+factsH;
    if(editable){
      label('Save name',l,ny+.62*em,em*.82,'#ddd1b7',width,'left','',system,.04*em);
      const fieldEl=find('input');
      field(fieldEl,l,ny+1.62*em,width,2.32*em,1.04*em);
    }else label(read(find('.save-detail h3')),l,ny+.95*em,em*1.4,'#f9deb2',width);
    let right=l+width;
    const ay=ny+nameH+pad;
    for(const el of all(d,'.save-actions button').reverse()){
      const remove=el===action('remove');
      const bw=Math.min(width*(narrow?.3:.37),remove?em*4:Math.max(em*6.5,measure(read(el),em)+2.66*em));
      const px=remove?l:right-bw;
      button(el,px,ay,bw,buttonH,el===action('load')||el===action('save')&&action('load').hidden);
      limits(el,px,ay,bw,buttonH);
      right=px-em*(narrow?.52:.85);
    }
  });
  rect(x,bottom,w,foot,'#03090e8a');rect(x,bottom,w,1,rim);
  const back=action('back'),exit=action('exit'),bx=x+w-pad-5.6*em;
  const keyWidth=key('Esc',bx,fy);
  label('Back',bx+keyWidth+7,fy,.92*em,hover(back)||focus(back)?'white':ivory,3*em);
  if(focus(back))rect(bx-3,bottom+3,5.6*em+6,foot-6,null,gold);
  hit(back,bx,bottom,5.6*em,foot);
  let right=bx-em;
  if(!exit.hidden){
    const actions=both?[quit,exit]:[exit];
    const size=.94*em,slot=(right-x-pad)/actions.length;
    for(const el of actions){
      const caption=!both?'Save and exit game':w<490?(el===exit?'Save to title':'Save and quit'):read(el);
      const bw=Math.min(slot-em*.5,measure(caption,size)+10);
      if(focus(el))rect(right-bw,fy-14,bw,28,null,gold);
      label(caption,right-5,fy,size,hover(el)||focus(el)?'white':gold,bw-10,'right');
      hit(el,right-bw,fy-15,bw,30);
      right-=bw+em*.5;
    }
  }
  const stacked=both&&narrow;
  label(read(find('[role=status]')),x+pad,stacked?bottom+12:fy,em*.9,'#f6d59c',stacked?w-2*pad:right-x-pad,'left','',system);
  const check=find('.save-check');
  if(!check.hidden){
    const width=Math.min(w*.92,26*em),pw=width-3.6*em;
    const title=read(find('#save-question')),text=!quit&&title==='Return to the title screen?'?'Save and exit the game?':title;
    const heading=wrap(text,pw,1.4*em),warning=wrap(read(find('#save-warning')),pw,em);
    const height=7.8*em+heading.length*em*1.9+warning.length*em*1.45;
    const cx=(W-width)/2,t=(H-height)/2;
    rect(x,y,w,h,'#020609ab');hit(check,x,y,w,h);
    rect(cx,t,width,height,gradient(cx,t,cx+width,t+height,'#1d3034','#071117'),'#d7b976');
    rect(cx+4,t+4,width-8,height-8,null,'#cba5724d');
    const tx=cx+1.8*em,ty=t+2.7*em;
    heading.forEach((s,i)=>label(s,tx,ty+i*1.9*em,1.4*em,'#f9deb2',pw));
    warning.forEach((s,i)=>label(s,tx,ty+(heading.length*1.9+i*1.45)*em,em,'#cdcccc',pw));
    const bw=Math.min(9.2*em,(pw-.85*em)/2);
    for(const [i,name] of ['confirm','cancel'].entries()){
      const el=action(name),sx=tx+pw-bw-i*(bw+em*.85),sy=t+height-1.8*em-buttonH;
      button(el,sx,sy,bw,buttonH,!i);
      hit(el,sx,sy,bw,buttonH);
    }
  }
  return 0;
}
