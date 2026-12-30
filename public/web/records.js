// Public competition records. Never render contact information or private match messages.
function publicRecords({cups,clubs,people},route){
  const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const link=(url,label,club)=>'<a href="'+esc(url)+'">'+window.teamLogo(club)+esc(label)+'</a>'
  const player=(o,n,k)=>o.teams[n].ids?.[k]?'perfil/'+o.id+'/'+o.teams[n].ids[k]:'jugadores/'+o.id+'/'+n+'/'+k
  const team=(o,n)=>o.teams[n].club?'club/'+o.teams[n].club:'plantel/'+o.id+'/'+n
  const teamLink=(o,n)=>link('/equipos#'+team(o,n),o.teams[n].name,clubs.find(t=>t.id===o.teams[n].club))
  const playerLink=(o,n,k)=>link('/jugadores#'+player(o,n,k),o.teams[n].players[k])
  const matchLink=(o,g)=>link('/torneos#partida/'+o.id+'/'+o.games.indexOf(g),g.map||'Partida')
  const practice=o=>o.practice||o.log?.some(e=>e.label==='Práctica creada con pagos ficticios')
  const badge=o=>practice(o)?'<small class="demo">Práctica · datos simulados</small>':''
  const total=()=>({rounds:0,kills:0,deaths:0,hs:0,damage:0,mvp:0})
  const add=(a,s,g)=>{if(s)for(const key of Object.keys(a))a[key]+=key==='rounds'?g.score[0]+g.score[1]:s[key]}
  const fmt=x=>x.toFixed(2)
  const labels=['Rating','Bajas','Muertes','K/D','HS','HS %','Daño','ADR','MVP','Rondas']
  const line=s=>s.rounds?[fmt(window.individualRating(s)),s.kills,s.deaths,s.deaths?fmt(s.kills/s.deaths):'—',s.hs,s.kills?Math.round(100*s.hs/s.kills)+'%':'—',s.damage,(s.damage/s.rounds).toFixed(1),s.mvp,s.rounds]:labels.map(()=>'—')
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
  if(kind==='partida'&&cup?.games[a]?.score){
    const g=cup.games[a]
    return layout(header(cup.name,g.map+' · '+g.score.join(' – '),'/torneos#copa/'+cup.id,'Torneo')+badge(cup)+teamLink(cup,g.pair[0])+' vs. '+teamLink(cup,g.pair[1])+scores(cup,g))
  }
  if(kind==='copa'&&cup){
    return layout(header('Counter-Strike 2',cup.name,'/torneos','Torneos')+badge(cup)+
      metrics([['Equipos',cup.teams.length+' / '+cup.size],['Premio','$'+cup.prize.toLocaleString('es-AR')],['Inscripción','$'+cup.fee.toLocaleString('es-AR')],['Fecha',esc(cup.date.replace('T',' · '))+' ART']])+
      (cup.champ===null?'<a class="primary-button" href="/panel#copa/'+cup.id+'">Ingresar a la copa →</a>':'Campeón · '+teamLink(cup,cup.champ))+
      '<h2>Resultados</h2>'+table(['Mapa','Equipo','Marcador','Rival'],cup.games.filter(g=>g.score).map(g=>[matchLink(cup,g),teamLink(cup,g.pair[0]),g.score.join(' – '),teamLink(cup,g.pair[1])]))+
      '<h2>Equipos</h2>'+table(['Nombre','Titulares'],cup.teams.map((t,n)=>[teamLink(cup,n),t.players.map((p,k)=>playerLink(cup,n,k)).join(' · ')])))
  }
  if(kind==='perfil'||kind==='jugadores'){
    const profile=kind==='perfil'&&people.find(p=>p.id===a)
    const stats=total(),rows=[]
    let name=profile?.nick,wins=0,titles=0
    for(const o of cups)for(const [n,t] of o.teams.entries()){
      const k=kind==='perfil'?t.ids?.indexOf(a):o===cup&&n===Number(a)?Number(b):-1
      if(!Number.isInteger(k)||!t.players[k])continue
      name??=t.players[k]
      if(o.champ===n)titles++
      for(const g of history(o,n).reverse()){
        const s=total();add(s,g.stats?.[5*g.pair.indexOf(n)+k],g)
        if(s.rounds)for(const key in stats)stats[key]+=s[key]
        if(g.winner===n)wins++
        rows.push([teamLink(o,n),...result(o,g,n),...line(s)])
      }
    }
    if(name)return layout(header('Rendimiento acumulado',name,'/jugadores','Jugadores')+(cup?badge(cup):'')+
      metrics([['Partidas',rows.length],['Victorias',wins],['Títulos',titles],...line(stats).map((v,i)=>[labels[i],v])])+
      '<h2>Partida por partida</h2>'+table(['Equipo','Mapa','Rival','Resultado','Marcador',...labels],rows))
  }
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
    return layout(header('Ficha del equipo',t.name,'/equipos','Equipos',t.club)+(t.demo?badge(t.entries[0].o):'')+
      metrics([['Títulos',t.titles],['Victorias',t.wins],['Derrotas',t.games.length-t.wins],['Efectividad',t.games.length?Math.round(100*t.wins/t.games.length)+'%':'—'],['Puntos',t.points],['Bajas',stats.kills],['Muertes',stats.deaths],['MVP',stats.mvp]])+
      (t.club?'<h2>Plantel actual</h2>'+t.club.members.map(mid=>link('/jugadores#perfil/0/'+mid,people.find(p=>p.id===mid)?.nick)).join(' · '):'')+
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
