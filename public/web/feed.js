// Totales ponderados por rondas. El resultado del equipo no interviene.
window.individualRating=function({rounds,kills,deaths,damage,mvp}){
  if(!rounds)return null
  const unit=x=>Math.min(1,Math.max(0,x))
  return Math.round(100*(35*unit(kills/rounds)+35*unit(damage/(120*rounds))+
    20*unit(1-deaths/rounds)+10*unit(mvp/(0.2*rounds))))/100
}
window.weeklyBoard=function(cups,limit=Infinity,now=Date.now(),selected=''){
  const day=new Date(now-10800000)
  day.setUTCHours(0,0,0,0)
  day.setUTCDate(day.getUTCDate()-(day.getUTCDay()+6)%7)
  const start=day.getTime()+10800000
  const ranks=[new Map(),new Map()]
  for(const cup of cups){
    const practice=cup.practice||cup.log?.some(e=>e.label==='Práctica creada con pagos ficticios')
    const table=ranks[practice?1:0]
    for(const game of cup.games){
      if(!game.score||!(game.closed>=start&&game.closed<=now))continue
      for(const side of game.pair){
        const team=cup.teams[side]
        team.players.forEach((name,k)=>{
          const id=team.ids?.[k]
          const key=id||cup.id+'-'+side+'-'+k
          const path=id?'perfil/'+cup.id+'/'+encodeURIComponent(id):'jugadores/'+cup.id+'/'+side+'/'+k
          const row=table.get(key)||{name,team:team.name,path,games:0,mvp:0,kills:0,deaths:0,rounds:0,damage:0}
          const stats=game.stats?.[game.pair.indexOf(side)*5+k]
          if(!stats)return
          row.games++
          row.rounds+=game.score[0]+game.score[1]
          for(const key of ['kills','deaths','damage','mvp'])row[key]+=stats[key]
          row.points=window.individualRating(row)
          table.set(key,row)
        })
      }
    }
  }
  const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const label=d=>new Date(d).toISOString().slice(5,10).split('-').reverse().join('/')
  let html='<div class="weekly"><small>CS2 · '+label(start)+' – '+label(start+6*86400000)+' · ART</small><h2>Jugadores de la semana</h2>'
  for(const [i,table] of ranks.entries()){
    if(!table.size||(i&&limit!==Infinity&&ranks[0].size))continue
    if(i)html+='<small>Práctica · fuera del ranking oficial</small>'
    const list=[...table.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name))
    let place=1
    list.slice(0,limit).forEach((r,k)=>{
      const prev=list[k-1]
      if(prev&&prev.points!==r.points)place=k+1
      html+='<a href="/jugadores#'+r.path+'"><em>'+String(place).padStart(2,'0')+'</em><span>'+safe(r.name)+'<small>'+safe(r.team)+' · '+r.games+' PJ · '+(r.damage/r.rounds).toFixed(1)+' ADR</small></span><b>'+r.points.toFixed(2)+' / 100</b></a>'
      if(limit===Infinity && selected==='#'+r.path){
        html+='<section class="player-summary"><a href="/jugadores">← Cerrar ficha</a><h3>'+safe(r.name)+'</h3><p>'+safe(r.team)+' · '+r.rounds+' rondas</p><div>'+
          [['Bajas',r.kills],['Muertes',r.deaths],['Daño por ronda',(r.damage/r.rounds).toFixed(1)],['MVP',r.mvp]].map(([label,value])=>'<span><small>'+label+'</small><b>'+value+'</b></span>').join('')+'</div></section>'
      }
    })
  }
  if(!ranks.some(t=>t.size))html+='<p>Todavía no hay estadísticas individuales esta semana.</p>'
  return html+(limit===Infinity?'<p>Rating por ronda sobre 100. Bajas (35), daño (35), supervivencia (20) y MVP (10). Los máximos se alcanzan con 1 baja, 120 de daño, 100 % de supervivencia y 1 MVP cada 5 rondas. Se reinicia el lunes a las 00:00 de Argentina.</p>':'<a href="/jugadores">Ver ranking completo →</a>')+'</div>'
}

;(()=>{
if(!document.querySelector(".nav"))return
const nav=document.querySelector('.nav')
const toggle=document.querySelector('.menu-button')
toggle.addEventListener('click',()=>{
  toggle.setAttribute('aria-expanded',nav.classList.toggle('is-open'))
})
if(location.pathname==='/' && location.hash && !document.getElementById(location.hash.slice(1))){
  location.replace('/panel'+location.hash)
}
function card(cup,champion,clubs){
  const item=document.createElement('a')
  const team=cup.teams[cup.champ]
  item.href=!champion?'/panel#copa/'+cup.id:team.club&&clubs.some(t=>t.id===team.club)?'/panel#club/'+cup.id+'/'+team.club:'/panel#plantel/'+cup.id+'/'+cup.champ
  item.className='competition'
  const date=cup.date.slice(0,10).split('-').reverse().join('/')
  const status=cup.champ!==null?'Finalizado':cup.games.length?'En juego':'Inscripción'
  const title=champion?cup.teams[cup.champ].name:cup.name
  const details=champion?cup.name:cup.teams.length+' / '+cup.size+' equipos · $'+cup.prize.toLocaleString('es-AR')+' en premios'
  for(const [tag,text] of [['small',champion?'Campeón · CS2':status+' · CS2'],['h3',title],['p',details],['strong',date+' · '+cup.date.slice(11,16)+' ART ↗']]){
    const el=document.createElement(tag)
    el.textContent=text
    item.append(el)
  }
  return item
}
const feeds=[...document.querySelectorAll('[data-feed]')].map(el=>({
  el,empty:el.cloneNode(true),previous:null
}))
let pending=false
async function update(){
  if(pending || document.hidden)return
  pending=true
  try{
    const response=await fetch('/api',{cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(!response.ok)throw Error('API')
    const {cups,clubs=[]}=await response.json()
    const board=document.getElementById('weekly')
    if(board){
      const content=window.weeklyBoard(cups,board.dataset.full?Infinity:5,Date.now(),location.hash)
      if(board.dataset.snapshot!==content){
        board.innerHTML=content;board.dataset.snapshot=content
        board.querySelector('.player-summary')?.scrollIntoView({block:'center'})
      }
    }
    const active=cups.filter(c=>c.champ===null).sort((a,b)=>a.date.localeCompare(b.date))
    const past=cups.filter(c=>c.champ!==null).sort((a,b)=>b.date.localeCompare(a.date))
    const winners=past.filter(c=>c.teams[c.champ]).sort((a,b)=>(b.games.at(-1)?.closed||0)-(a.games.at(-1)?.closed||0))
    for(const feed of feeds){
      const {el,empty}=feed
      const key=el.dataset.feed
      const list={active,past,winners}[key]
      const shown=document.querySelector('.hero-section')?list.slice(0,4):list
      const nodes=shown.map(c=>card(c,key==='winners',clubs))
      const signature=nodes.map(n=>n.outerHTML).join('')
      if(signature===feed.previous)continue
      el.className=nodes.length?'competition-list':empty.className
      el.replaceChildren(...(nodes.length?nodes:empty.cloneNode(true).childNodes))
      feed.previous=signature
    }
  }catch{
    const board=document.getElementById('weekly')
    if(board&&!board.dataset.snapshot)board.textContent='No se pudo cargar el ranking. Reintentando…'
    for(const {el,previous} of feeds){
      if(previous===null)el.textContent='No se pudieron cargar los datos. Reintentando…'
    }
  }finally{pending=false}
}
if(feeds.length||document.getElementById('weekly')){
  window.addEventListener('hashchange',update)
  update()
  setInterval(update,5000)
  document.addEventListener('visibilitychange',update)
  window.addEventListener('focus',update)
}

})()
