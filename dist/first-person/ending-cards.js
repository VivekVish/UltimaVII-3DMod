import * as T from 'three'
import {mesh} from './ending-hall.js'
import {rise,windowed} from './ending-timeline.js'

function wrap(ctx,text,max) {
  const lines=[]
  for (const paragraph of text.split(/\n+/)) {
    if(lines.length)lines.push('')
    const words=paragraph.split(/\s+/)
    // Balance each paragraph and avoid stranding the last word.
    const cost=[...words.map(()=>Infinity),0], next=[]
    for(let i=words.length-1;i>=0;i--){
      for(let j=i+1;j<=words.length;j++){
        const width=ctx.measureText(words.slice(i,j).join(' ')).width
        if(width>max&&j>i+1)break
        const score=cost[j]+(max-width)**2
        if(score<cost[i]){cost[i]=score;next[i]=j}
      }
    }
    for(let i=0;i<words.length;i=next[i])lines.push(words.slice(i,next[i]).join(' '))
  }
  return lines
}

function ornament(ctx,y,half,top) {
  ctx.save()
  ctx.translate(0,y)
  ctx.strokeStyle='#dbc087'
  ctx.fillStyle='#ffda89'
  ctx.lineWidth=1.5
  for(const s of [-1,1]){
    const fill=ctx.createLinearGradient(0,0,s*half,0)
    fill.addColorStop(0,'#eabf78')
    fill.addColorStop(1,'#c4924100')
    ctx.fillStyle=fill
    ctx.fillRect(s*27,-1,s*(half-27),2)
    ctx.fillRect(s*42,5,s*(half*.68),1)
    ctx.beginPath()
    ctx.moveTo(0,-15)
    ctx.lineTo(s*14,0)
    ctx.lineTo(0,15)
    ctx.stroke()
  }
  if(top){
    for(let i=0;i<8;i++){
      ctx.rotate(Math.PI/4)
      ctx.beginPath()
      ctx.moveTo(0,0);ctx.lineTo(-2.9,3);ctx.lineTo(0,i%2===0?8:25);ctx.lineTo(2.9,3)
      ctx.fill()
    }
  }else{
    ctx.rotate(Math.PI/4)
    ctx.fillRect(-4.5,-4.5,9,9)
  }
  ctx.restore()
}

function lettering(canvas,words,caption) {
  const ctx=canvas.getContext('2d')
  ctx.save()
  ctx.scale(canvas.width/1920,canvas.height/1080)
  ctx.clearRect(0,0,1920,1080)
  ctx.translate(960,0)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.shadowColor='#050306'
  ctx.shadowBlur=9*canvas.width/1920
  ctx.shadowOffsetY=3
  if(caption){
    ctx.fillStyle='#fff6dc'
    ctx.font='40px Georgia,serif'
    const rows=wrap(ctx,caption,1460)
    rows.forEach((line,i)=>ctx.fillText(line,0,990+(i+1-rows.length)*51))
  }else if(words){
    const brief=words.length<75
    const fontSize=brief?60:words.length<130?51:45
    ctx.font=fontSize+'px Georgia,serif'
    const rows=wrap(ctx,words,brief?1580:1270)
    const lineHeight=fontSize*1.39
    let y=540-(rows.length-1)*lineHeight/2
    ornament(ctx,y-97,brief?394:528,true)
    for(const line of rows){
      ctx.fillStyle=brief?'#ffe5ac':'#fff0d2'
      ctx.fillText(line,0,y)
      y+=lineHeight
    }
    ornament(ctx,y-lineHeight+94,brief?394:528,false)
  }
  ctx.restore()
}

// Keep the film, story cards, and (only when requested) subtitles in a
// single drawing buffer for both live playback and local video export.
export function createCards(scene,canvas) {
  const letteringCanvas=document.createElement('canvas')
  letteringCanvas.width=canvas.width
  letteringCanvas.height=canvas.height
  const map=new T.CanvasTexture(letteringCanvas)
  map.minFilter=T.LinearFilter
  map.generateMipmaps=false
  const uniforms={letters:{value:map},shade:{value:0},fade:{value:0},opacity:{value:0},flash:{value:0}}
  const screen=mesh(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,uniforms,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform sampler2D letters;
      uniform float shade,fade,opacity,flash;
      void main(){
        vec2 p=st*2.-1.;
        float vignette=smoothstep(.20,1.84,dot(p,p));
        float dark=mix(.58*vignette,.97,shade);
        vec4 type=texture2D(letters,st);
        float lit=type.a*opacity;
        vec3 base=mix(vec3(.007,.004,.019),vec3(.011,.013,.041),shade);
        float alpha=mix(dark,1.,lit);
        vec3 rgb=mix(base*dark,type.rgb,lit);
        rgb=mix(rgb,vec3(.76,.89,1.),flash);
        alpha=mix(alpha,1.,flash);
        alpha=mix(1.,alpha,fade);
        gl_FragColor=vec4(rgb*fade/max(.0001,alpha),alpha);
      }`
  }))
  screen.frustumCulled=false
  screen.renderOrder=999
  let previous
  return (pose,caption,flash)=>{
    const {victory,words,opacity,t,story,fade,sinceHit:h}=pose
    const key=words+'|'+caption
    if(key!==previous){
      previous=key
      lettering(letteringCanvas,words,caption)
      map.needsUpdate=true
    }
    uniforms.shade.value=victory?Math.max(windowed(6.6,7.72,13,14.6,h)*.94,
      rise(story-1.15,story+.39,t)*.88) : rise(1.45,2.6,t)*.82
    uniforms.fade.value=fade
    uniforms.opacity.value=caption?1:opacity
    uniforms.flash.value=flash
  }
}
