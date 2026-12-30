import {readFileSync} from 'node:fs'
import {randomUUID,createHash} from 'node:crypto'
import {check} from './engine.mjs'

const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pages={inicio:'Inicio',torneos:'Torneos',ganadores:'Ganadores',jugadores:'Jugadores',equipos:'Equipos',legales:'Legales',sponsor:'Media kit'}
const template=Object.fromEntries(Object.keys(pages).map(page=>[page,readFileSync(new URL('./public/web/'+page+'.html',import.meta.url),'utf8')]))
const key=s=>createHash('sha256').update(s).digest('hex').slice(0,16)
const defaults={brand:'Overtime Esports',newsTitle:'Novedades',latest:'Últimos resultados',topTeams:'Mejores equipos',notice:'Estamos trabajando en el sitio. Volvemos pronto.',featured:'',news:[],partners:[],hidden:[],covers:{},copy:{},links:{}}
const schema={}
const captions=['Clasificación histórica','Equipos','10 puntos por victoria y 20 adicionales por título.','Jugadores de la semana','Ranking histórico','Buscar jugador','Los resultados aparecerán al terminar las primeras partidas.','Los equipos suman puntos por victorias y títulos.','Todavía no hay estadísticas individuales esta semana.','Ver ranking completo →','Palmarés','Comparar jugadores','Trayectoria','Rendimiento por mapa','Plantel','Historial del plantel','Enfrentamientos directos','Partida por partida','Ficha del equipo']
for(const text of captions)schema[key('caption:'+text)]={page:'captions',type:'copy',text}
function renderText(page,data){
  let section=page,slot=0
  return template[page].replace(/<[^>]+>|[^<]+/g,part=>{
    if(part.startsWith('<')){
      if(part.startsWith('<header')||part.startsWith('<footer'))section='common'
      if(part.startsWith('<main'))section=page
      if(part.startsWith('<title'))section=page
      if(part.startsWith('<a class="ally-slot"'))slot++
      if(part.startsWith('</a>'))slot=0
      if(part.startsWith('<a ')&&!slot){
        return part.replace(/href="([^"]+)"/,(_,href)=>{
          if(href==='/panel')return _
          const id=key('link'+href)
          schema[id]={page:'links',type:'links',text:href.replaceAll('&amp;','&')}
          return 'href="'+escape(data.links[id]??schema[id].text)+'"'
        })
      }
      return part
    }
    const text=part.trim()
    if(!text||slot||text==='01')return part
    const id=key(section+':'+text)
    schema[id]={page:section,type:'copy',text:text.replaceAll('&amp;','&')}
    return Object.hasOwn(data.copy,id)?part.replace(text,()=>escape(data.copy[id])):part
  })
}
for(const page of Object.keys(pages))renderText(page,defaults)
const validURL=s=>{
  if(typeof s!=='string'||s.length>1000||/[\s\\\u0000-\u001f]/.test(s))return false
  if(/^\/(?!\/)|^#[a-zA-Z0-9_-]+$|^mailto:[^@]+@[^@]+$/.test(s))return true
  try{const url=new URL(s);return url.protocol==='https:'&&!url.username&&!url.password}catch{return false}
}
const sections=['hero-section','ally-strip','tournament-strip','dashboard-grid','about-panel','social-panel','contact-mini','recent','teams','news','match-strip','stream-panel','archive-panel','champion-panel']
export function editorial(db){
  db.exec("CREATE TABLE IF NOT EXISTS site(id INTEGER PRIMARY KEY,rev INTEGER,draft TEXT,live TEXT,previous TEXT);CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,bytes BLOB NOT NULL)")
  const get=()=>db.prepare('SELECT * FROM site WHERE id=1').get()||{rev:0}
  const config=value=>({...structuredClone(defaults),...JSON.parse(value||'{}')})
  function media(id){return db.prepare('SELECT bytes FROM media WHERE id=?').get(id)?.bytes}
  function image(id){
    if(!id)return ''
    check(typeof id==='string'&&!!db.prepare('SELECT 1 FROM media WHERE id=?').get(id),'Imagen no disponible.')
    return id
  }
  function upload(data){
    check(typeof data==='string')
    const bytes=Buffer.from(data,'base64')
    check(bytes.length>32&&bytes.length<1150000&&bytes.subarray(0,3).toString('hex')==='ffd8ff'&&bytes.subarray(-2).toString('hex')==='ffd9','Imagen inválida. Elegí otra de menor tamaño.')
    const id=randomUUID()
    db.prepare('INSERT INTO media VALUES(?,?)').run(id,bytes)
    return id
  }
  function validate(raw,publish){
    const str=(v,max=160)=>{check(typeof v==='string'&&v.length<=max,'Texto demasiado largo.');return v.trim()}
    const url=v=>{
      v=str(v,1000)
      if(/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#]|$)/i.test(v))v='https://'+v
      check(validURL(v),'Revisá los enlaces. Usá https://, mailto: o una ruta local.');return v}
    const d=structuredClone(defaults)
    for(const k of ['brand','newsTitle','latest','topTeams','notice'])d[k]=str(raw[k],500)||defaults[k]
    for(const k of ['cover','logo','word','favicon'])d[k]=image(raw[k])
    d.maintenance=raw.maintenance===true
    d.exampleSlots=raw.exampleSlots!==false
    d.featured=/^[0-9]+$/.test(raw.featured)?String(raw.featured):''
    d.hidden=sections.filter(k=>raw.hidden.includes(k))
    for(const [id,value] of Object.entries(raw.covers))if(/^\d+$/.test(id)&&value)d.covers[id]=image(value)
    for(const k of ['copy','links'])for(const [id,value] of Object.entries(raw[k])){
      if(schema[id]?.type===k&&value!==schema[id].text)d[k][id]=k==='copy'?str(value,8000):url(value)
    }
    for(const k of ['news','partners']){
      check(Array.isArray(raw[k])&&raw[k].length<=30,'Máximo 30 elementos por sección.')
      d[k]=raw[k].map(x=>({title:str(x.title),text:str(x.text,3000),image:image(x.image),url:x.url?url(x.url):'',visible:x.visible!==false}))
      if(publish)check(d[k].every(x=>x.title),k==='partners'?'Completá el nombre de cada sponsor antes de publicar.':'Completá el título de cada novedad antes de publicar.')
    }
    return d
  }
  function manage(p){
    if(p.action==='siteUpload')return {id:upload(p.image)}
    const current=get()
    if(p.action==='siteRead')return {schema,pages,library:db.prepare('SELECT id FROM media ORDER BY rowid DESC LIMIT 60').all().map(x=>x.id),rev:current.rev,data:config(current.draft||current.live),draft:!!current.draft,previous:!!current.previous}
    check(current.rev===p.rev,'Otra ventana modificó el contenido. Volvé a abrir la sección.')
    let {draft,live,previous}=current
    if(p.action==='siteDiscard')draft=null
    else if(p.action==='siteRevert'){
      check(previous,'No hay una versión anterior.')
      draft=previous
    }else{
      const value=JSON.stringify(validate(p.data,p.action==='sitePublish'))
      if(p.action==='sitePublish'){previous=live||'{}';live=value;draft=null}
      else draft=value
    }
    db.prepare('INSERT OR REPLACE INTO site VALUES(1,?,?,?,?)').run(current.rev+1,draft??null,live??null,previous??null)
    return {rev:current.rev+1}
  }
  function render(file,preview){
    const row=get(),d=config((preview&&row.draft)||row.live)
    const page=file.slice(4,-5)
    const pic=id=>'/media/'+id
    const img=(id,cls='')=>id?'<img class="'+cls+'" src="'+pic(id)+'" alt="">':''
    if(d.maintenance&&!preview)return '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/web/site.css"><main class="page-section"><h1>'+escape(d.brand)+'</h1><p>'+escape(d.notice)+'</p><a class="primary-button" href="/panel">Ingresar</a></main></html>'
    let html=renderText(page,d)
    if(d.logo)html=html.replaceAll('/web/mark.svg',pic(d.logo))
    if(d.word)html=html.replaceAll('/web/text.svg',pic(d.word))
    if(d.favicon||d.logo)html=html.replace(/<link rel="icon"[^>]+>/,'<link rel="icon" href="'+pic(d.favicon||d.logo)+'">')
    if(d.brand!==defaults.brand)html=html.replace(/<title>.*?<\/title>/,()=>'<title>'+escape(d.brand)+' · '+pages[page]+'</title>')
    if(page==='inicio'){
      html=html.replace('<main>','<main><section class="match-strip" id="matches-now"></section>')
      if(d.featured)html=html.replace('<div class="hero-actions">','<div id="featured-cup" data-cup="'+d.featured+'"></div><div class="hero-actions">')
      let i=0
      html=html.replaceAll('class="content-panel "',()=> 'class="content-panel '+['champion-panel','archive-panel','stream-panel'][i++]+'"')
      if(d.cover)html=html.replace('<div class="hero-overlay">',img(d.cover,'ot-cover')+'<div class="hero-overlay">')
      const items=(k,cls)=>d[k].filter(x=>x.visible&&x.title).map(x=>{
        const body=img(x.image)+'<div><strong>'+escape(x.title)+'</strong><p>'+escape(x.text)+'</p></div>'
        return x.url?'<a '+(k==='partners'?'target="_blank" ':'')+'class="'+cls+'" href="'+escape(x.url)+'" rel="noopener noreferrer">'+body+'</a>':'<article class="'+cls+'">'+body+'</article>'
      }).join('')
      if(d.partners.length||d.exampleSlots===false)html=html.replace(/<div class="ally-strip__grid">[\s\S]*?<\/div>/,()=>'<div class="ally-strip__grid">'+items('partners','ot-partner')+'</div>')
      if((d.partners.length||d.exampleSlots===false)&&!d.partners.some(x=>x.visible&&x.title)){
        html=html.replace('<section class="ally-strip">','<section hidden class="ally-strip">')
      }
      const news=items('news','ot-story')
      const blocks='<section class="section ot-extra">'+(news?'<section class="news"><h2>'+escape(d.newsTitle)+'</h2><div class="ot-news">'+news+'</div></section>':'')+'<div class="ot-columns"><section class="recent"><h2>'+escape(d.latest)+'</h2><div id="latest-results"></div></section><section class="teams"><h2>'+escape(d.topTeams)+'</h2><div id="top-clubs"></div></section></div></section>'
      html=html.replace('<section class="section dashboard-grid">',()=>blocks+'<section class="section dashboard-grid">')
      for(const k of d.hidden)html=html.replace(new RegExp('<section class="(?:section |content-panel )?'+k+'(?=[ "])'),match=>match.replace('<section ','<section hidden '))
    }
    if(d.logo)html=html.replaceAll('type="image/svg+xml" href="'+pic(d.logo)+'"','href="'+pic(d.logo)+'"')
    const captionsMeta=captions.map(t=>{
      const replacement=d.copy[key('caption:'+t)]
      return replacement?'<meta name="caption" data-original="'+escape(t)+'" content="'+escape(replacement)+'">':''
    }).join('')
    const covers=captionsMeta+Object.entries(d.covers).map(([id,v])=>'<meta name="cup-cover" data-id="'+id+'" content="'+pic(v)+'">').join('')
    html=html.replace('<body>',()=>covers+'<body>'+(preview?'<div class="preview-label">VISTA PREVIA · BORRADOR</div>':''))
    return html
  }
  return {render,media,manage,upload}
}
