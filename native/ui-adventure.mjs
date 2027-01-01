// Native layout of #adventure from saves.css. The camera and pointer handler
// both ask for canvas bounds before the first composited frame is available.
import {createCanvas} from '@napi-rs/canvas';
import {chrome,clamp,read,all,gold,ivory} from './ui-chrome.mjs';

const metrics=chrome({g:createCanvas(1,1).getContext('2d')});
function layout(d,W,H){
  const get=s=>d.querySelector(s);
  const preview=!get('figure').hidden,stack=W<=680,small=stack||H<=570;
  const select=get('select[name=portrait]');
  const picker=select&&!select.closest('[hidden]')?select:null;
  const classic=!select;
  const width=Math.min(Math.max(W,320)*.94,stack||!preview?460:810);
  const inside=width-20,side=preview&&!stack?inside*.44:0;
  const padding=small?(classic?16:14):clamp(16,W*.032,classic?40:36);
  const formWidth=inside-side-2*padding;
  const name=get('#avatarName'),feedback=get('.portrait-status');
  const valid=name.value.trim()&&name.validity.valid;
  const status=read(feedback);
  const message=valid?status||read(get('form p')):name.title;
  const color=!valid||status&&feedback.matches('.failed')?'#ffc09f':status?gold:'#cdcccc';
  const textSize=small?14:16,line=textSize*(classic?1.54:small?1.35:1.45);
  const rows=metrics.wrap(message,formWidth,textSize);
  const heading=small?24:30,labelSize=small?16:17;
  const gap=labelSize*1.2+(small?5:7),field=small?38:44;
  const legend=17*1.2,choice=small?30:34,choicePad=small?6.4:8;
  const fieldsetHeight=legend+(small?2.4:4)+choice+choicePad+1;
  const goldSize=clamp(13,W*.0106,22),actionHeight=goldSize*(small?2.9:3.4)+2;
  const nameY=heading*1.16+(small?10:classic?30:22.5);
  const voiceSize=small?14:15,voiceLine=small?18:20,voiceY=nameY+gap+field+10;
  const voiceRows=get('.spoken-name:not([hidden])')?metrics.wrap(read(get('#voiceStatus')),formWidth,voiceSize):[];
  const voiceButtons=all(d,'.spoken-name button');
  // Keep the same space while the voice lookup is pending, including
  // when the player clears the name. Longer confirmations may still grow.
  const voiceHeight=get('.spoken-name')?10+Math.max(2*voiceLine+38,
    voiceLine*voiceRows.length+(voiceButtons.length?38:0)):0;
  const choiceY=nameY+gap+field+voiceHeight+(small?9:16);
  const portraitY=choiceY+fieldsetHeight+(small?12:16);
  const noteY=portraitY+(picker?(small?field:field+gap)+(small?12:20):0);
  const noteLines=Math.max(rows.length,metrics.wrap(read(get('form p')),formWidth,textSize).length,
    metrics.wrap(name.title,formWidth,textSize).length);
  const actionsY=noteY+line*noteLines+(small?12:20);
  const controls=actionsY+actionHeight;
  const formHeight=controls+2*(small?12:padding);
  const imageHeight=!preview?0:stack?Math.min(clamp(165,H*(classic?.35:.32),295),
    Math.max(128,H*.96-20-formHeight)):Math.max(formHeight,Math.min(H*.58,500));
  const height=20+(stack?formHeight+imageHeight:Math.max(formHeight,imageHeight));
  const scale=Math.min(1,H*.96/height,W*.94/width);
  const x=(W-width*scale)/2,y=(H-height*scale)/2;
  const imageWidth=stack?inside:side;
  const canvasWidth=preview?imageWidth-(stack?0:1):0;
  const canvasHeight=preview?imageHeight-(stack?1:0)-(get('canvas').matches('.full-figure')?34:0):0;
  return {x,y,width,height,scale,stack,small,preview,imageWidth,imageHeight,canvasWidth,canvasHeight,
    left:10+side+padding,top:(height-controls+(stack?imageHeight:0))/2,formWidth,
    name,nameY,labelSize,heading,gap,field,choiceY,fieldsetHeight,choice,choicePad,
    voiceSize,voiceLine,voiceY,voiceRows,voiceButtons,
    picker,portraitY,noteY,rows,color,line,textSize,actionsY,actionHeight,goldSize};
}

export function adventureBounds(canvas,W,H){
  const r=layout(canvas.closest('#adventure'),W,H);
  return {x:r.x+10*r.scale,y:r.y+10*r.scale,width:r.canvasWidth*r.scale,height:r.canvasHeight*r.scale};
}

function portrait(ui,r){
  const {g,hit}=ui;
  const {find,rect,gradient,focus,label}=chrome(ui);
  const {canvasWidth:w,canvasHeight:h,imageHeight,stack}=r;
  const canvas=find('canvas'),caption=read(find('figcaption'));
  const left=10,top=10,base=top+imageHeight,cx=left+w/2,cy=top+imageHeight*.41;
  g.save();g.beginPath();g.rect(left,top,w,imageHeight);g.clip();
  g.save();g.translate(left+w*.48,top+imageHeight*.38);g.scale(w*.735,imageHeight*.877);
  const light=g.createRadialGradient(0,0,0,0,0,1);
  light.addColorStop(0,'#485e57');light.addColorStop(.52,'#203939');light.addColorStop(.86,'#0e2024');
  rect(-1,-1,2,2,light);g.restore();
  for(const offset of [0,10]){
    g.setLineDash(offset?[3,3]:[]);
    g.strokeStyle=offset?'#ebc78347':'#ebc78335';g.lineWidth=1;
    g.beginPath();g.arc(cx,cy,w*.41+offset,0,Math.PI*2);g.stroke();
  }
  g.setLineDash([]);
  g.drawImage(canvas.nativeImage,left,top,w,h);
  const px=stack?12:13,pad=px*(stack?.66:1.2);
  if(!canvas.matches('.full-figure')){
    const y=base-pad-px*3.7;
    rect(left,y,w,base-y,gradient(left,y,left,base,'#04101500',[.89,'#041015eb']));
  }
  label(caption,cx,base-pad-px*.6,px,ivory,w-12,'center','',undefined,.025*px);
  if(focus(canvas))rect(left+3,top+3,w-6,h-6,null,gold);
  g.restore();
  if(stack)rect(left,base-1,w,1,'#cfb58352');
  else rect(left+w,top,1,imageHeight,'#cfb58352');
  hit(canvas,left,top,w,h);
}

function appearance(ui,r){
  const {g,hit,dialog:d}=ui;
  const {find,measure,label,rect,hover,focus}=chrome(ui);
  const x=r.left,y=r.top+r.choiceY,w=r.formWidth;
  const band=y+10.2,bottom=y+r.fieldsetHeight;
  const legend=read(find('legend')),lw=measure(legend,17)+17;
  const stroke='#af915452';
  rect(x,band,1,bottom-band,stroke);rect(x+w-1,band,1,bottom-band,stroke);
  rect(x,bottom-1,w,1,stroke);rect(x,band,r.choicePad,1,stroke);
  rect(x+r.choicePad+lw,band,w-r.choicePad-lw,1,stroke);
  label(legend,x+r.choicePad+8.5,band,17,gold);
  const controls=all(d,'[name=appearance]');
  const slot=(w-2*r.choicePad-2)/controls.length;
  const py=bottom-r.choicePad-1-r.choice,cy=py+r.choice/2,px=r.small?16:18;
  controls.forEach((radio,i)=>{
    const left=x+1+r.choicePad+slot*i,caption=read(radio.parentElement);
    const nameW=Math.min(slot-26,measure(caption,px));
    const center=left+(slot-nameW-px*.5)/2;
    if(radio.checked||hover(radio))rect(left,py,slot,r.choice,hover(radio)?'#d3ae6a20':'#d3ae6a13');
    const draw=(radius,color)=>{
      g.fillStyle=color;g.beginPath();g.arc(center,cy,radius,0,Math.PI*2);g.fill();
    };
    draw(6.5,radio.checked?gold:'#a4abab');draw(5,'#243032');
    if(radio.checked)draw(3.25,gold);
    if(focus(radio))rect(center-10,cy-10,20,20,null,gold);
    label(caption,center+6.5+px*.5,cy,px,radio.checked?gold:ivory,nameW+1);
    // The entire visible label toggles its own input.
    hit(radio,left,py,slot,r.choice);
  });
}

function characterForm(ui,r){
  const {hit}=ui;
  const {find,rect,caps,field,label,focus,hover,gradient,measure}=chrome(ui);
  const {left:x,top:y,formWidth:w,name,picker,small}=r;
  caps(read(find('h2')),x,y+r.heading*.58,r.heading,gold,w);
  label(name.parentElement.firstChild.textContent.trim(),x,y+r.nameY+.6*r.labelSize,r.labelSize,gold,w);
  field(name,x,y+r.nameY+r.gap,w,r.field,small?16:20);
  const {voiceRows,voiceSize,voiceLine,voiceButtons}=r;
  voiceRows.forEach((text,i)=>label(text,x,y+r.voiceY+(i+.5)*voiceLine,voiceSize,'#dedbd0',w));
  let vx=x;
  for(const button of voiceButtons){
    const top=y+r.voiceY+voiceRows.length*voiceLine+6;
    const width=Math.min(x+w-vx,measure(read(button),voiceSize)+26);
    rect(vx,top,width,32,'#07131680',hover(button)?gold:'#af915485');
    if(focus(button))rect(vx-3,top-3,width+6,38,null,gold);
    label(read(button),vx+width/2,top+16,voiceSize,hover(button)?'white':gold,width-12,'center');
    hit(button,vx,top,width,32);
    vx+=width+8;
  }
  appearance(ui,r);
  if(picker){
    const title=read(find('.portrait-choice span')),at=y+r.portraitY;
    const left=x+(small?measure(title,r.labelSize)+13:0);
    const py=at+(small?0:r.gap),width=x+w-left,mid=py+r.field/2;
    label(title,x,small?mid:at+r.labelSize*.6,r.labelSize,gold,w);
    rect(left,py,width,r.field,'#071316',hover(picker)?gold:'#cfb58380');
    if(focus(picker))rect(left-3,py-3,width+6,r.field+6,null,gold);
    label(read(picker.options[picker.selectedIndex]),left+12,mid,small?16:18,ivory,width-40);
    label('▾',left+width-16,mid,17,ivory,16,'center');
    hit(picker,left,py,width,r.field);
  }
  r.rows.forEach((text,i)=>label(text,x,y+r.noteY+r.line*(i+.5),r.textSize,r.color,w));
  const cancel=find('#cancelAdventure'),begin=find('[type=submit]'),px=r.goldSize;
  const title=read(begin).toUpperCase();
  const bw=Math.min(w*.58,measure(title,px)+px*(.18*title.length+(small?3.6:4.4))+2);
  const h=r.actionHeight,bx=x+w-bw,by=y+r.actionsY;
  const end=bx-Math.min(30,w*.09),cw=Math.min(end-x,measure(read(cancel),16)+14);
  label(read(cancel),end-cw/2,by+h/2,16,hover(cancel)?'white':ivory,cw,'center');
  if(focus(cancel))rect(end-cw,by+5,cw,h-10,null,gold);
  hit(cancel,end-cw,by,cw,h);
  if(hover(begin))rect(bx,by,bw,h,'#c19043');
  rect(bx,by,bw,h,gradient(bx,by,bx,by+h,'#1e2826ab','#0c171bf2'),'#bb9455');
  rect(bx+4,by+4,bw-8,h-8,null,'#cfa66859');
  if(focus(begin))rect(bx-4,by-4,bw+8,h+8,null,gold);
  label(title,bx+bw/2,by+h/2,px,hover(begin)?'white':'#ffecc2',bw-12,'center','',undefined,.18*px);
  hit(begin,bx,by,bw,h);
}

export function paintAdventure(ui){
  const {g,dialog:d,W,H}=ui;
  const r=layout(d,W,H),{x,y,width:w,height:h,scale}=r;
  const {rect,gradient}=chrome(ui);
  rect(0,0,W,H,'#030c12af');
  const local={...ui,hit(el,left,top,width,height){
    ui.hit(el,x+left*scale,y+top*scale,width*scale,height*scale);
  }};
  g.save();g.translate(x,y);g.scale(scale,scale);
  rect(0,0,w,h,gradient(0,0,w,w*.7,'#20393c',[.85,'#061116']),'#bb9455');
  rect(5,5,w-10,h-10,null,'#a788547a');
  local.hit(d,0,0,w,h);
  if(r.preview)portrait(local,r);
  characterForm(local,r);
  g.restore();
  return 0;
}
