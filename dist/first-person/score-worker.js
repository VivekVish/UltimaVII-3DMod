import {instrumentBank,renderScore} from './orchestra.js'

let bank
self.onmessage=({data})=>{
  const {id,bytes,score,name,loop}=data
  try{
    if(bytes){
      bank=instrumentBank(bytes)
      self.postMessage({id})
      return
    }
    const channels=renderScore(bank,score,name,loop)
    self.postMessage({id,channels},channels.map(channel=>channel.buffer))
  }catch(error){
    self.postMessage({id,error:error.message})
  }
}
