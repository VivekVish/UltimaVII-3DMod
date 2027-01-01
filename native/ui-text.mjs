// Reproduce the original game.css overlay in viewport pixels. Modal menus
// use separate logical coordinates. The original game still owns all input.
import {createCanvas} from '@napi-rs/canvas';
import {drawSpellGlyph} from './ui-books.mjs';
import {paintReadingSign} from './ui-panels.mjs';
import {reticlePosition} from './ui-navigation.mjs';
const $=id=>document.getElementById(id);
const visible=el=>el&&!el.hidden;
const read=el=>visible(el)?el.textContent.trim():'';
const value=id=>read($(id));
const gold='#ebc783',ivory='#fff2d4',system='"Segoe UI", sans-serif';
const clamp=(min,x,max)=>Math.max(min,Math.min(max,x));

export function createTextOverlay(g,hit,input,redraw){
  const font=(size,style='',family='Georgia, serif')=>style+' '+size+'px '+family;
  const width=(text,size,style='',family)=>{
    g.font=font(size,style,family);
    return g.measureText(text).width;
  };
  function label(text,x,y,size,color=ivory,{max=innerWidth,style='',family,space=0,align='center',blur=4,glow='black'}={}){
    if(!text)return;
    g.save();
    g.font=font(size,style,family);
    g.textAlign=align;
    g.fillStyle=color;
    if(space)g.letterSpacing=space+'px';
    g.shadowColor=glow;
    g.shadowOffsetY=1.5;
    g.shadowBlur=blur;
    g.fillText(text,x,y,max);
    g.restore();
  }
  function rect(x,y,w,h,fill){
    g.fillStyle=fill;g.fillRect(x,y,w,h);
  }
  function outline(x,y,w,h,color){
    g.strokeStyle=color;g.strokeRect(x+.5,y+.5,w-1,h-1);
  }
  function gradient(x,y,w,h,stops,vertical=false){
    const fill=g.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);
    for(const [at,color] of stops)fill.addColorStop(at,color);
    rect(x,y,w,h,fill);
  }
  function fade(x,y,w,h,color,edge=.17){
    gradient(x,y,w,h,[[0,'transparent'],[edge,color],[1-edge,color],[1,'transparent']]);
  }
  function diamond(x,y,size,color,stroke){
    g.save();g.translate(x,y);g.rotate(Math.PI/4);
    g.shadowColor='#171610';g.shadowBlur=4;
    rect(-size/2,-size/2,size,size,color);
    if(stroke)outline(-size/2,-size/2,size,size,stroke);
    g.restore();
  }
  function wrap(text,limit,size,style='',family){
    const rows=[];
    g.font=font(size,style,family);
    for(const paragraph of text.split('\n')){
      let line='';
      for(const word of paragraph.trim().split(/\s+/)){
        if(line&&g.measureText(line+' '+word).width>limit){rows.push(line);line='';}
        line+=(line?' ':'')+word;
      }
      rows.push(line);
    }
    return rows;
  }
  function pieces(el,size,keysOnly=false){
    const parts=[];
    if(el.classList.contains('directions'))parts.push({marker:true,w:22});
    for(const child of el.childNodes){
      const key=child.nodeName==='KBD';
      if(keysOnly&&!key)continue;
      const text=child.textContent.replace(/\s+/g,' ');
      if(!text)continue;
      const w=key?width(text,13,'',system)+14:width(text,size);
      parts.push({key,text,w});
    }
    return {el,size,parts,w:parts.reduce((sum,part)=>sum+part.w,0)};
  }
  function inline(run,cx,cy,color,max=innerWidth){
    const scale=Math.min(1,max/(run.w||1));
    let x=cx-run.w*scale/2;
    for(const p of run.parts){
      const w=p.w*scale;
      if(p.marker)diamond(x+7,cy,8,'#ffcd70');
      else if(p.key){
        rect(x,cy-13,w,23,'#081112ab');
        outline(x,cy-13,w,23,'#ffffff77');
        label(p.text,x+w/2,cy-2,13,'#fffdf0',{family:system,max:w-5,blur:1});
      }else label(p.text,x+w/2,cy,run.size,p.color||color,{max:w+1});
      x+=w;
    }
  }
  function answerRows(answers,size,available,gap=24){
    const rows=[];
    let row;
    for(const el of answers.children){
      if(!visible(el))continue;
      const run=pieces(el,size),w=Math.min(available,run.w+size*1.1);
      if(!row||row.w+gap+w>available){
        rows.push(row={w:0,items:[]});
      }
      row.w+=(row.items.length?gap:0)+w;
      row.items.push({run,w});
    }
    return rows;
  }
  function viewport(el,x,y,w,h,depth,draw){
    hit(el,x,y,w,h);
    el.dataset.nativeScroll='';
    el.nativeScale=1;
    const max=el.nativeScrollMax=Math.max(0,depth-h);
    const scroll=el.scrollTop=clamp(0,el.scrollTop,max);
    g.save();
    g.beginPath();g.rect(x,y,w,h);g.clip();
    draw(y-scroll);
    if(max>0){
      const thumb=Math.max(16,h*h/depth);
      rect(x+w-3,y+(h-thumb)*scroll/max,3,thumb,'#ebc783a0');
    }
    g.restore();
  }
  // Keep the shade steady during the short gap between Exult pages.
  // CSS fades it after a 150 ms delay and eases height over 180 ms.
  let shade=0,target=0,origin=0,since=0,closing;
  function shadeSpeech(now,height){
    const H=innerHeight;
    let opacity=1;
    if($('hud').classList.contains('skipping')){shade=target=0;closing=null;return;}
    if(height){
      closing=null;
      if(height!==target){
        origin=shade||height;target=height;since=now;
      }
    }else{
      if(!shade)return;
      closing??=now;
      opacity=1-clamp(0,(now-closing-150)/150,1);
      if(!opacity){shade=target=0;return;}
      redraw();
    }
    const phase=clamp(0,(now-since)/180,1);
    shade=target+(origin-target)*(1-phase)**3;
    if(shade!==target)redraw();
    g.save();g.globalAlpha=opacity;
    gradient(0,H-shade,innerWidth,shade,[[0,'#060a1000'],[Math.min(.37,H*.16/shade),'#060a10c9'],[1,'#040709f0']],true);
    g.restore();
  }
  // Keep the middle of the overhead view clear. The speaker appears
  // above the world, and the Avatar joins the row of replies below.
  function overheadSpeech(speech,answers,line){
    const W=innerWidth,H=innerHeight,short=H<=500;
    const x=Math.min(.026*W,.038*H),pad=clamp(10,.015*W,28);
    const maxWidth=W/H<=4/3?W-2*x:Math.min(.78*W,1260);
    const side=Math.min(.16*W,.21*H,244),titleSize=clamp(14,.013*W,21);
    const question=speech.classList.contains('question');
    const lineSize=short?15:question?clamp(16,W*.0136,24):clamp(16,W*.016,30);
    function panel(face,title,lower,content){
      const art=visible(face);
      const left=x+(art?side+7:0)+pad;
      let panelW=maxWidth;
      if(!lower&&W/H>4/3){
        const desired=Math.max(width(read(line),lineSize),width(title.toUpperCase(),titleSize,'bold')+title.length*titleSize*.15);
        panelW=clamp(Math.min(.43*W,720),left-x+desired+pad+2,maxWidth);
      }
      const w=x+panelW-left-pad;
      const head=title?titleSize*1.2+Math.min(.013*H,17):0;
      const body=content(w,.38*H-head-24);
      const h=Math.max(art?side+14:0,body.height+head+24),y=lower?H-x-h:x;
      hit(speech,x,y,panelW,h);
      g.save();g.shadowColor='#0007';g.shadowOffsetY=5;g.shadowBlur=18;
      gradient(x,y,panelW,h,[[0,'#182c2ef7'],[.55,'#09151aed'],[1,'#070f14db']]);
      g.restore();
      outline(x-1,y-1,panelW+2,h+2,'#181309b3');
      outline(x,y,panelW,h,'#c3a366');
      if(art){
        const px=x+7,py=y+(h-side)/2;
        const bg=g.createRadialGradient(px+side/2,py+side*.43,0,px+side/2,py+side*.43,side*.74);
        bg.addColorStop(0,'#716044');bg.addColorStop(.56,'#2c3735');bg.addColorStop(1,'#0b1417');
        rect(px,py,side,side,bg);
        g.drawImage(face.nativeImage,px,py,side,side);
        outline(px,py,side,side,'#b89855');
      }
      const top=y+(h-head-body.height)/2;
      if(title){
        const name=title.toUpperCase(),cy=top+titleSize*.6;
        const end=left+width(name,titleSize,'bold')+titleSize*(.8+name.length*.15);
        label(name,left,cy,titleSize,gold,{align:'left',max:w,space:titleSize*.15,style:'bold'});
        if(end<left+w)gradient(end,cy,left+w-end,1,[[0,'#ccab6d9e'],[1,'#ccab6d22']]);
      }
      body.paint(left,top+head);
    }
    panel($('speakerPortrait'),value('speaker'),false,(w,available)=>{
      const size=lineSize;
      const rows=wrap(read(line),w,size),rowH=size*1.42,depth=rows.length*rowH;
      const height=Math.min(depth,available);
      return {height,paint(left,top){
        viewport(line,left,top,w,height,depth,start=>{
          rows.forEach((str,i)=>label(str,left,start+(i+.5)*rowH,size,ivory,{align:'left',max:w}));
        });
      }};
    });
    const size=short?15:clamp(17,W*.0132,26),buttonH=size*1.78;
    const note=value('foodTrade'),hint=value('lastDirections');
    const replying=speech.classList.contains('replying');
    if(!replying&&!note&&!hint){
      const rows=answerRows(answers,size,maxWidth);
      const w=Math.max(0,...rows.map(r=>r.w))+30,h=buttonH+12;
      const y=H-x-h;
      rect((W-w)/2,y,w,h,'#09151ada');
      outline((W-w)/2,y,w,h,'#b8985590');
      replies(answers,rows,size,buttonH,(W-w)/2,y,w,h,h);
      return;
    }
    panel($('avatarPortrait'),!replying||short&&(note||hint)?'':value('respondent'),true,(w,available)=>{
      const rows=answerRows(answers,size,w,14),depth=12+rows.length*(buttonH+7)-7;
      const ns=short?13:clamp(13,W*.0104,17),hs=short?13:clamp(15,W*.0118,21);
      const notes=note?wrap(note,w,ns,'',system):[],hints=hint?wrap(hint,w-22,hs,'italic'):[];
      const foot=notes.length*ns*1.55+hints.length*hs*1.3;
      const h=Math.min(depth,Math.max(buttonH+12,available-foot));
      return {height:h+foot,paint(left,top){
        for(const str of notes){
          label(str,left,top+ns*.775,ns,gold,{align:'left',family:system,max:w});
          top+=ns*1.55;
        }
        if(hint)diamond(left+7,top+hs*.65,8,'#ffcd70');
        for(const str of hints){
          label(str,left+22,top+hs*.65,hs,'#f8dda0',{style:'italic',align:'left',max:w-22});
          top+=hs*1.3;
        }
        replies(answers,rows,size,buttonH,left,top,w,h,depth,true);
      }};
    });
  }
  function speech(now){
    const W=innerWidth,H=innerHeight,cx=W/2;
    const speech=$('speech'),answers=$('answers'),line=$('line');
    if(!visible(speech)||$('hud').classList.contains('skipping')){
      shadeSpeech(now,0);return;
    }
    if(speech.classList.contains('overhead')){
      shade=target=0;closing=null;
      return overheadSpeech(speech,answers,line);
    }
    const question=speech.classList.contains('question');
    const short=H<=570,narrow=W<=H;
    const margin=W*(short?.05:narrow?.04:question?.06:.12),content=W-2*margin;
    const bottom=short?10:H*(narrow?.04:.05),top=short?25:H*(narrow?.06:.08);
    const above=short?8:14,below=short?8:24;
    const normalSize=clamp(18,W*.017,32);
    const size=question?clamp(16,W*.0132,24):short?17:normalSize;
    const lineH=size*(question?1.45:1.48),lineW=Math.min(content,(question?50:42)*size);
    const rows=wrap(question?read(line):read(line).replace(/\s+/g,' '),lineW,size);
    const buttonSize=clamp(17,W*.0132,26),buttonH=buttonSize*1.78;
    const choices=answerRows(answers,buttonSize,content-12);
    const depth=12+Math.max(0,choices.length*(buttonH+7)-7);
    const answerH=Math.min(depth,.32*H);
    const answerY=H-bottom-answerH;
    const note=value('foodTrade'),hint=value('lastDirections');
    const noteSize=clamp(13,W*.0104,17),hintSize=clamp(15,W*.0118,21);
    const notes=note?wrap(note,content,noteSize,'',system):[];
    const hints=hint?wrap(hint,content-22,hintSize,'italic'):[];
    const noteH=note?notes.length*noteSize*1.55+10:0;
    const hintH=hint?(hints.length*1.3+.6)*hintSize:0;
    const lineBottom=answerY-noteH-hintH-below;
    const lineHFull=rows.length*lineH;
    const lineHeight=Math.min(lineHFull,question?H*.44:H,Math.max(lineH,lineBottom-above-27));
    const lineY=lineBottom-lineHeight,nameH=value('speaker')?19:0,nameY=lineY-above-nameH;
    const y=Math.max(0,nameY-top);
    shadeSpeech(now,Math.min(H,Math.max(H-y,short?190:H*.13+100+4.5*normalSize)));
    hit(speech,0,y,W,H-y);
    label(value('speaker').toUpperCase(),cx,nameY+nameH/2,16,gold,{style:'bold',space:3.2,max:content});
    viewport(line,cx-lineW/2,lineY,lineW,lineHeight,lineHFull,start=>{
      rows.forEach((str,i)=>label(str,cx,start+(i+.5)*lineH,size,ivory,{max:lineW}));
    });
    notes.forEach((str,i)=>label(str,cx,lineBottom+below+(i+.5)*noteSize*1.55,noteSize,gold,{family:system,max:content}));
    hints.forEach((str,i)=>{
      const y=answerY-hintH+(.3+(i+.5)*1.3)*hintSize;
      label(str,cx+(i?0:11),y,hintSize,'#f8dda0',{style:'italic',max:content-22});
      if(!i)diamond(cx-Math.min(content-22,width(str,hintSize,'italic'))/2-3,y,8,'#ffcd70');
    });
    replies(answers,choices,buttonSize,buttonH,margin,answerY,content,answerH,depth);
  }
  function replies(answers,choices,buttonSize,buttonH,margin,answerY,content,answerH,depth,left=false){
    // A resize can wrap the same reply onto a different row. Reveal it
    // again only when the layout or selection changes, leaving wheel
    // scrolling alone between changes.
    if(answers.nativeFirst!==answers.firstElementChild){
      answers.nativeFirst=answers.firstElementChild;
      answers.scrollTop=0;
    }
    const active=answers.querySelector('.active'),previous=answers.nativeRect;
    if(answers.nativeSelection!==active||previous?.width!==content||previous?.height!==answerH){
      const row=choices.findIndex(row=>row.items.some(item=>item.run.el===active));
      if(row>=0){
        const offset=row*(buttonH+7);
        answers.scrollTop=clamp(0,Math.max(offset+buttonH+12-answerH,Math.min(answers.scrollTop,offset)),depth);
      }
      answers.nativeSelection=active;
    }
    viewport(answers,margin,answerY,content,answerH,depth,start=>{
      let y=start+6;
      for(const row of choices){
        let x=left?margin:margin+(content-row.w)/2;
        for(const {run,w} of row.items){
          const el=run.el,selected=el===active;
          hit(el,x,y,w,buttonH,answerY,answerY+answerH);
          if(y+buttonH>answerY&&y<answerY+answerH){
            if(selected)fade(x,y,w,buttonH,'#d3ae6a29',.5);
            if(selected||el.classList.contains('directions'))rect(x,y+buttonH,w,1,selected?'#dab78698':'#efc77a80');
            inline(run,x+w/2,y+buttonH/2,selected?'white':gold,w-buttonSize*1.1);
          }
          x+=w+(left?14:24);
        }
        y+=buttonH+7;
      }
    });
  }
  function advance(){
    const W=innerWidth,H=innerHeight;
    if(visible($('skip'))){
      const el=$('skip'),run=pieces(el,16),w=run.w+35,h=42;
      const x=W*.97-w,y=H*.04;
      rect(x,y,w,h,input.isOver(el)?'#141f22ee':'#091218ac');
      outline(x,y,w,h,'#bb9455a8');
      inline(run,x+w/2,y+h/2,input.isOver(el)?ivory:gold);
      hit(el,x,y,w,h);
    }
    if(visible($('next'))){
      const el=$('next'),size=clamp(15,W*.012,20),run=pieces(el,size);
      const w=run.w+size*2.7,h=size*2.3,x=W/2-w/2,y=H*.97-h;
      fade(x,y,w,h,'#080d13ce',.18);
      inline(run,W/2,y+h/2,input.isOver(el)?ivory:'#f0d6a7');
      hit(el,x,y,w,h);
    }
  }
  function movie(dialog){
    const W=innerWidth,H=innerHeight,cx=W/2;
    const canvas=dialog.querySelector('canvas'),idle=dialog.classList.contains('idle');
    hit(canvas,0,0,W,H);
    const caption=read(dialog.querySelector('.intro-caption'));
    const status=read(dialog.querySelector('p'));
    if(caption){
      const size=clamp(17,W*.021,42),lead=1.3*size;
      const rows=wrap(caption,W*.9,size);
      const bottom=H-(idle?H*.06:Math.max(80,H*.1));
      rows.forEach((line,i)=>{
        const y=bottom-(rows.length-i-.5)*lead;
        label(line,cx,y,size,'black',{max:W*.9,blur:9});
        label(line,cx,y,size,'#fff5dc',{max:W*.9,blur:3});
      });
    }
    if(status)label(status,cx,H*.48+12,16,ivory,{max:W*.9});
    if(idle&&!status)return;
    const size=clamp(14,W*.012,20),gap=clamp(6,W*.018,32),height=size*2.1;
    const y=H-18-height,cy=y+height/2;
    gradient(0,y-32,W,H-y+32,[[0,'#03060a00'],[1,'#03060aeb']],true);
    let right=W*.96;
    function control(el,rightAlign){
      const run=pieces(el,size);
      if(el.id==='introClose'&&W<=560){
        run.parts=run.parts.filter(p=>!p.key);
        run.w=run.parts.reduce((total,p)=>total+p.w,0);
      }
      const w=Math.max(run.w+size*.9,el.id==='introPlay'?4*size:0);
      const x=rightAlign?right-w:W*.04;
      const on=el.getAttribute('aria-pressed')==='true';
      inline(run,x+w/2,cy,on?gold:input.isOver(el)?'white':ivory);
      if(on)rect(x,y+height-2,w,2,gold);
      hit(el,x,y,w,height);
      if(rightAlign)right=x-gap;
      return x+w+gap;
    }
    control($('introClose'),true);
    if(status)return;
    control($('introCC'),true);
    if(W>560){
      const time=value('introTime');
      label(time,right,cy,size*.85,ivory,{family:system,align:'right'});
      right-=width(time,size*.85,'',system)+gap;
    }
    const x=control($('introPlay'),false),length=Math.max(16,right-x);
    const seek=$('introSeek'),f=Number(seek.value)/(Number(seek.max)||1);
    hit(seek,x,y,length,height);
    rect(x,cy-2,length,4,'#677073');
    rect(x,cy-2,length*f,4,gold);
    g.fillStyle=gold;g.beginPath();g.arc(x+length*f,cy,6,0,Math.PI*2);g.fill();
  }
  function seal(x,y,size){
    g.save();
    g.translate(x,y);g.scale(size/112,size/112);
    g.strokeStyle=gold;
    for(const el of $('title').querySelectorAll('.seal>*')){
      const path=new Path2D(el.getAttribute('d')||'');
      if(el.hasAttribute('r'))path.arc(0,0,Number(el.getAttribute('r')),0,2*Math.PI);
      const fill=el.getAttribute('fill');
      if(fill){g.fillStyle=fill==='currentColor'?gold:fill;g.fill(path);}
      g.setLineDash(el.hasAttribute('stroke-dasharray')?[1,3]:[]);
      g.stroke(path);
    }
    g.restore();
  }
  function title(art,dialog){
    const W=innerWidth,H=innerHeight;
    rect(0,0,W,H,'#080f13');
    if(art){
      const zoom=Math.max(W/art.width,H/art.height);
      g.drawImage(art,(W-art.width*zoom)/2,(H-art.height*zoom)/2,art.width*zoom,art.height*zoom);
    }
    gradient(0,0,W,H,[[0,'#030b0f00'],[.8,'#030b0f00'],[1,'#030b0fb5']],true);
    gradient(0,0,W,H,[[0,'#061115c7'],[.39,'#08141556'],[.69,'#08141500']]);
    if(dialog?.id==='adventure')return;
    const compact=H<=570,narrow=W<=H,dense=visible($('watchEnding'))||visible($('titleMultiplayer'));
    const x=W*(narrow?.5:.255);
    const buttons=[...$('title').querySelectorAll('.commands button')].filter(visible);
    const logo=compact?0:clamp(56,Math.min(W*.08,H*.13),134);
    const titleSize=narrow?W*.12:clamp(52.8,W*.0655,176);
    const sub=clamp(14,W*.0134,30),size=clamp(13,W*.0106,22);
    const gap=dense?Math.min(H*.01,10):H*.026,mainHeight=size*3.4+2;
    const smallHeight=size*1.2+(dense&&compact?10:20);
    const startGap=dense?H*.04:compact?26:narrow?H*.05:clamp(32,H*.09,128);
    const total=logo+(logo?H*.015:0)+titleSize+H*.012+sub*1.2+startGap+mainHeight+
      Math.max(0,buttons.length-1)*(gap+smallHeight);
    g.save();
    // Keep the last command above both footer actions even with all eight
    // commands unlocked, a short window or a pending loading message.
    const fy=H-Math.max(22,H*.04+9),fs=W<=680?10:12;
    const room=fy-24-($('loading').hidden?0:36);
    const factor=Math.min(1,H*.87/total,Math.max(1,room-8)/total);
    const y0=Math.min((H*.97-total*factor)/2,room-total*factor);
    if(narrow)rect(0,0,W,H,'#07121599');
    let top=y0;
    if(logo){
      seal(x,top+logo*factor/2,logo*factor);
      top+=(logo+H*.015)*factor;
    }
    const h=titleSize*factor;
    const fill=g.createLinearGradient(0,top,0,top+h);
    fill.addColorStop(.14,'#fffdf2');fill.addColorStop(.5,'#ffefd1');fill.addColorStop(.96,'#c3985c');
    label('ULTIMA VII',x,top+h*.54,h,fill,{family:'"Times New Roman", serif',space:h*.022,max:x*1.94,blur:6,glow:'#02101499'});
    top+=h+H*.012*factor;
    const heading=read($('title').querySelector('.subtitle')).toUpperCase();
    const titleW=width(heading,sub*factor)+sub*factor*.32*heading.length;
    const open=x-titleW/2-sub*factor,rule=Math.min(x*.2,open*.8);
    const mid=top+sub*factor*.6;
    label(heading,x,mid,sub*factor,gold,{space:sub*factor*.32,max:x*1.8});
    if(rule>0){
      gradient(open-rule,mid,rule,1,[[0,'#bb945500'],[1,'#bb9455']]);
      gradient(2*x-open,mid,rule,1,[[0,'#bb9455'],[1,'#bb945500']]);
    }
    top+=(sub*1.2+startGap)*factor;
    for(const el of buttons){
      const start=el.id==='start',focus=document.activeElement===el,hover=(input.isOver(el)||focus)&&!el.disabled;
      const name=read(el).toUpperCase(),sizePx=size*factor;
      const w=start?Math.min(W*.8,x*1.9,sizePx*21):Math.min(x*1.94,width(name,sizePx)+name.length*sizePx*.18+40);
      const height=(start?mainHeight:smallHeight)*factor,left=x-w/2;
      if(start){
        if(hover)rect(left,top,w,height,'#c19043');
        gradient(left,top,w,height,[[0,'#1e2826ab'],[1,'#0c171bf2']],true);
        outline(left,top,w,height,'#bb9455');
        outline(left+4,top+4,w-8,height-8,'#cfa66859');
        for(const px of [left,left+w]){
          diamond(px,top+height/2,13,'#0a1316','#bb9455');
          diamond(px,top+height/2,7,gold);
        }
      }
      label(name,x,top+height/2,sizePx,hover?'white':start?'#ffecc2':ivory,
        {space:sizePx*.18,max:w-25,blur:hover?12:5,glow:hover?'#f5c57f':'black'});
      if(focus)outline(left-2,top-2,w+4,height+4,gold);
      hit(el,left,top,w,height);top+=height+gap*factor;
    }
    if(!$('loading').hidden){
      const y=top-gap*factor+8,p=$('progress'),bar=Math.min(x,260);
      if(!p.hidden&&p.hasAttribute('value')&&p.max>0){
        rect(x-bar/2,y,bar,4,'#081415b3');
        rect(x-bar/2,y,bar*clamp(0,p.value/p.max,1),4,gold);
      }
      label(value('status'),x,y+18,16,gold,{style:'italic',max:2*x-20});
    }
    let right=W*.97;
    for(const footer of [...$('title').querySelectorAll('footer button')].filter(visible).reverse()){
      const update=footer.id==='checkUpdates',focus=document.activeElement===footer;
      const hover=input.isOver(footer)||focus,space=update?fs*.1:2;
      const name=read(footer).toUpperCase(),icon=update?fs*1.8:0;
      const w=Math.min(right-W*.03,width(name,fs,'',system)+name.length*space+18+icon),left=right-w;
      if(update){
        rect(left,fy-16,w,32,hover?'#233131':'#081415b3');
        outline(left,fy-16,w,32,'#bb94558c');
        g.save();g.translate(left+8,fy-fs*.65);g.scale(fs/18,fs/18);
        g.strokeStyle=gold;g.lineWidth=1.8;
        g.stroke(new Path2D(footer.querySelector('path').getAttribute('d')));g.restore();
      }
      if(focus)outline(left-2,fy-18,w+4,36,gold);
      hit(footer,left,fy-16,w,32);
      label(name,right-8,fy,fs,hover?'white':'#ead7b7',{family:system,space,align:'right',max:w-16-icon});
      right=left-clamp(8,W*.025,52);
    }
    if(W>680)label(read($('title').querySelector('footer span')).replace(/\s+/g,' ').toUpperCase(),W*.03,fy,fs,'#ead7b7',
      {family:system,align:'left',space:2.4,max:right-W*.03});
    g.restore();
  }
  let edges;
  function vignette(){
    // Both gradients use normalized coordinates. The compositor scales
    // this texture to the window, independently of the other HUD layers.
    if(!edges){
      edges=createCanvas(512,512);
      const brush=edges.getContext('2d');
      brush.scale(512,512);
      const edge=brush.createRadialGradient(.5,.5,0,.5,.5,Math.SQRT1_2);
      edge.addColorStop(.5,'#14121700');edge.addColorStop(1,'#0c101242');
      brush.fillStyle=edge;brush.fillRect(0,0,1,1);
      const shade=brush.createLinearGradient(0,0,0,1);
      shade.addColorStop(0,'#02091530');shade.addColorStop(.18,'#02091500');
      shade.addColorStop(.77,'#02091500');shade.addColorStop(1,'#02091565');
      brush.fillStyle=shade;brush.fillRect(0,0,1,1);
    }
    return edges;
  }
  function recovery(){
    const stage=$('recovery').dataset.stage,W=innerWidth,H=innerHeight;
    const down=stage==='down',fallen=stage==='fallen';
    const heading=valueFrom('strong'),hint=valueFrom('span');
    function valueFrom(tag){return read($('recovery').querySelector(tag));}
    const titleSize=clamp(26,H*.044,57),size=clamp(15,H*.02,22),lead=size*1.55;
    const lines=hint?wrap(hint,W*.92,size):[];
    const end=H*.87,top=end-lines.length*lead;
    const cy=top-(hint?size*.75:0)-titleSize*.6;
    g.save();
    g.scale(W,H*.775);
    const shade=g.createRadialGradient(.5,.58,0,.5,.58,.8);
    shade.addColorStop(0,fallen?'#0a081324':'transparent');
    shade.addColorStop(.7,down?'#25080a8c':fallen?'#08080cd9':'#321f106b');
    shade.addColorStop(1,down?'#0f0507fa':fallen?'#040508':'#0f1319b5');
    rect(0,0,1,1.3,shade);
    g.restore();
    const band=Math.max(0,cy-titleSize*.6-H*.09);
    gradient(0,band,W,H-band,[[0,'transparent'],[.52,'#05090cbf'],[1,'#05090ce6']],true);
    const title=heading.toUpperCase(),gap=Math.min(W*.46,width(title,titleSize)/2+titleSize*(.6+.043*title.length));
    const len=Math.min(W*.47-gap,W*.2,titleSize*6);
    for(const side of [-1,1]){
      const x=W/2+side*gap;
      const fill=g.createLinearGradient(x,0,x+side*len,0);
      fill.addColorStop(0,'#bd9562');fill.addColorStop(1,'transparent');
      rect(x,cy,side*len,1,fill);
    }
    label(title,W/2,cy,titleSize,'#ffe3bc',{space:titleSize*.085,max:W*.92});
    lines.forEach((s,i)=>label(s,W/2,top+(i+.5)*lead,size,'#e2d8be',{max:W*.94,space:size*.03}));
  }
  function generator(){
    const warning=$('generatorWarning');
    if(!visible(warning))return;
    const W=innerWidth,H=innerHeight,cx=W/2,y=H*.3;
    const size=clamp(15,W*.0135,20),caption=read(warning);
    const w=Math.min(W*.88,width(caption,size)+size*4.6);
    const f=clamp(0,parseFloat(warning.style.getPropertyValue('--charge'))/100||0,1);
    fade(cx-w/2,y,w,size*2.55,'#071427e8',.16);
    label(caption,cx,y+size,size,'#ecfbff',{max:w-size*2,space:.05*size});
    const bar=w-size*3.6;
    rect(cx-bar/2,y+size*1.9,bar,3,'#3e5c72');
    if(f)gradient(cx-bar/2,y+size*1.9,bar*f,3,[[0,'#7fd5ff'],[1,'#eefcff']]);
  }
  function compass(){
    // world.hlsl positions (256,16) at the top center of the scale.
    const cx=256,y=16,w=Math.min(425,innerWidth*.5),left=cx-w/2;
    g.clearRect(0,0,512,64);
    g.textBaseline='middle';
    fade(left,y,w,31,'#06141677',.15);
    for(const py of [y,y+30])fade(left,py,w,1,'#f7daa881',.1);
    for(const mark of $('scale').children)if(visible(mark)){
      const f=parseFloat(mark.style.left)/100,x=left+w*f;
      g.save();g.globalAlpha=clamp(0,10*Math.min(f,1-f),1);
      if(mark.textContent)label(mark.textContent,x,y+15.5,17);
      else rect(x,y+24,1,5,ivory);
      g.restore();
    }
    if(visible($('marker')))label(value('marker'),left+w*parseFloat($('marker').style.left)/100,y+15,24,gold);
    if(!$('hud').classList.contains('engaged'))diamond(cx,y+30,6,ivory);
  }
  function bearing(){
    // The compositor places the top of this strip 32 px below the compass.
    const W=innerWidth,cx=W/2;
    g.clearRect(0,0,W,64);
    g.textBaseline='middle';
    label(value('location').toUpperCase().replace(/\s+/g,' '),cx,20,12,'#fff5d9',{space:2.4,max:W*.94});
    if(!$('hud').classList.contains('wizard-eye'))label(value('guidance'),cx,44,14,$('guidance').classList.contains('span')?'#bcf6ff':'#ffe1a5',{max:W*.84});
  }
  function vitals(bar,waiting){
    const W=innerWidth,H=innerHeight;
    const hp=$('vitals').querySelector('.hp'),mp=$('vitals').querySelector('.mp'),stamina=$('stamina');
    const critical=hp.classList.contains('critical');
    // Leave room below the mana meter for stamina and its outline.
    const x=W*.03,base=Math.min(H*.96,H-18);
    const healthW=Math.min(205,W*.21),manaW=Math.min(155,W*.16);
    function meter(el,y,w,h,color,border='#e3c79a'){
      if(el.hidden)return;
      const amount=clamp(0,parseFloat(el.style.getPropertyValue('--fraction')||'100')/100,1);
      g.save();
      g.translate(x,y);
      g.transform(1,0,-Math.tan(26*Math.PI/180),1,Math.tan(26*Math.PI/180)*h/2,0);
      g.shadowColor=el===hp&&critical?'#b22617bd':'#00000077';g.shadowOffsetY=2;g.shadowBlur=6;
      rect(-1,-1,w+2,h+2,border);
      g.shadowColor='transparent';
      rect(0,0,w,h,'#191714');
      rect(2,2,w-4,h-4,'#14100ee6');
      if(el.classList.contains('recovering')){
        const charging=clamp(0,parseFloat(el.style.getPropertyValue('--charging'))/100,1);
        rect(2,2,(w-4)*charging,h-4,'#a4e1f9');
      }
      rect(2,2,(w-4)*amount,h-4,color);
      g.restore();
    }
    meter(hp,base-29,healthW,10,critical?'#ff7354':'#ba4338',critical?'#ffb594':undefined);
    meter(mp,base-10,manaW,10,'#4487bb');
    const winded=stamina.classList.contains('winded');
    meter(stamina,base+8,manaW,7,winded?'#db9d51':'#78b97f',winded?'#e5aa62':undefined);
    label(hp.dataset.score,x+healthW,base-43,15,critical?'#ffbb9b':'#fff2d3',{style:'bold',align:'right'});
    if(mp.classList.contains('recovering'))label(mp.dataset.mana,x+manaW+10,base-5,14,'#ceeaff',{style:'bold',align:'left'});
    const quick=visible(bar);
    let slotRight=0,slotTop=H;
    if(quick){
      const cells=[...bar.children].filter(visible);
      const size=W<=1150?Math.min(W*.075,clamp(30,W*.046,45)):clamp(38,H*.056,54);
      const step=size+5,top=H*.969-size,center=W*(W<=800?.52:.5);
      slotTop=top;
      slotRight=center+cells.length*step/2-2.5;
      g.save();g.globalAlpha=bar.classList.contains('battle')?1:.84;
      cells.forEach((el,i)=>{
        const x=center+(i-cells.length/2)*step+2.5;
        const worn=el.matches('.worn'),heal=critical&&el.matches('.healing');
        rect(x,top,size,size,'#0710159e');
        outline(x,top,size,size,heal?'#aafec5':worn?'#face83':'#dcb878b0');
        const icon=el.querySelector('canvas');
        if(icon){
          const scale=size*.83/Math.max(icon.width,icon.height);
          const w=scale*icon.width,h=scale*icon.height;
          g.save();
          if(el.matches('.spent'))g.globalAlpha*=.48;
          g.imageSmoothingEnabled=icon.matches('.inv-model');
          g.drawImage(icon.nativeImage,x+(size-w)/2,top+(size-h)/2,w,h);
          g.restore();
        }else if(el.querySelector('svg')){
          drawSpellGlyph(g,el.querySelector('svg'),x+size*.1,top+size*.1,size*.8);
        }else label(read(el.querySelector('i')),x+size/2,top+size/2,17);
        label(el.dataset.quick,x+3,top+7,12,'#ffe4ac',{style:'bold',align:'left',family:system});
        label(read(el.querySelector('small')),x+size-2,top+size-8,12,'#fff9df',{style:'bold',align:'right',family:system});
        if(heal)label('+',x+size-6,top+6,16,'#b7ffd1',{style:'bold',family:system});
        else if(worn)diamond(x+size/2,top+size,6,'#ffe3a2');
      });
      g.restore();
    }
    if(visible($('orbCompass')))return;
    if(visible(waiting))return;
    const compact=W<=900||H<=625||quick&&W<=1580;
    const size=W<=700?12:compact?14:16,gap=W<=700?4:compact?9:22;
    const keysOnly=W<=570||W<=800&&quick;
    const runs=[...$('keys').children].filter(el=>visible(el)&&read(el)).map(el=>pieces(el,size,keysOnly&&el.tagName==='BUTTON'));
    const left=quick?W*.66:x+healthW+30;
    let right=W*.97,y=base-11;
    for(const run of runs.reverse()){
      const el=run.el;
      // Reserve the actual slot row, including the button's hit padding.
      const overlaps=y+14>slotTop&&right-run.w-12<slotRight;
      if(right-run.w<left||overlaps||el.id==='travel'&&$('hud').matches('.navigating')){
        right=W*.97;y-=30;
      }
      const color=el.id==='combat'?'#ffcd92':el.id==='travel'?gold:input.isOver(el)?'white':ivory;
      inline(run,right-6-run.w/2,y,color);
      if(el.tagName==='BUTTON')hit(el,right-12-run.w,y-14,run.w+12,28);
      right-=run.w+12+gap;
    }
  }
  function prompt(){
    const target=$('target'),W=innerWidth,H=innerHeight;
    const aim=$('reticle');
    if(visible(aim)){
      const [x,y]=reticlePosition(W,H);
      if(aim.hasAttribute('data-pace')){
        g.save();g.translate(x,y);g.rotate(parseFloat(aim.style.getPropertyValue('--turn')));
        g.drawImage(aim.firstElementChild.nativeImage,-16,-3,32,56);
        g.restore();
      }else diamond(x,y,7,'#ffffff99','white');
    }
    if(!read(target))return;
    if(target.matches('.readingSign'))return paintReadingSign({g,W,H,target});
    const sailing=target.matches('.sailing'),placing=target.matches('.placing');
    const fighting=visible($('fightSight'))&&!placing;
    const size=fighting?clamp(15,W*.012,20):sailing?clamp(14,W*.0124,20):clamp(17,W*.015,24);
    const rows=[[]];
    function visit(el){
      const block=el.matches?.('div,p,small');
      const row=()=>rows.at(-1);
      if(el.nodeName==='BR'){rows.push([]);return;}
      if(block&&row().length)rows.push([]);
      if(el.nodeName==='KBD'){
        const text=read(el);
        row().push({key:true,text,w:width(text,13,'',system)+14});
      }else if(el.nodeType===3){
        const color=el.parentElement.matches('strong')?gold:el.parentElement.matches('em')?'#ffb8a0':ivory;
        el.textContent.split('\n').forEach((text,i)=>{
          if(i)rows.push([]);
          text=text.replace(/\s+/g,' ');
          if(text)row().push({text,w:width(text,size),color});
        });
      }else for(const child of el.childNodes)visit(child);
      if(block&&row().length)rows.push([]);
    }
    for(const child of target.childNodes)visit(child);
    const runs=rows.filter(parts=>parts.length).map(parts=>({size,parts,w:parts.reduce((sum,p)=>sum+p.w,0)}));
    const scene=$('hud').matches('.wizard-eye');
    const h=size*(placing?1.45:1.65),max=W*.9;
    const y=fighting?Math.max(H*.66,H/2+53):sailing?H*.87-runs.length*h:scene?H*.96-runs.length*h:
      H*(placing?(H<=600?.61:.67):target.matches('.signPrompt,.readingSign')?.66:target.matches('.enclosedPrism,.gameTable')?.74:.55);
    if(placing||sailing||scene||target.matches('.readingSign,.enclosedPrism,.gameTable')){
      const w=Math.min(W,Math.max(...runs.map(run=>run.w),0)+size*6);
      fade(W/2-w/2,y-6,w,h*runs.length+14,'#061014d9',.14);
    }
    runs.forEach((run,i)=>inline(run,W/2,y+(i+.5)*h,ivory,max));
  }
  let placeSince,placeName;
  function notices(now,cinematic){
    const W=innerWidth,H=innerHeight,cx=W/2;
    const place=$('place'),notice=$('notice');
    const overhead=$('speech').matches('.overhead:not([hidden])');
    if(!overhead&&visible(place)&&!$('hud').matches('.engaged,.crystal-vision')){
      const name=read(place.querySelector('strong'));
      if(placeName!==name){placeSince=now;placeName=name;}
      const t=(now-placeSince)/5000,size=H<=570?26:clamp(25,W*.035,48);
      const y=H*.21;
      g.save();g.globalAlpha=clamp(0,Math.min(t/.2,(1-t)/.25),1);
      label(read(place.querySelector('span')).toUpperCase(),cx,y+8,14,ivory,{space:2.8,blur:8});
      label(name.toUpperCase(),cx,y+19+size*.7,size,ivory,{family:'"Times New Roman", serif',space:size*.14,blur:10,max:W*.94});
      const rule=Math.min(W*.94,width(name.toUpperCase(),size)+size*.14*name.length+size*.8);
      rect(cx-rule/2,y+19+size*1.35,rule,1,'#ffe5bb80');
      g.restore();
      // The banner is stationary at full opacity between the fades.
      if(t<1)redraw(t>=.2&&t<.75?placeSince+3750:0);
    }else placeName=null;
    const message=value('notice');
    if(message&&!$('hud').matches('.crystal-vision')){
      const y=overhead?H*.5:cinematic?H*.05+20:notice.dataset.picks?H*.796+9:$('target').matches('.placing,.readingSign')?H*.22:$('target').matches('.sailing')?H*.7:H*.82-11;
      if(cinematic||notice.dataset.picks){
        const w=Math.min(W,Math.max(260,width(message,18)+100));
        fade(cx-w/2,y-21,w,notice.dataset.picks?56:40,'#091218de');
      }
      label(message,cx,y,18,ivory,{max:W*.9});
      label(notice.dataset.picks,cx,y+21,13,'#f4d396',{family:system});
    }
    if(!cinematic)label(value('checkpoint'),W*.97,H*.04+13,15,gold,{align:'right',max:W*.3});
    const bark=value('bark');
    if(bark&&!$('hud').matches('.skipping,.crystal-vision')&&!visible($('speech'))){
      const size=clamp(18,W*.018,32),max=W*(W<=H?.85:.88);
      const rows=wrap(bark,max,size,'italic');
      const bottom=visible($('orbCompass'))&&(W<=1000||H<=590)?H*.22+rows.length*size*1.2:
        message&&$('bark').matches('.guardian,.companion')?H*.77:
        H*(notice.dataset.picks?.94:$('target').matches('.sailing')?.78:$('hud').matches('.wizard-eye')?.81:.88);
      rows.forEach((row,i)=>label(row,cx,bottom-(rows.length-i-.5)*size*1.2,size,ivory,{style:'italic',max}));
    }
  }
  return {speech,advance,movie,title,vignette,compass,bearing,vitals,prompt,notices,recovery,generator};
}
