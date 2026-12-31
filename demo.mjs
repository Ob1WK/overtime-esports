import {apply,practice} from './engine.mjs'
// Ephemeral data, never saved to the competition tables.
export function example(){
 const c=practice()
 c.name='Copa de exhibición · Práctica'
 return completePractice(c)
}
export function completePractice(c){
 if(!c.practice||c.teams.length!==8||c.teams.some(t=>t.ids||t.club)||c.games.some(g=>g.stats||g.score||g.reports||g.paused||g.address))throw Error('Solo para prácticas sin resultados ni cuentas reales')
 const names='nexo bruma titan filo sora delta nori aster ryko vega lume nikoX ulmo brix axel rioN prisma dune mavi lynx trebol lava frost alma fuego koda onyx arce tempo zeta koma mora norte coral tuco lino zenit numa rayo tino'.split(' ')
 c.teams.forEach((t,i)=>{t.players=names.slice(i*5,i*5+5)})
 c.date=new Date(Date.now()-10800000).toISOString().slice(0,16)
 if(!c.games.length)apply(c,{action:'start'},'admin')
  let seed=20261230
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const skill=c.teams.map(()=>Array.from({length:5},()=>.6+rand()*.85))
 const pick=w=>{let n=rand()*w.reduce((a,b)=>a+b,0);return w.findIndex(x=>(n-=x)<0)}
 c.games.forEach((g,game)=>{
  const run=(action,p)=>apply(c,{action,game,...p},'admin')
  if(g.presence?.includes(false))run('present')
  const left=c.maps.filter(m=>!g.bans.includes(m))
  const selected=left[(game+2)%left.length]
  for(const map of left)if(map!==selected)run('ban',{map})
  if(c.side&&!g.side)run('side',{side:'CT'})
  const score=[13,5+game]
  if(game%3===1)score.reverse()
  run('score',{a:score[0],b:score[1]})
  g.closed=Date.now()-(6-game)*60000
  g.source='Simulación'
  const rows=Array.from({length:10},()=>({kills:0,deaths:0,damage:0,hs:0,mvp:0,kast:0,clutches:0,multi:0,opening:0}))
  const skills=g.pair.flatMap(n=>skill[n])
  const choose=list=>list[pick(list.map(i=>skills[i]))]
  for(let win=0;win<2;win++)for(let i=0;i<score[win];i++){
    const alive=[[0,1,2,3,4],[5,6,7,8,9]],kills=Array(10).fill(0),impact=new Set()
    let previous,clutch
    while(alive[1-win].length){
      if(alive[win].length===1)clutch=alive[win][0]
      const side=alive[win].length===1||rand()<.63?win:1-win
      const n=choose(alive[side]),targets=alive[1-side],v=targets.splice(Math.floor(rand()*targets.length),1)[0]
      if(!previous)rows[n].opening++
      else if(previous.n===v&&rand()<.65)impact.add(previous.v)
      previous={n,v}
      const helpers=alive[side].filter(x=>x!==n)
      const assist=helpers.length&&rand()<.36?choose(helpers):null
      if(assist!=null){rows[assist].damage+=45;impact.add(assist)}
      rows[n].damage+=assist==null?100:55
      rows[n].kills++;kills[n]++;rows[v].deaths++;impact.add(n)
      if(rand()<.46)rows[n].hs++
    }
    if(clutch!=null)rows[clutch].clutches++
    alive[win].forEach(n=>impact.add(n))
    impact.forEach(n=>rows[n].kast++)
    kills.forEach((k,n)=>{if(k>=2)rows[n].multi++})
    const offset=win*5,top=Math.max(...kills.slice(offset,offset+5))
    rows[kills.indexOf(top,offset)].mvp++
  }
  apply(c,{action:'stats',game,rows},'admin')
  g.statsSource='Simulación · práctica'
  c.version++
 })
 return c
}
