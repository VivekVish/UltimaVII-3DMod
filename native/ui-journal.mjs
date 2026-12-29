// Use the game's actual binding, page decorations, quest records, dialogue
// transcripts and notes. The page coordinates follow journal.css.
import {chrome,read,all,clamp,ivory,gold} from './ui-chrome.mjs';
const ink='#342317',sepia='#724025',accent='#883614',rule='#8e572462',green='#284538';

export function paintTracker(ui){
  const {W,H,g}=ui,cue=document.querySelector('.journal-cue');
  const {label,wrap,caps,rect,gradient}=chrome(ui);
  if(!cue||cue.hidden||!read(cue))return;
  const tracked=cue.matches('.tracked'),compact=W<=900||H<=625;
  const x=.03*W,y=H*(tracked?.19:.11),w=Math.min(W*(compact?.36:.29),340),l=x+14;
  const size=tracked?17:clamp(17,W*.0137,24);
  const title=wrap(read(cue.querySelector('strong')),w-28,size);
  const description=read(cue.querySelector('.journal-objective'));
  const lines=description?wrap(description,w-28,15):[];
  const h=44+title.length*size*1.22+lines.length*21;
  rect(x,y,w,h,gradient(x,y,x+w,y,'#0307099e',[.62,'#03070966'],'#03070900'));
  rect(x,y,1,h,'#dbb26d');
  g.save();g.shadowBlur=4;g.shadowColor='black';
  caps(read(cue.firstElementChild),l,y+18,15,'#f5d291',w-20,'left',.1);
  title.forEach((s,i)=>label(s,l,y+40+i*size*1.22,size,tracked?'#ffdeaa':ivory,w-22));
  lines.forEach((s,i)=>label(s,l,y+43+title.length*size*1.22+i*21,15,ivory,w-22));
  g.restore();
}

export function paintJournal(ui){
  const {g,W,H,dialog:d,hit}=ui;
  const {rect,gradient,caps,key,find,label,wrap,measure,field,hover,focus,backdrop,close,scroll}=chrome(ui);
  const narrow=W<=700,compact=W<=900||H<=625;
  const w=compact?.98*W:Math.min(.99*W,1.46*H,1540),h=Math.min((narrow?.99:.98)*H,1030);
  const x=(W-w)/2,y=(H-h)/2,em=compact?14:clamp(15,Math.min(.015*W,.0213*H),22);
  const gap=em*(compact?.55:.9),size=em*(compact?1.08:1.12);
  const top=y+h*.08,height=.85*h,barY=y+.04*h;
  const ix=x+w*(narrow?.11:.082),iw=w*(narrow?.78:.369),px=x+w*(narrow?.11:.552),pw=w*(narrow?.78:.365);
  const it=top+height*(narrow?.165:.173),ib=top+height*(narrow?.41:.857);
  const pt=top+height*(narrow?.43:.173),pb=top+height*(narrow?.864:.857);
  backdrop('#080c12a8','#05090cf5');hit(d,x,y,w,h);
  const writing=d.matches('.writing');
  const titleWidth=narrow?0:caps(read(find('h2')),x+.04*w,barY,1.75*em,gold,w*.25,'left',.09);
  const tabs=all(d,'nav button'),tabSize=em*(narrow?1.04:1.13),tabGap=em*(narrow?.83:1.68);
  const lengths=tabs.map(b=>measure(read(b),tabSize)+em*.12);
  const room=w*.92-titleWidth-em*1.75,need=lengths.reduce((a,b)=>a+b,0)+tabGap*(tabs.length-1);
  let tx=x+.04*w+titleWidth+(room-Math.min(room,need))/2;
  const fit=Math.min(1,room/need);
  g.save();if(writing)g.globalAlpha=.55;
  tabs.forEach((b,i)=>{
    const selected=b.getAttribute('aria-pressed')==='true',width=lengths[i]*fit;
    label(read(b),tx+width/2,barY,tabSize,hover(b)?'white':selected?'#ffe5a7':'#ded6c3',width,'center');
    if(selected){
      rect(tx,barY+em,width,1,gold);
      ui.diamond(tx+width/2,barY+em+1,3,gold);
    }
    hit(b,tx,barY-em,width,em*2);
    tx+=width+fit*tabGap;
  });
  g.restore();
  close(find('[data-cmd=back]'),x+w*.96-em,barY,em*1.75);
  g.save();g.shadowColor='#0009';g.shadowOffsetY=12;g.shadowBlur=16;
  g.drawImage(find('.journal-book > canvas').nativeImage,x,top,w,height);
  g.restore();

  function action(el,l,t,width){
    const primary=el.matches('.primary'),hot=hover(el),h=em*2.25;
    if(primary){
      rect(l,t,width,h,hot?'#395744':green,'#1b3928');
      rect(l+3,t+3,width-6,h-6,null,'#cea77090');
    }else{
      if(hot)rect(l,t,width,h,'#85411a24');
      rect(l,t+h-1,width,1,rule);
    }
    label(read(el),l+width/2,t+h/2,em,primary?'#fff1c8':hot?ink:accent,width-10,'center');
    hit(el,l,t,width,h);
  }
  g.save();if(writing)g.globalAlpha=.55;
  const add=find('[data-cmd=add]'),extra=add.hidden?0:Math.min(iw*.47,measure(read(add),em)+1.9*em);
  field(find('input'),ix,it,iw-extra,2.1*em,em,true);
  if(extra)action(add,ix+iw-extra+em*.65,it,extra-em*.65);
  const list=find('.journal-list'),rows=all(list,'button'),rowH=em*4.54;
  const start=it+2.1*em+gap,listH=ib-start;
  const pick=rows.findIndex(b=>b.getAttribute('aria-pressed')==='true');
  if(pick>=0&&list.lastPick!==rows[pick]){
    list.scrollTop=clamp((pick+1)*rowH-listH,list.scrollTop,pick*rowH);list.lastPick=rows[pick];
  }
  scroll(list,ix,start,iw,listH,rows.length*rowH,(t,limits)=>{
    if(!rows.length)wrap(read(list),iw-em*1.4,em,'italic').forEach((s,i)=>label(s,ix+.7*em,t+em*(1.6+i*1.43),em,sepia,iw-em,'left','italic'));
    rows.forEach((el,i)=>{
      const y=t+i*rowH;
      if(y+rowH<start||y>ib)return;
      const selected=i===pick,done=el.matches('.complete'),l=ix+1.07*em;
      if(selected){
        rect(ix,y,iw,rowH,gradient(ix,y,ix+iw,y,'#90492226','#90492200'));
        rect(ix,y,2,rowH,accent);
        label('◆',ix+em*.55,y+em*1.27,em*.6,accent);
      }
      if(hover(el))rect(ix,y,iw,rowH,'#85411a24');
      rect(ix,y+rowH-1,iw,1,rule);
      if(focus(el))rect(ix+1,y+1,iw-2,rowH-2,null,sepia);
      label(read(el.querySelector('strong')),l,y+1.55*em,em*1.21,done?green:selected?'#672710':ink,iw-2*em);
      const state=read(el.querySelector('em'));
      caps(read(el.querySelector('small')),l,y+3.12*em,em*.91,sepia,iw-2*em-measure(state,em*.91,'italic'));
      label(state,ix+iw-.7*em,y+3.12*em,em*.91,done?green:sepia,iw*.48,'right','italic');
      limits(el,ix,y,iw,rowH);
    });
  },'#915c2a80');
  g.restore();
  if(narrow)rect(px,pt-5,pw,1,rule);
  const fs=em*(narrow?1.32:compact?1.37:1.64),head=wrap(read(find('h3')),pw,fs);
  caps(read(find('.journal-head small')),px,pt+em*.55,em*.91,sepia,pw,'left',.045);
  head.forEach((s,i)=>label(s,px,pt+em*1.44+(i+.5)*fs*1.12,fs,accent,pw));
  const lineY=pt+2.04*em+fs*1.12*head.length;
  rect(px,lineY,pw,1,rule);
  const actions=find('.journal-actions'),buttons=all(actions,'button');
  const actionTop=actions.childElementCount?pb-em*(compact?2.61:2.92):pb;
  if(actions.childElementCount){
    rect(px,actionTop,pw,1,rule);
    let end=px+pw;
    const margin=em*(compact?.36:.67);
    const widths=buttons.map(b=>measure(read(b),em)+em*(b.matches('.primary')?2.1:1.2));
    const factor=Math.min(1,(pw-Math.max(0,buttons.length-1)*margin)/Math.max(1,widths.reduce((a,b)=>a+b,0)));
    for(let i=buttons.length-1;i>=0;i--){
      const width=widths[i]*factor;
      action(buttons[i],end-width,pb-2.25*em,width);end-=width+margin;
    }
    const hint=actions.querySelector('small,em,strong');
    if(hint&&end>px){
      if(hint.matches('small')){if(!narrow)caps(read(hint),px,pb-em,.91*em,sepia,end-px);}
      else label(read(hint),px,pb-em,em,hint.matches('em')?green:ink,end-px);
    }
  }
  const body=find('.journal-text'),ty=lineY+gap,th=Math.max(1,actionTop-ty-gap);
  const editor=body.querySelector('textarea');
  if(editor)field(editor,px,ty,pw,th,size,true);
  else {
    const parts=[];
    let depth=0;
    function block(el,h,draw){
      parts.push({el,y:depth,h,draw});depth+=h;
    }
    const lineHeight=size*1.43;
    function prose(el,offset=0,color=ink,font=size){
      const text=el.matches('.journal-prose')?el.textContent:read(el);
      const line=font*1.43,width=pw-offset-8;
      const words=wrap(text,width,font);
      const marks=all(el,'mark').map(read).filter(Boolean);
      block(el,line*words.length+font*.75,y=>words.forEach((s,i)=>{
        const cy=y+(i+.5)*line;
        for(const word of marks){
          const j=s.indexOf(word);
          if(j>=0)rect(px+offset+measure(s.slice(0,j),font),cy-line/2,measure(word,font),line,'#ffbb3777');
        }
        label(s,px+offset,cy,font,color,width);
      }));
    }
    for(const el of body.children){
      if(el.hidden)continue;
      if(el.matches('canvas')){
        const image=el.nativeImage,width=pw*(narrow?.48:.75),height=width*image.height/image.width;
        block(el,height+pw*.08,t=>{
          g.save();g.globalCompositeOperation='multiply';g.globalAlpha=.8;
          g.drawImage(image,px+(pw-width)/2,t+pw*.04,width,height);g.restore();
        });
      }else if(el.matches('.journal-step')){
        block(el,0,t=>label(read(el.querySelector('i')),px,t+lineHeight/2,size*.92,el.matches('.done')?green:accent));
        prose(el.querySelector('span'),size*1.57,el.matches('.done')?green:el.matches('.current')?'#732a0d':ink);
      }else if(el.matches('.journal-voice,.journal-reply')){
        const name=read(el.querySelector('strong'));
        if(name)block(el,1.32*size,t=>caps(name,px,t+size*.64,size*.91,sepia,pw));
        prose(el.querySelector('p'),0,el.matches('.journal-reply')?green:ink);
      }else if(el.matches('button')){
        block(el,size*3.65,(t,limits)=>{
          const pic=el.querySelector('canvas'),side=size*2.7;
          rect(px,t,pw-7,size*3.5,hover(el)?'#784c1724':'#784c1712',rule);
          if(pic)g.drawImage(pic.nativeImage,px+4,t+size*.4,side,side);
          label(read(el.querySelector('strong'))||read(el),px+side+12,t+size*1.22,size*.92,ink,pw-side-30);
          label(read(el.querySelector('small')),px+side+12,t+size*2.42,size*.8,sepia,pw-side-30);
          limits(el,px,t,pw-7,size*3.5);
        });
      }else if(el.matches('.journal-magic,.journal-formula')){
        for(const row of el.children)prose(row,2,row.matches('.missing')?accent:row.matches('.met')?green:ink,size*.87);
      }else prose(el);
    }
    const reveal=parts.find(p=>p.el.matches('.current,.journal-item')||p.el.querySelector('mark'));
    if(body.firstElementChild!==body.lastPage){
      body.lastPage=body.firstElementChild;
      body.scrollTop=reveal?Math.max(0,reveal.y+2*lineHeight-th):0;
    }
    scroll(body,px,ty,pw,th,depth,(t,limits)=>{
      for(const part of parts)if(t+part.y<=ty+th&&t+part.y+part.h>=ty)part.draw(t+part.y,limits);
    },'#915c2a80');
  }
  const back=find('[data-cmd=return]'),fy=y+.965*h,bx=x+.96*w-6.5*em;
  label(read(find('footer span')),x+.04*w,fy,em*.96,'#f3d59f',w*.92-7*em);
  const keyWidth=key('Esc',bx,fy);
  label('Return',bx+keyWidth+6,fy,em*.96,hover(back)?'white':ivory,4.3*em);
  hit(back,bx,fy-18,em*6.5,36);
  return 0;
}
