// Short, deterministic foley cues. All event times are in seconds relative
// to the clip's first frame. No recordings, sample libraries or music.
import { mkdirSync, writeFileSync } from 'node:fs'
const directory=new URL('../../build/finishers/',import.meta.url)
mkdirSync(directory,{recursive:true})
const rate = 48000, length = 3 * rate
const { PI, sin, exp, sqrt, min, max, tan, tanh } = Math
const ramp = t => (t = max(0, min(t, 1)), t*t*(3-2*t))
const channel = (n = length) => new Float64Array(n)
const frame = t => Math.round(t*rate)
const decay = (t,a,d) => (1-exp(-t/a))*exp(-t/d)

function effect(name, seed, score) {
  const random = () => ((seed = (Math.imul(seed, 1664525)+1013904223)>>>0) / 2**32)
  const noise = () => 2*random()-1
  const L = channel(), R = channel()
  function mix(at, duration, pan, gain, signal) {
    const start = frame(at), n = frame(duration)
    for(let j=0;j<n && start+j<length;j++) {
      const t = j/rate, u = j/n, p = typeof pan==='function' ? pan(t,u) : pan
      const v = signal(t,u)*gain*ramp((n-j)/110)
      if(start+j<0) continue
      L[start+j] += v*sqrt((1-p)/2)
      R[start+j] += v*sqrt((1+p)/2)
    }
  }
  // Topology-preserving state variable filter. Compensate narrow
  // pass bands to keep a wind sweep level while its centre moves.
  function resonator() {
    let s1=0,s2=0
    return (x,hz,Q) => {
      const g = tan(PI*min(16500,hz)/rate), k=1/Q
      const b=(s1+g*(x-s2))/(1+g*(g+k)), l=g*b+s2
      s1=2*b-s1; s2=2*l-s2
      return b*sqrt((1+g*(g+k))*k/g)
    }
  }
  function hiss(at,duration,pan,gain,hz,Q,envelope) {
    const filter = resonator()
    mix(at,duration,pan,gain,(t,u)=>filter(noise(),typeof hz==='function'?hz(t,u):hz,Q)*envelope(t,u))
  }
  function mode(at,pan,gain,hz,d,drift=0,fall=.04,a=.0005) {
    let phase=random()*PI
    mix(at,d*7,pan,gain,t=>{
      phase+=2*PI*(hz+drift*exp(-t/fall))/rate
      return sin(phase)*decay(t,a,d)
    })
  }
  function crack(at,pan,gain,hz=3100,d=.008) {
    hiss(at,d*6,pan,gain,t=>hz*(.54+.63*exp(-t/d)),.76,t=>decay(t,.00009,d))
  }
  function slam(at,pan,gain,hz=58,d=.13) {
    // Separate the quick initial contact from the moving body's low resonance.
    crack(at,pan,.65*gain,1380,.014)
    hiss(at,.52,pan,gain*.86,126,.86,t=>decay(t,.0007,.074))
    hiss(at,.26,pan,gain*.78,t=>188+363*exp(-t/.018),1.32,t=>decay(t,.0007,.035))
    mode(at+.001,pan,gain*.74,hz*1.93,d*.34,179,.012)
    mode(at+.004,pan*.45,gain*.8,hz,d,66,.023,.003)
    mode(at+.013,0,gain*.28,hz*.64,d*1.35,18,.07,.015)
  }
  function clink(at,pan,gain,hz,d) {
    crack(at,pan,gain*.52,5167,.004)
    for(const [r,v,k] of [[1,.31,1],[1.134,.19,.83],[1.93,.16,.3],[2.87,.09,.39],[4.27,.06,.17]]) {
      mode(at,pan,gain*v,hz*r,d*k,hz*.037,.01,.0008)
    }
  }
  function whoosh(begin,end,pan,gain,center=530) {
    const n=end-begin
    for(const [shift,hz,q,level] of [[0,center*.25,.85,.68],[.01,center,1.68,.42],[-.017,center*2.5,2.7,.19]]) {
      hiss(begin+shift,n,pan,level*gain,(_,u)=>hz*(.39+1.47*ramp(u*1.41))*(1-.76*ramp((u-.66)/.31)),q,
        (_,u)=>ramp(u/.72)**2*ramp((1-u)/.34))
    }
  }
  function grit(from,to,count,pan,gain,f) {
    for(let i=0;i<count;i++) {
      const u=random()**1.55, p=pan+noise()*.32, v=gain*(.3+random())*(1-u*.78)
      const hz=f*(1+.56*noise())
      crack(from+(to-from)*u,p,v,hz,.003+random()*.008)
    }
  }
  // Faint moving air, leather creaks, and a planted boot just before the pull.
  for(const p of [-.67,.67]) {
    hiss(0,3,p,.014,(_,u)=>168+62*sin(5*u+p),.79,t=>.81+.17*sin(3*t+p))
    hiss(0,3,p,.005,631,.74,()=>1)
  }
  whoosh(.008,.48,-.37,.20,335)
  grit(.13,.46,15,-.29,.043,1820)
  slam(.19,-.22,.134,86,.052)
  score({random,noise,mix,hiss,crack,clink,slam,whoosh,grit,mode})
  chamber(L,R)
  write(name,L,R)
}

// Short early stone reflections feed a diffuse, damped eight-line hall.
function chamber(L,R) {
  const a=L.slice(), b=R.slice()
  for(const [delay,amount,reverse] of [[.0163,.136,1],[.0231,-.102,0],[.0393,.096,1],[.0552,.072,0],[.0721,-.053,1]]) {
    for(let j=0, k=frame(delay);k<L.length;j++,k++) {
      L[k]+=amount*(reverse?b[j]:a[j])
      R[k]+=amount*(reverse?a[j]:b[j])
    }
  }
  const lines=[1373,1669,1871,2099,2311,2609,3041,3229].map(n=>channel(n))
  const mem=channel(8), filtered=channel(8)
  for(let j=0;j<L.length;j++) {
    let sum=0
    for(let i=0;i<8;i++) {
      const x=lines[i][j%lines[i].length]
      filtered[i]+=.41*(x-filtered[i])
      mem[i]+=.007*(filtered[i]-mem[i])
      sum+=filtered[i]-.48*mem[i]
    }
    for(let i=0;i<8;i++) {
      const line=lines[i], input=(i%2?a[j]:b[j])*(i&2?1:-1)
      line[j%line.length]=input*.075+.724*(sum*.25-(filtered[i]-.48*mem[i]))
    }
    if(j>=660) {
      L[j]+=filtered[0]+filtered[3]-filtered[4]-filtered[7]
      R[j]+=filtered[1]-filtered[2]-filtered[5]+filtered[6]
    }
  }
}

function write(name,L,R) {
  const output = Buffer.alloc(44+4*length)
  output.write('RIFF',0); output.writeUInt32LE(output.length-8,4)
  output.write('WAVEfmt ',8); output.writeUInt32LE(16,16)
  output.writeUInt16LE(1,20);output.writeUInt16LE(2,22)
  output.writeUInt32LE(rate,24); output.writeUInt32LE(rate*4,28)
  output.writeUInt16LE(4,32); output.writeUInt16LE(16,34)
  output.write('data',36); output.writeUInt32LE(length*4,40)
  let energy=0,peak=0
  for(const x of [L,R]) {
    let dc=0
    for(let i=0;i<length;i++){
      dc+=.004*(x[i]-dc)
      x[i]=tanh(.52*(x[i]-dc))*ramp(i/2200)*ramp((length-1-i)/8700)
      energy+=x[i]*x[i]
      peak=max(peak,Math.abs(x[i]))
    }
  }
  const target={storm:.086,hammer:.097}[name]??.103
  const gain=min(.81/peak,target/sqrt(energy/(2*length)))
  for(let i=0;i<length;i++) {
    output.writeInt16LE(Math.round(L[i]*32767*gain),44+i*4)
    output.writeInt16LE(Math.round(R[i]*32767*gain),46+i*4)
  }
  writeFileSync(new URL(name+'.wav',directory),output)
  console.log(name,'peak',peak*gain,'RMS',gain*sqrt(energy/(2*length)))
}

effect('sword',12,({random,noise,mode,clink,whoosh,slam,grit,hiss,crack})=>{
  // Gauntlet catches, blade whistles past, shell splits, web strands let go.
  clink(.39,-.18,.21,1285,.138)
  whoosh(.34,.79,-.28,.38,355)
  whoosh(.648,1.235,(_,u)=>u*1.38-.76,1.36,715)
  hiss(.805,.412,(_,u)=>u-.55,.25,(_,u)=>2240-1438*u,24,(_,u)=>sin(PI*u)**3)
  slam(1.06,.09,.94,68,.104)
  clink(1.06,.08,.88,1688,.227)
  crack(1.066,.11,1.09,4923,.018)
  grit(1.062,1.35,38,.2,.366,2286)
  for(let i=0;i<7;i++) {
    const t=1.15+random()*.48, pan=.26+noise()*.45, f=1130+1010*random()
    crack(t,pan,.23,f*2,.004)
    mode(t,pan,.112,f*.61,.028,f,.014)
    mode(t+.002,pan,.044,f*1.46,.054,f,.021)
  }
  whoosh(1.27,2.05,.33,.43,456)
  slam(1.92,.34,.64,79,.092)
  slam(2.065,.25,.29,93,.067)
  grit(1.928,2.24,19,.25,.168,2020)
  for(let i=0;i<14;i++) {
    const t=1.95+random()*.65, pan=.33+noise()*.38
    crack(t,pan,.157,947,.009)
    crack(t+.016,pan,.073,3105,.006)
  }
})

effect('hammer',708,({random,noise,mode,clink,whoosh,slam,grit,hiss,crack})=>{
  clink(.29,-.3,.32,611,.104)
  whoosh(.14,.866,-.42,.442,218)
  grit(.39,.74,18,-.3,.084,813)
  whoosh(.595,1.259,(_,u)=>u-.64,1.29,232)
  slam(1.10,.09,1.48,49,.187)
  slam(1.164,.16,.56,52,.22)
  clink(1.105,-.04,1.02,732,.203)
  grit(1.101,1.26,36,.07,.482,2086)
  hiss(1.10,1.61,.14,.73,(_,u)=>141-66*u,1.45,t=>decay(t,.033,.57))
  hiss(1.34,1.56,.16,.34,328,.89,t=>decay(t,.048,.55))
  grit(1.34,2.69,155,.25,.301,1403)
  for(const [at,gain] of [[1.34,.55],[1.537,.68],[1.72,.8],[1.809,.47],[2.045,.64],[2.2,.42],[2.398,.26],[2.615,.18]]){
    const p=.13+.54*noise()
    slam(at,p,gain,61+random()*55,.103)
    grit(at,at+.29,11,p*.83,gain*.422,1687)
  }
  for(let i=0;i<23;i++){
    const t=1.395+random()*.998, p=noise()*.79, f=237+random()*854
    const w=.17+random()*.22
    for(let j=0;j<3;j++) {
      const tt=t+(.094+.044*random())*(1-.47**j)*2
      crack(tt,p,w*.55**j,f*2,.025)
      mode(tt,p,w*.52**j*.38,f,.031,f*.17,.005)
    }
  }
})

effect('bolt',447,({random,noise,mode,clink,whoosh,slam,grit,hiss,crack})=>{
  // Wooden stock, latch and a fast spring twang.
  crack(.358,-.26,.29,775,.014)
  clink(.399,-.28,.42,1140,.064)
  grit(.41,.546,12,-.25,.061,1622)
  crack(.72,-.3,1.12,2795,.008)
  slam(.723,-.23,.66,126,.071)
  clink(.737,-.28,.65,1760,.079)
  for(const [hz,amp] of [[184,.39],[361,.229],[589,.114],[929,.084],[1302,.065]]) {
    mode(.729,-.21,amp,hz,.069,hz*.67,.029)
  }
  crack(.764,-.12,.46,1087,.011)
  whoosh(.683,.939,(_,u)=>u-.55,.98,609)
  whoosh(.804,1.794,(_,u)=>u*1.42-.71,.76,463)
  hiss(.751,.93,(_,u)=>u*1.23-.62,.21,(_,u)=>1052-471*u,26,(_,u)=>sin(PI*u)**1.4)
  hiss(.751,.93,(_,u)=>u*1.21-.59,.114,(_,u)=>2991-2021*u,8,(t,u)=>sin(PI*u)*(.8+.2*sin(t*117)))
  slam(1.68,.22,1.21,63,.13)
  crack(1.68,.18,1.15,2967,.016)
  mode(1.697,.24,.22,471,.059,413,.009)
  grit(1.683,1.93,32,.21,.235,1417)
  for(let i=0;i<13;i++) {
    const t=1.681+.277*random(), f=519+1560*random()
    mode(t,.22+.27*noise(),.182,f,.009,f*.99,.0034)
  }
  hiss(1.705,.62,.28,.334,(_,u)=>619-433*u,10,(t,u)=>decay(t,.018,.196)*(.68+.32*sin(124*t)))
  whoosh(1.967,2.483,.26,.338,219)
  slam(2.38,.23,.72,72,.094)
  grit(2.38,2.757,21,.18,.181,1911)
  slam(2.49,.35,.238,93,.068)
})

effect('storm',3411,({random,noise,mode,clink,whoosh,slam,grit,hiss,crack})=>{
  for(const off of [-1,1]){
    hiss(.058,.989,off*.41,.228,(_,u)=>241+729*u**2,14,(_,u)=>ramp(u)*ramp((1-u)/.112))
    hiss(.036,.98,off*.37,.31,(_,u)=>90+140*u,.79,(t,u)=>ramp(u)*(.77+.23*sin(t*(48+92*t))))
    hiss(1.453,1.426,off*.55,.46,(_,u)=>382+498*u,4.78,(t,u)=>decay(t,.124,.49)*ramp((1-u)/.31))
    hiss(1.46,1.240,off*.58,.126,(_,u)=>1301+1426*u,5.22,(t,u)=>sin(PI*u)**2)
  }
  whoosh(.373,1.186,0,.761,626)
  for(let i=0;i<33;i++){
    const t=.923-.561*random()**2
    crack(t,-.2+noise()*.14,.233,4256,.0042)
  }
  slam(.96,-.11,1.232,51,.183)
  crack(.96,-.08,1.12,3990,.024)
  hiss(.964,.549,(_,u)=>u*.55-.33,.482,811,1.3,(t,u)=>(.55+.29*sin(t*275)+.16*sin(1167*t))*ramp((1-u)/.063))
  hiss(.96,.54,.14,.34,162,1.21,(t,u)=>ramp((1-u)/.05))
  for(let i=0;i<112;i++){
    const t=.959+.513*random(), p=noise()*.517, f=691+random()*4314
    const g=.18+random()*.26
    crack(t,p,g,f,.0032)
    crack(t+.0024,p,.5*g,f*.64,.005)
  }
  for(const [t,p,g] of [[1.072,.14,.52],[1.251,-.2,.619],[1.36,.03,.38],[1.48,.25,.995]]) slam(t,p,g,63,.103)
  whoosh(1.394,2.34,.2,.632,498)
  for(let i=0;i<42;i++) {
    const u=random()**1.43
    const t=1.479+1.2*u
    const hz=1326+(1-u)*921+random()*2918
    const p=noise()*.861
    hiss(t,.165,p,.153*(1-u),hz,38,s=>decay(s,.002,.034))
    mode(t,p,.069*(1-u),hz,.07,90,.003,.003)
  }
})
