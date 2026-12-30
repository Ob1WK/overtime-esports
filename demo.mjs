import {apply,practice} from './engine.mjs'
// Ephemeral data, never saved to the competition tables.
export function example(){
 const c=practice()
 c.name='Copa de exhibición · Práctica'
 const names='nexo bruma titan filo sora delta nori aster ryko vega lume nikoX ulmo brix axel rioN prisma dune mavi lynx trebol lava frost alma fuego koda onyx arce tempo zeta koma mora norte coral tuco lino zenit numa rayo tino'.split(' ')
 c.teams.forEach((t,i)=>{t.players=names.slice(i*5,i*5+5)})
 c.date=new Date(Date.now()-10800000).toISOString().slice(0,16)
 apply(c,{action:'start'},'admin')
  let seed=20261230
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const skill=c.teams.map(()=>Array.from({length:5},()=>.6+rand()*.85))
 const pick=w=>{let n=rand()*w.reduce((a,b)=>a+b,0);return w.findIndex(x=>(n-=x)<0)}
 c.games.forEach((g,game)=>{
  const run=(action,p)=>apply(c,{action,game,...p},'admin')
  for(const map of c.maps.filter((m,i)=>i!==game%7))run('ban',{map})
  run('side',{side:'CT'})
  run('score',{a:13,b:5+game})
  const rows=Array.from({length:10},()=>({kills:0,deaths:0,damage:0,hs:0,mvp:0}))
  for(let win=0;win<2;win++)for(let i=0;i<g.score[win];i++){
    const impact=Array(10).fill(.05)
    for(let j=0;j<2;j++){
      const alive=[0,1,2,3,4],kills=win===j?(rand()<.83?5:3+Math.floor(rand()*2)):Math.floor(rand()*5)
      for(let k=0;k<kills;k++){
        const n=5*j+pick(skill[g.pair[j]]),victim=5*(1-j)+alive.splice(Math.floor(rand()*alive.length),1)[0]
        rows[n].kills++;rows[victim].deaths++;impact[n]++
        if(rand()<.46)rows[n].hs++
        const assist=Math.floor(rand()*45)
        rows[n].damage+=100-assist;rows[j*5+Math.floor(rand()*5)].damage+=assist
      }
      for(const k of alive)rows[j*5+Math.floor(rand()*5)].damage+=Math.floor(rand()*50)
    }
    rows[win*5+pick(impact.slice(win*5,win*5+5))].mvp++
  }
  apply(c,{action:'stats',game,rows},'admin')
  g.statsSource='Simulación · práctica'
  c.version++
 })
 return c
}
