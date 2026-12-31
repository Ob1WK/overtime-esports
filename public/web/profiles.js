function pro({cups,clubs,people,route,tools}){
 const {esc,link,player,team,teamLink,playerLink,matchLink,practice,badge,total,add,labels,line,table,metrics,history,result,layout}=tools
 const [path,against]=route.split('~')
 const rating=s=>s.rounds?window.individualRating(s).toFixed(2):'—'
 const getPhoto=p=>p?.picture?`<img src="/picture/${p.id}?v=${p.picture}" alt="">`:''
 const flag=p=>p?.country?`<span title="${esc(p.country)}">${[...p.country].map(c=>String.fromCodePoint(c.charCodeAt(0)+127397)).join('')} ${esc(p.country)} · </span>`:''
 const avatar=(p,name)=>getPhoto(p)||`<span class="initial">${esc(name.slice(0,2).toUpperCase())}</span>`
 const tag=(v)=>`<span class="pro-tag">${esc(v)}</span>`
 const form=games=>games.slice(0,5).reverse().map(x=>`<span class="form-${x.g.winner===x.n?'win':'loss'}">${x.g.winner===x.n?'V':'D'}</span>`).join('')
 function hero(kind,title,picture,caption,bio,score,unit,extra='',banner=''){
   return `<a class="pro-return" href="/${kind}">← ${kind==='jugadores'?'Jugadores':'Equipos'}</a><div class="pro-hero">${banner?`<img class="pro-cover" alt="" src="/media/${banner}">`:''}<div class="pro-avatar">${picture}</div><div class="pro-name"><small>${caption}</small><h1>${esc(title)}</h1><p>${esc(bio)}</p><div class="pro-tags">${extra}</div></div><div class="pro-rating"><small>${unit}</small><b>${esc(score)}</b></div></div>`
 }
 const names=new Map(people.map(p=>[p.id,{path:'perfil/0/'+p.id,name:p.nick,p}]))
 for(const o of cups)for(const [n,t] of o.teams.entries())t.players.forEach((name,k)=>{
   const key=t.ids?.[k]||player(o,n,k)
   if(!names.has(key))names.set(key,{name,path:player(o,n,k)})
 })
 function directory(){
   return `<section class="directory"><h2>Buscar jugador</h2><input type="search" aria-label="Buscar jugador" placeholder="Nickname o equipo" data-search-player><div>${[...names.values()].map(x=>{
     const club=clubs.find(t=>t.members.includes(x.p?.id))
     return `<a href="/jugadores#${x.path}">${avatar(x.p,x.name)}<span>${esc(x.name)}<small>${club?esc(club.name):x.p?'Agente libre':'Plantel de torneo'}</small></span></a>`
   }).join('')||'<p>Aún no hay jugadores registrados.</p>'}</div></section>`
 }
 if(route==='directory')return directory()
 function aggregate(hash){
   const [kind,id,a,b]=hash.split('/')
   const who=kind==='perfil'&&people.find(p=>p.id===a)
   const club=who&&clubs.find(t=>t.members.includes(a))
   const stats=total(),games=[],titles=[],played=new Set()
   let name=who?.nick,teamName=club?link('/equipos#club/'+club.id,club.name,club):'',demo=false
   for(const o of cups)for(const [n,t] of o.teams.entries()){
     const k=kind==='perfil'?t.ids?.indexOf(a):kind==='jugadores'&&o.id===+id&&n===+a?+b:-1
     if(!Number.isInteger(k)||!t.players[k])continue
     name??=t.players[k]
     if(!who&&!teamName)teamName=teamLink(o,n)
     if(practice(o))demo=true
     if(o.champ===n)titles.push(o)
     played.add(o.id)
     for(const g of history(o,n)){
       const s=total(),raw=g.stats?.[g.pair.indexOf(n)*5+k]
       add(s,raw,g);add(stats,raw,g)
       games.push({o,g,n,s,raw})
     }
   }
   games.sort((a,b)=>b.g.closed-a.g.closed)
   return {who,club,stats,games,titles,name,teamName,demo,played}
 }
 const honors=titles=>titles.length?'<h2>Palmarés</h2><div class="trophies">'+titles.map(o=>`<a href="/torneos#copa/${o.id}">★ ${esc(o.name)} · ${esc(o.date.slice(0,4))}</a>`).join('')+'</div>':''
 const maps=(games,individual)=>{
   const list=new Map()
   for(const {g,n,raw} of games){
     const entry=m=>{if(!list.has(m))list.set(m,{played:0,wins:0,veto:0,s:total()});return list.get(m)}
     const row=entry(g.map)
     row.played++;row.wins+=Number(g.winner===n)
     add(row.s,raw,g)
     if(!individual)g.bans.forEach((m,i)=>{if(g.pair[i%2]===n)entry(m).veto++})
   }
   return '<h2>Rendimiento por mapa</h2>'+table(['Mapa','PJ','Victorias','Efectividad',...(individual?['ADR','Rating']:['Vetos'])],[...list].sort((a,b)=>b[1].played-a[1].played||b[1].veto-a[1].veto).map(([map,x])=>[esc(map),x.played,x.wins,x.played?Math.round(x.wins/x.played*100)+'%':'—',...(individual?[line(x.s)[7],rating(x.s)]:[x.veto])]))
 }
 if(['perfil','jugadores'].includes(path.split('/')[0])){
   const p=aggregate(path)
   if(!p.name)return layout('<h2>Jugador no disponible</h2>'+link('/jugadores','Ver jugadores'))
   const {who,stats,games,titles,name}=p
   const rated=games.filter(x=>x.s.rounds)
   const series=rated.slice(0,12).reverse()
   const best=[...rated].sort((a,b)=>rating(b.s)-rating(a.s))[0]
   const points=series.map(({s},i)=>[series.length===1?250:10+480*i/(series.length-1),110-rating(s)])
   const achievements=[titles.length?'★ Campeón':null,stats.mvp>=5?'5 MVP de ronda':null,stats.kills>=50?'50 bajas':null,rated.some(x=>x.s.damage/x.s.rounds>=100)?'100 ADR en un mapa':null].filter(Boolean)
   const medals=achievements.length?'<h2>Distinciones</h2><div class="pro-tags">'+achievements.map(tag).join('')+'</div>':''
   const chart=series.length?`<div class="trend"><div><small>Rating · ${series.length===1?"última partida":"últimas "+series.length+" partidas"}</small><svg viewBox="0 0 500 120" role="img" aria-label="Rating cronológico ${series.map(x=>rating(x.s)).join(', ')}"><path d="M0 10H500 M0 60H500 M0 110H500" stroke="#35363b"/><polyline fill="none" stroke="#ff722f" stroke-width="3" points="${points.join(' ')}"/>${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="5" fill="#ff975c"><title>${esc(series[i].g.map)} · ${rating(series[i].s)}</title></circle>`).join('')}</svg><small>Más antigua → Más reciente</small></div><div><small>Mejor actuación</small><b>${rating(best.s)}</b>${matchLink(best.o,best.g)} · ${best.s.kills} bajas</div></div>`:'<p>El gráfico se habilita cuando se cargan estadísticas individuales.</p>'
   const other=against&&aggregate(against)
   const compare=`<h2>Comparar jugadores</h2><select aria-label="Elegí otro jugador" data-compare="${esc(path)}"><option value="">Seleccioná un rival</option>${[...names.values()].filter(x=>x.p?x.p.id!==who?.id:x.path!==path).map(x=>`<option value="${esc(x.path)}" ${against===x.path?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`+(other?.name?table(['Jugador',...labels],[[esc(name),...line(stats)],[esc(other.name),...line(other.stats)]]):'')
   const past=who?.history?.length?'<h2>Trayectoria</h2>'+table(['Equipo','Desde','Hasta'],who.history.map(h=>[esc(h.name),new Date(h.since).toLocaleDateString('es-AR'),h.until?new Date(h.until).toLocaleDateString('es-AR'):'Actual'])):''
   return layout(hero('jugadores',name,avatar(who,name),flag(who)+(p.teamName||'Agente libre'),who?.bio||'',rating(stats),'Rating / 100',tag(games.length+(games.length===1?' partida':' partidas'))+tag(titles.length+(titles.length===1?' título':' títulos'))+form(games)+(p.demo?tag('Práctica · simulación'):''))+
     metrics([['Victorias',games.filter(x=>x.g.winner===x.n).length],...line(stats).slice(1).map((v,i)=>[labels[i+1],v])])+chart+medals+honors(titles)+maps(games,true)+compare+past+
     '<h2>Partida por partida</h2>'+table(['Equipo','Mapa','Rival','Resultado','Marcador',...labels],games.map(({o,g,n,s})=>[teamLink(o,n),...result(o,g,n),...line(s)])))
 }
 return function teamProfile(t,teams){
   const {club,games,entries}=t
   const titles=entries.filter(({o,n})=>o.champ===n).map(x=>x.o)
   const peers=[...teams.values()].filter(v=>!!v.demo===!!t.demo)
   const pos=1+peers.filter(v=>v.points>t.points).length
   const opp=new Map()
   for(const {o,g,n} of games){
     const rival=g.pair.find(x=>x!==n),key=team(o,rival)
     if(!opp.has(key))opp.set(key,{label:teamLink(o,rival),wins:0,games:0})
     const r=opp.get(key);r.games++;r.wins+=Number(g.winner===n)
   }
   const current=club?club.members.map(id=>({id,p:people.find(x=>x.id===id),role:club.captain===id?'Capitán':club.bench.includes(id)?'Suplente':'Titular'})):[]
   const roster=current.length?current.map(({id,p,role})=>`<a href="/jugadores#perfil/0/${id}">${avatar(p,p.nick)}<strong>${esc(p.nick)}</strong><small>${role}</small></a>`).join(''):entries.slice(0,1).map(({o,n})=>o.teams[n].players.map((p,k)=>`<a href="/jugadores#${player(o,n,k)}">${avatar(null,p)}<strong>${esc(p)}</strong><small>${k?'Titular':'Capitán'}</small></a>`).join('')).join('')
   const historyRows=club?people.flatMap(p=>p.history.filter(h=>h.name===club.name).map(h=>[link('/jugadores#perfil/0/'+p.id,p.nick),new Date(h.since).toLocaleDateString('es-AR'),h.until?new Date(h.until).toLocaleDateString('es-AR'):'Actual'])):[]
   return {hero:hero('equipos',t.name,window.teamLogo(club)||avatar(null,t.name),esc(club?.tag||'Counter-Strike 2'),'',games.length?'#'+pos:'—','Ranking',tag(t.points+' puntos')+form(games)+(t.demo?tag('Práctica · simulación'):''),club?.banner)+
      '<h2>Plantel</h2><div class="lineup-cards">'+roster+'</div>',more:honors(titles)+
      '<p>Premios ganados · $'+titles.reduce((s,o)=>s+o.prize,0).toLocaleString('es-AR')+' ARS según el premio anunciado en cada copa.</p>'+maps(games,false)+
      '<h2>Enfrentamientos directos</h2>'+table(['Rival','PJ','Victorias','Derrotas'],[...opp.values()].map(r=>[r.label,r.games,r.wins,r.games-r.wins]))+(historyRows.length?'<h2>Historial del plantel</h2>'+table(['Jugador','Alta','Baja'],historyRows):'')}
 }
}
document.addEventListener('change',e=>{
  if(e.target.dataset.compare)location.hash=e.target.dataset.compare+(e.target.value?'~'+e.target.value:'')
})
document.addEventListener('input',e=>{
  if(!e.target.matches('[data-search-player]'))return
  const value=e.target.value.trim().toLowerCase()
  for(const el of document.querySelectorAll('.directory a'))el.hidden=!el.textContent.toLowerCase().includes(value)
})


function cupImage(id){
  const cover=document.querySelector('meta[name="cup-cover"][data-id="'+Number(id)+'"]')
  return cover?'<img class="cup-cover" alt="" src="'+cover.content+'">':''
}
function extraContent(data){
  const directory=document.getElementById('directory')
  if(directory){
    const html=publicRecords(data,'directory')
    if(directory.snapshot!==html){
      directory.innerHTML=html
      directory.snapshot=html
    }
  }
  const recent=document.getElementById('latest-results')
  if(!recent)return
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const logo=t=>window.teamLogo(data.clubs.find(x=>x.id===t.club))+esc(t.name)
  const featured=document.querySelector('#featured-cup')
  const cup=data.cups.find(o=>o.id===Number(featured?.dataset.cup))
  if(cup){
    const text='<a href="/torneos#copa/'+cup.id+'"><strong>'+esc(cup.name)+'</strong> · $'+cup.prize.toLocaleString('es-AR')+' ARS · '+esc(cup.date.replace('T',' · '))+' ART ↗</a>'
    if(featured.snapshot!==text){featured.innerHTML=text;featured.snapshot=text}
  }else if(featured){featured.replaceChildren();featured.snapshot=null}
  const now=document.querySelector('#matches-now')
  if(now){
    const text=data.cups.flatMap(o=>o.games.filter(g=>!g.score&&g.pair.every(n=>o.teams[n])).map(g=>'<a href="/torneos#copa/'+o.id+'"><b>'+(g.paused?'Pausa':g.map?esc(g.map):'Veto')+'</b> '+logo(o.teams[g.pair[0]])+' vs. '+logo(o.teams[g.pair[1]])+(o.practice?' · Práctica':'')+'</a>')).join('')
    if(now.snapshot!==text){now.innerHTML=text;now.snapshot=text}
  }
  const results=[],teams=new Map()
  for(const cup of data.cups){
    cup.teams.forEach((t,n)=>{
      const key=t.club?'club/'+t.club:'plantel/'+cup.id+'/'+n
      const r=teams.get(key)||{name:logo(t),key,points:0,demo:cup.practice}
      r.points+=cup.games.filter(g=>g.score&&g.winner===n).length*10+(cup.champ===n?20:0)
      teams.set(key,r)
    })
    cup.games.forEach((g,i)=>{
      if(!g.score)return
      const [a,b]=g.pair.map(n=>cup.teams[n])
      results.push({time:g.closed,html:'<a href="/torneos#partida/'+cup.id+'/'+i+'">'+mapPhoto(g.map)+'<span>'+logo(a)+'</span><b>'+g.score.join(' : ')+'</b><span>'+logo(b)+'</span><small>'+esc(g.map)+(cup.practice?' · Práctica':'')+'</small></a>'})
    })
  }
  const matches=results.sort((a,b)=>b.time-a.time).slice(0,5).map(r=>r.html).join('')||'<p>Los resultados aparecerán al terminar las primeras partidas.</p>'
  if(recent.snapshot!==matches){recent.innerHTML=matches;recent.snapshot=matches}
  const top=document.getElementById('top-clubs')
  const list=[...teams.values()].filter(t=>t.points).sort((a,b)=>Number(!!a.demo)-Number(!!b.demo)||b.points-a.points)
  const html=list.slice(0,5).map(t=>'<a href="/equipos#'+t.key+'"><span>'+t.name+(t.demo?' · Práctica':'')+'</span><b>'+t.points+' pts</b></a>').join('')||'<p>Los equipos suman puntos por victorias y títulos.</p>'
  if(top.snapshot!==html){top.innerHTML=html;top.snapshot=html}
}

function applyCaptions(){
  const tags=document.querySelectorAll('meta[name=caption]')
  if(!tags.length)return
  const fields=document.querySelectorAll('.records h2,.page-hero h1,.page-hero p,.page-hero .eyebrow,.weekly h2,.weekly p,.weekly>a:last-child,.directory h2,.ot-columns p')
  for(const el of fields){
    if(el.childElementCount)continue
    const tag=[...tags].find(t=>t.dataset.original===el.textContent)
    if(tag)el.textContent=tag.content
  }
}
