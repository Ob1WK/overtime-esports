// Presentación común para el catálogo y la ficha pública.
function cupInfo(o){
  const done=o.champ!=null,playing=!done&&o.games.length>0,free=o.size-o.teams.length
  const wait=!done&&!playing&&!free&&(o.waitCount||0)<o.size
  const status=done?'Finalizado':playing?'En juego':free?'Inscripción abierta':'Cupo completo'
  const cta=done?'Ver resultados':playing?'Ver partidas':free?'Inscribir equipo':wait?'Lista de espera':'Ver copa'
  const money=n=>'$'+n.toLocaleString('es-AR')
  const date=o.date.slice(0,10).split('-').reverse().join('/')+' · '+o.date.slice(11,16)+' ART'
  const maps=o.maps||[]
  const photo=cupImage(o.id)||mapPhoto(maps[(o.id-1)%maps.length])||mapPhoto('Mirage')
  const label='<span class="cup-state '+(done||playing||!free?'neutral':'')+'">'+status+'</span>'
  const seats='<div class="cup-seats"><span>'+o.teams.length+' / '+o.size+' equipos</span><progress aria-label="Equipos inscriptos" max="'+o.size+'" value="'+o.teams.length+'"></progress></div>'
  return {done,playing,free,wait,cta,photo,label,seats,date,prize:money(o.prize),fee:o.fee?money(o.fee):'Gratis'}
}
function cupTile(o,clubs){
  const x=cupInfo(o),a=document.createElement('a')
  a.className='cup-tile'
  a.href='/torneos#copa/'+o.id
  a.innerHTML='<div class="cup-art">'+x.photo+x.label+'<span class="cup-mode">CS2 &nbsp; / &nbsp; 5v5 · BO1'+(o.practice?' · Práctica':'')+'</span><h2></h2></div>'+
    '<div class="cup-body"><div class="cup-date">'+x.date+'</div><div class="cup-numbers"><div>Premio<b>'+x.prize+'</b></div><div>Por equipo<b>'+x.fee+'</b></div></div>'+
    x.seats+'<div class="cup-go">'+(x.done?'Ver resultados':x.playing?'Ver partidas':x.wait?'Ver lista de espera':'Ver torneo')+'<span aria-hidden="true">→</span></div></div>'
  a.querySelector('h2').textContent=o.name
  if(x.done&&o.teams[o.champ]){
    const team=o.teams[o.champ],winner=document.createElement('div')
    winner.className='tile-winner'
    winner.innerHTML='Campeón · '+window.teamLogo(clubs.find(t=>t.id===team.club))
    winner.append(team.name)
    a.querySelector('.cup-date').after(winner)
  }
  return a
}
function mapPhoto(name){
 const key=String(name).toLowerCase().replace(/^de_/,'').replace(/\s/g,'').replace(/^dustii$/,'dust2')
 if(!['mirage','inferno','ancient','nuke','anubis','dust2','train','cache','cobblestone'].includes(key))return ''
 return '<img class="mapShot" alt="" loading="lazy" src="/maps/'+key+(key==='train'?'.jpg':'.webp')+'">'
}
// Public competition records. Never render contact information or private match messages.
function publicRecords({cups,clubs,people},route){
  const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const link=(url,label,club)=>'<a href="'+esc(url)+'">'+window.teamLogo(club)+esc(label)+'</a>'
  const player=(o,n,k)=>o.teams[n].ids?.[k]?'perfil/'+o.id+'/'+o.teams[n].ids[k]:'jugadores/'+o.id+'/'+n+'/'+k
  const team=(o,n)=>o.teams[n].club?'club/'+o.teams[n].club:'plantel/'+o.id+'/'+n
  const teamLink=(o,n)=>link('/equipos#'+team(o,n),o.teams[n].name,clubs.find(t=>t.id===o.teams[n].club))
  const playerLink=(o,n,k)=>link('/jugadores#'+player(o,n,k),o.teams[n].players[k])
  const matchLink=(o,g)=>link('/partidas#partida/'+o.id+'/'+o.games.indexOf(g),g.map||'Partida')
  const practice=o=>o.practice||o.log?.some(e=>e.label==='Práctica creada con pagos ficticios')
  const badge=o=>practice(o)?'<small class="demo">Práctica · datos simulados</small>':''
  const total=()=>({rounds:0,kills:0,deaths:0,hs:0,damage:0,mvp:0,kast:0,multi:0,opening:0,clutches:0})
  const add=(a,s,g)=>{if(s)for(const key of Object.keys(a))a[key]=s[key]==null&&key!=='rounds'||a[key]===null?null:a[key]+(key==='rounds'?g.score[0]+g.score[1]:s[key])}
  const fmt=x=>x.toFixed(2)
  const labels=['Rating','Bajas','Muertes','K/D','HS','HS %','Daño','ADR','MVP','Rondas','KAST','2K+','Aperturas','Clutches']
  const line=s=>s.rounds?[fmt(window.individualRating(s)),s.kills,s.deaths,s.deaths?fmt(s.kills/s.deaths):'—',s.hs,s.kills?Math.round(100*s.hs/s.kills)+'%':'—',s.damage,(s.damage/s.rounds).toFixed(1),s.mvp,s.rounds,s.kast==null?'—':(100*s.kast/s.rounds).toFixed(1)+'%',s.multi??'—',s.opening??'—',s.clutches??'—']:labels.map(()=>'—')
  const table=(heads,rows)=>rows.length?'<div class="stats-scroll"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p>Sin resultados por ahora.</p>'
  const metrics=entries=>'<div class="statgrid">'+entries.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>'
  const history=(o,n)=>o.games.filter(g=>g.score&&g.pair.includes(n))
  const result=(o,g,n)=>[matchLink(o,g),teamLink(o,g.pair.find(x=>x!==n)),g.winner===n?'Victoria':'Derrota',g.pair[0]===n?g.score.join(' – '):[...g.score].reverse().join(' – ')]
  const [kind,id,a,b]=route.split('/')
  const cup=cups.find(o=>o.id===Number(id))
  const header=(type,title,back,label,club)=>'<div class="page-hero">'+link(back,'← '+label)+'<h1>'+window.teamLogo(club)+esc(title)+'</h1><p>'+esc(type)+'</p></div>'
  const layout=body=>'<section class="records">'+body+'</section>'
  const scores=(o,g)=>g.pair.map((n,j)=>'<h2>'+teamLink(o,n)+'</h2>'+table(['Jugador',...labels],o.teams[n].players.map((p,k)=>{
    const s=total();add(s,g.stats?.[j*5+k],g)
    return [playerLink(o,n,k),...line(s)]
  }))).join('')
  const page=typeof location==='undefined'?'':location.pathname?.split('/')[1]
  const games=cups.flatMap(o=>o.games.flatMap((g,i)=>g.pair.every(n=>n!=null)?[{o,g,i}]:[])).sort((x,y)=>(y.g.closed||0)-(x.g.closed||0))
  const board=(o,g)=>'<div class="duel">'+teamLink(o,g.pair[0])+'<strong>'+(g.score?.join(' : ')||'VS')+'</strong>'+teamLink(o,g.pair[1])+'</div>'
  const phase=g=>g.score?'Finalizada':g.paused?'Pausada':g.disputed?'En revisión':g.live?'En vivo':g.map?'En sala':'Preparación'

  const cover=(o,g,i)=>'<a class="mapCover" href="/partidas#partida/'+o.id+'/'+i+'">'+mapPhoto(g.map)+'<span class="stage">'+(i===o.games.length-1?'Final':i>=o.games.length-3?'Semifinal':'Partida '+(i+1))+' · BO1</span><span class="matchState">'+phase(g)+'</span><b>'+esc(g.map||'Mapa por definir')+'</b></a>'
  const card=({o,g,i})=>'<article class="meeting matchCard">'+cover(o,g,i)+board(o,g)+'<div class="matchMeta">'+link('/torneos#copa/'+o.id,o.name)+link('/partidas#partida/'+o.id+'/'+i,'Ver partida →')+'</div>'+badge(o)+'</article>'
  const rank=(items)=>{
    const list=new Map()
    for(const {o,g} of items)if(g.score&&g.stats)g.pair.forEach((n,j)=>o.teams[n].players.forEach((name,k)=>{
      const key=o.teams[n].ids?.[k]||player(o,n,k)
      if(!list.has(key))list.set(key,{o,n,k,s:total()})
      add(list.get(key).s,g.stats[j*5+k],g)
    }))
    return [...list.values()].sort((x,y)=>window.individualRating(y.s)-window.individualRating(x.s)||y.s.rounds-x.s.rounds)
  }
  const star=({o,n,k,s})=>'<div class="star">'+playerLink(o,n,k)+'<strong>'+line(s)[0]+'</strong><small>'+teamLink(o,n)+'</small></div>'
  const crown=o=>rank(games.filter(x=>x.o===o))[0]
  const award=o=>o.champ!=null&&crown(o)?'<h2>MVP del torneo</h2>'+star(crown(o)):''
  if(kind==='partida'&&cup?.games[a]?.pair?.every(n=>n!=null)){
    const g=cup.games[a],keys=g.pair.map(n=>team(cup,n)),top=rank([{o:cup,g}])[0]
    const past=games.filter(x=>x.g!==g&&x.g.score&&(!g.closed||x.g.closed<g.closed)&&!!practice(x.o)===!!practice(cup)&&x.g.pair.every(n=>keys.includes(team(x.o,n))))
    return layout(header(phase(g)+' · '+(g.map||'Mapa a definir'),cup.name,'/partidas','Partidas')+badge(cup)+cover(cup,g,+a)+board(cup,g)+
      link('/torneos#copa/'+cup.id,'Ver torneo →')+'<h2>Veto de mapas</h2><div class="banline">'+g.bans.map((m,j)=>'<span>'+mapPhoto(m)+'<b>× '+esc(m)+'</b>'+teamLink(cup,g.pair[j%2])+'</span>').join('')+'</div>'+
      (g.side?'<p>'+teamLink(cup,g.pair[0])+' empieza en '+esc(g.side)+'</p>':'')+(top?'<h2>Mejor actuación</h2>'+star(top):'')+scores(cup,g)+'<h2>Enfrentamientos anteriores</h2>'+(past.map(card).join('')||'<p>Sin cruces anteriores registrados.</p>'))
  }
  const fallback=page==='partidas'?'':!games.some(x=>!practice(x.o)&&x.g.stats)&&games.some(x=>practice(x.o))?'practica':'oficial'
  const tabs=items=>'<div class="arenaTabs">'+items.map(([path,title])=>'<a class="'+((kind||fallback)===path?'selected':'')+'" href="/'+page+'#'+path+'">'+title+'</a>').join('')+'</div>'
  const intro=(title,sub)=>'<div class="page-hero"><span class="eyebrow">Overtime · Counter-Strike 2</span><h1>'+title+'</h1><p>'+sub+'</p></div>'
  if(page==='partidas'){
    const shown=games.filter(({g})=>route==='finalizadas'?g.score:route==='vivo'?g.live&&!g.score:route==='proximas'?!g.score&&!g.live:true)
    return layout(intro('Partidas','Seguí cada cruce desde el veto hasta el resultado.')+tabs([['','Todas'],['proximas','Próximas'],['vivo','En vivo'],['finalizadas','Finalizadas']])+
      '<div class="meetings">'+(shown.map(card).join('')||'<p>No hay partidas en esta categoría.</p>')+'</div>')
  }
  if(page==='estadisticas'||page==='hall-of-fame'){
    const hall=page==='hall-of-fame',sim=kind==='practica'||!kind&&!games.some(x=>!practice(x.o)&&x.g.stats)&&games.some(x=>practice(x.o))
    const pool=games.filter(x=>!!practice(x.o)===sim),all=rank(pool)
    const monday=new Date(Date.now()-10800000)
    monday.setUTCHours(0,0,0,0);monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7)
    const weekly=rank(pool.filter(x=>x.g.closed>=+monday+10800000))
    const title=intro(hall?'Hall of Fame':'Estadísticas',hall?'Campeones y figuras de cada torneo.':'Rating Overtime · rendimiento individual sobre 100.')+
      tabs([['oficial','Oficial'],['practica','Práctica']])+(sim?'<p class="demo">PRÁCTICA · Datos simulados fuera de la clasificación oficial</p>':'')
    if(hall)return layout(title+'<h2>Campeones y MVP</h2><div class="meetings">'+(cups.filter(o=>!!practice(o)===sim&&o.champ!=null).map(o=>'<article class="meeting">'+link('/torneos#copa/'+o.id,o.name)+'<h2>★ '+teamLink(o,o.champ)+'</h2>'+award(o)+'</article>').join('')||'<p>Todavía no hay campeones.</p>')+'</div><h2>Mejores ratings históricos</h2><div class="five">'+all.slice(0,5).map(star).join('')+'</div>')
    const teams=new Map()
    for(const {o,g} of pool)if(g.score)for(const n of g.pair){
      const key=team(o,n),t=teams.get(key)||{o,n,pj:0,w:0,d:0}
      t.pj++;t.w+=Number(g.winner===n);t.d+=(g.score[0]-g.score[1])*(g.pair[0]===n?1:-1);teams.set(key,t)
    }
    const options=[...teams.values()].map(({o,n})=>[teamLink(o,n),o.teams[n].name])
    const compare=(list,type,base)=>list.length<2?'':'<label>'+type+' <select data-duel="'+base+'">'+list.map((v,i)=>'<option value="'+i+'">'+esc(v[1])+'</option>').join('')+'</select> vs. <select data-duel="'+base+'">'+list.map((v,i)=>'<option '+(i===1?'selected':'')+' value="'+i+'">'+esc(v[1])+'</option>').join('')+'</select></label>'
    const prefix=sim?'practica':'oficial'
    const leaders=all.map(({o,n,k,s})=>[playerLink(o,n,k),o.teams[n].players[k],s])
    const clubRows=[...teams.values()].map(({o,n,pj,w,d})=>[teamLink(o,n),pj,w,pj-w,Math.round(100*w/pj)+'%',d])
    const teamHeads=['Equipo','PJ','Victorias','Derrotas','Efectividad','Dif. rondas']
    const rows=all.map(({o,n,k,s})=>[playerLink(o,n,k),teamLink(o,n),...line(s)])
    const duel=(list,type,head,lines)=>compare(list,type,prefix+'/'+type)+(id===type&&lines[a]&&lines[b]?table(head,[lines[a],lines[b]]):lines.length>=2?table(head,lines.slice(0,2)):'')
    return layout(title+'<h2>Quinteto de la semana</h2><div class="five">'+(weekly.slice(0,5).map(star).join('')||'<p>Sin estadísticas esta semana.</p>')+'</div><h2>Comparador</h2><div class="versusPick">'+duel(leaders,'Jugadores',['Jugador','Equipo',...labels],rows)+duel(options,'Equipos',teamHeads,clubRows)+'</div><h2>Récords individuales</h2><div class="five">'+['kills','opening','multi','clutches','mvp'].map((key,i)=>{
      const best=all.filter(x=>x.s[key]!=null).sort((x,y)=>y.s[key]-x.s[key])[0]
      return best?'<div class="star"><small>'+['Bajas','Aperturas','Multikills','Clutches','MVP de ronda'][i]+'</small><strong>'+best.s[key]+'</strong>'+playerLink(best.o,best.n,best.k)+'</div>':''
    }).join('')+'</div><h2>Ranking individual histórico</h2><p>KAST · porcentaje de rondas con baja, asistencia, supervivencia o muerte vengada. 2K+ · rondas con dos o más bajas. Aperturas · primeras bajas.</p>'+table(['Jugador','Equipo',...labels],rows)+'<h2>Equipos</h2>'+table(teamHeads,clubRows))
  }
  if(kind==='copa'&&cup){
    const x=cupInfo(cup)
    const matches=cup.games.map((g,i)=>g.pair.every(n=>cup.teams[n])?
      '<a class="cup-duel" href="/partidas#partida/'+cup.id+'/'+i+'"><span>'+window.teamLogo(clubs.find(t=>t.id===cup.teams[g.pair[0]].club))+esc(cup.teams[g.pair[0]].name)+'</span><b>'+(g.score?g.score.join(' : '):g.paused?'Pausa':g.live?'En vivo':'VS')+'</b><span>'+window.teamLogo(clubs.find(t=>t.id===cup.teams[g.pair[1]].club))+esc(cup.teams[g.pair[1]].name)+'</span><small>'+esc(g.map||'Mapa por definir')+' · '+(i===cup.games.length-1?'Final':i>=cup.games.length-3?'Semifinal':'Cuartos')+'</small></a>':'').join('')
    const roster=cup.teams.map((t,i)=>'<div class="cup-team"><b>'+teamLink(cup,i)+'</b><div>'+t.players.map((p,k)=>playerLink(cup,i,k)).join(' · ')+'</div></div>').join('')
    const notes=x.wait?'El cupo está completo. Si hay una baja, entra el primer equipo de la lista. No pagues hasta tener un lugar.':
      x.playing?'Entrá al panel para acceder a tu sala.':!x.free?'La lista de espera está completa.':'El capitán reserva el lugar con cinco titulares. '+(cup.fee?'La organización confirma el pago antes del check-in.':'Después de reservar, hacé el check-in.')
    return '<article class="cup-detail"><a class="cup-back" href="/torneos">← Todos los torneos</a>'+
      '<div class="cup-art">'+x.photo+x.label+'<span class="cup-mode">Counter-Strike 2 &nbsp; / &nbsp; 5v5 · BO1</span><h1>'+esc(cup.name)+'</h1><div class="cup-date">'+x.date+'</div></div>'+
      badge(cup)+'<div class="cup-layout"><aside><div class="cup-numbers"><div>Premio<b>'+x.prize+'</b></div><div>Por equipo<b>'+x.fee+'</b></div></div>'+x.seats+
      (x.done?'<div class="cup-champ">Campeón'+teamLink(cup,cup.champ)+'</div>':'<p>'+notes+'</p><a class="primary-button" href="/panel#copa/'+cup.id+'">'+(x.playing?'Abrir panel':x.cta)+' →</a>')+
      '</aside><div class="cup-main">'+(matches?'<h2>Partidas</h2>'+matches:'')+
      (x.done?'<div class="records">'+award(cup)+'</div>':'')+
      '<h2>Formato y reglamento</h2><div class="cup-rules"><p>Eliminación directa · Un mapa por cruce · MR12 con prórrogas MR3.</p>'+
      (cup.rules?'<p>'+esc(cup.rules)+'</p>':'')+(cup.window?'<p>El check-in abre '+cup.window+' minutos antes del inicio y cierra al comenzar.</p>':'')+
      '<p>Veto alternado'+(cup.seconds?' · '+cup.seconds+' s por turno':'')+(cup.side?' · El primer equipo elige lado':'')+'</p><div class="pool">'+cup.maps.map(m=>'<span>'+esc(m)+'</span>').join('')+'</div></div>'+
      '<h2>Equipos inscriptos</h2>'+(roster||'<p>Todavía no se inscribieron equipos.</p>')+'</div></div></article>'
  }

  if(kind==='directory'||kind==='perfil'||kind==='jugadores')return pro({cups,clubs,people,route,tools:{esc,link,player,team,teamLink,playerLink,matchLink,practice,badge,total,add,labels,line,table,metrics,history,result,layout}})
  const teams=new Map()
  for(const t of clubs)teams.set('club/'+t.id,{name:t.name,club:t,entries:[]})
  for(const o of cups)o.teams.forEach((t,n)=>{
    const key=team(o,n)
    if(!teams.has(key))teams.set(key,{name:t.name,entries:[],demo:practice(o)})
    teams.get(key).entries.push({o,n})
  })
  for(const t of teams.values()){
    t.games=t.entries.flatMap(({o,n})=>history(o,n).map(g=>({o,n,g}))).sort((x,y)=>y.g.closed-x.g.closed)
    t.wins=t.games.filter(x=>x.g.winner===x.n).length
    t.titles=t.entries.filter(x=>x.o.champ===x.n).length
    t.points=t.wins*10+t.titles*20
  }
  const t=teams.get(route)
  if(t){
    const roster=new Map(),stats=total()
    for(const {o,n} of t.entries)o.teams[n].players.forEach((p,k)=>{
      const key=o.teams[n].ids?.[k]||p
      if(!roster.has(key))roster.set(key,{link:playerLink(o,n,k),s:total()})
      for(const g of history(o,n)){
        const s=g.stats?.[g.pair.indexOf(n)*5+k]
        add(roster.get(key).s,s,g);add(stats,s,g)
      }
    })
    const profile=pro({cups,clubs,people,route,tools:{esc,link,player,team,teamLink,playerLink,matchLink,practice,badge,total,add,labels,line,table,metrics,history,result,layout}})(t,teams)
    return layout(profile.hero+
      metrics([['Títulos',t.titles],['Victorias',t.wins],['Derrotas',t.games.length-t.wins],['Efectividad',t.games.length?Math.round(100*t.wins/t.games.length)+'%':'—'],['Puntos',t.points],['Bajas',stats.kills],['Muertes',stats.deaths],['MVP',stats.mvp]])+
      profile.more+
      '<h2>Jugadores</h2>'+table(['Nombre',...labels],[...roster.values()].map(r=>[r.link,...line(r.s)]))+
      '<h2>Partidas</h2>'+table(['Torneo','Mapa','Rival','Resultado','Marcador'],t.games.map(({o,n,g})=>[link('/torneos#copa/'+o.id,o.name),...result(o,g,n)])))
  }
  if(location.pathname.startsWith('/equipos')){
    const list=[...teams].sort((a,b)=>b[1].points-a[1].points)
    const ranking=demo=>table(['Equipo','PJ','PG','PP','Títulos','Puntos'],list.filter(([,t])=>!!t.demo===demo).map(([key,t])=>[link('/equipos#'+key,t.name,t.club),t.games.length,t.wins,t.games.length-t.wins,t.titles,t.points]))
    return layout('<div class="page-hero"><span class="eyebrow">Clasificación histórica</span><h1>Equipos</h1><p>10 puntos por victoria y 20 adicionales por título.</p></div>'+ranking(false)+(list.some(([,t])=>t.demo)?'<h2>Práctica · datos simulados</h2>'+ranking(true):''))
  }
  return ''
}
