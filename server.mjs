import {example} from './demo.mjs'
import {editorial} from './editorial.mjs'
import {credentials} from './auth.mjs'
import {directory} from './clubs.mjs'
import {snapshot} from './backup.mjs'
import {dirname,join,basename} from 'node:path'
import http from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes} from 'node:crypto'
import {readFileSync,mkdirSync} from 'node:fs'
import {apply,create,check,field,practice,scheduled,advance,series} from './engine.mjs'
import {pathToFileURL} from 'node:url'

function view(c,user){
  const admin=user==='admin'
  c.waitCount=c.queue?.length||0
  c.queue=(c.queue||[]).map((t,i)=>({name:t.name,position:i+1,mine:t.owner===user})).filter(t=>admin||t.mine)
  if(!admin){
    delete c.coupons
    delete c.costs
    delete c.payout
    c.log=c.log.filter(e=>!e.label.startsWith('Gasto'))
  }
  c.teams.forEach(t=>{
    t.mine=t.owner===user
    if(!admin&&!t.mine){delete t.paid;delete t.coupon;delete t.discount}
    delete t.owner
  })
  c.games.forEach(g=>{
    if(!admin&&g.reports){
      const side=g.pair.findIndex(i=>c.teams[i]?.mine)
      if(side!==-1)g.myReport=g.reports[side]
      delete g.reports
    }
    const captain=g.pair.some(i=>c.teams[i]?.mine)
    if(user)g.slot=g.pair.flatMap(i=>c.teams[i]?.ids||Array(5).fill(null)).indexOf(user)
    if(!admin&&!captain){
      delete g.chat
      if(!(g.slot>=0))delete g.address
    }
  })
  c.tickets=c.tickets.map((t,id)=>({...t,id})).filter(t=>admin||t.owner===user)
  c.tickets.forEach(t=>delete t.owner)
  if(!admin)c.log=c.log.filter(e=>!/^Pago|Ticket/.test(e.label))
  return c
}
export function app(path){
  const db=new DatabaseSync(path)
  db.exec('CREATE TABLE IF NOT EXISTS cups(id INTEGER PRIMARY KEY, data TEXT NOT NULL)')
  db.exec('CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, time INTEGER, action TEXT, detail TEXT)')
  const audit=db.prepare('INSERT INTO audit(time,action,detail) VALUES(?,?,?)')
  const history=db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 300')
  const community=directory(db)
  const site=editorial(db)
  let exhibition
  // Keep retired IDs out of new links, even after deleting the last tournament.
  db.exec('CREATE TABLE IF NOT EXISTS retired_cups(id INTEGER PRIMARY KEY)')
  const add=db.prepare('INSERT INTO cups(id,data) SELECT max(id)+1,? FROM (SELECT 0 AS id UNION ALL SELECT max(id) FROM cups UNION ALL SELECT max(id) FROM retired_cups)')
  const all=db.prepare('SELECT * FROM cups ORDER BY id DESC')
  if(!all.get()&&!db.prepare('SELECT id FROM retired_cups LIMIT 1').get())add.run(JSON.stringify(create({name:'Open Cup',size:8,fee:25000,prize:150000,date:'2027-01-16T17:00'})))
  const sessions=new Map(), authenticate=credentials(db)
  const files={'/':'index.html','/ui.js':'ui.js','/style.css':'style.css','/arena.png':'arena.png','/word.svg':'word.svg','/icon.svg':'icon.svg','/cup.svg':'cup.svg'}
  files['/panel']='index.html'
  files['/']='web/inicio.html'
  for(const page of ['inicio','torneos','ganadores','jugadores','equipos','legales','sponsorea']){
    files['/'+page]=files['/'+page+'/']='web/'+(page==='sponsorea'?'sponsor':page)+'.html'
  }
  for(const asset of ["fondo.png","font0.ttf","font1.ttf","font2.ttf","font3.ttf","font4.ttf","font5.ttf","fonts.css","logo.svg","mark.svg","site.css","sponsor.css","text.svg","feed.css","feed.js","records.js"])files['/web/'+asset]='web/'+asset
  files['/editor.js']='editor.js'
  files['/web/features.css']='web/features.css'
  files['/web/profiles.js']='web/profiles.js'
  const pages={'/partidas':'Partidas','/estadisticas':'Estadísticas','/hall-of-fame':'Hall of Fame'}
  for(const path of Object.keys(pages))files[path]=files[path+'/']='web/jugadores.html'
  for(const file of ["mirage.webp","inferno.webp","ancient.webp","nuke.webp","anubis.webp","dust2.webp","train.jpg","cache.webp","cobblestone.webp"])files['/maps/'+file]='maps/'+file
  const mime={jpg:'image/jpeg',webp:'image/webp',ttf:'font/ttf',html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',png:'image/png',svg:'image/svg+xml'}
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
    const host='127.0.0.1:'+server.address().port
    try{
      check(req.headers.host===host)
      const cookie='ot'+server.address().port+'='
      const key=req.headers.cookie?.split('; ').find(x=>x.startsWith(cookie))?.slice(cookie.length)
      const session=sessions.get(key)
      const user=session?.until>Date.now()?session.user:null
      if(req.method==='GET'&&/^\/media\/[a-f0-9-]{36}$/.test(req.url)){
        const bytes=site.media(req.url.slice(7))
        check(bytes)
        res.setHeader('Content-Type','image/jpeg')
        return res.end(bytes)
      }
      const preview=req.url.endsWith('?preview=1')
      const demo=req.url.endsWith('?demo=1')
      const route=preview?req.url.slice(0,-10):demo?req.url.slice(0,-7):req.url
      if(req.method==='GET'&&req.url==='/demo-data'){
        exhibition??={id:1,...view(example(),null)}
        res.setHeader('Content-Type','application/json')
        return res.end(JSON.stringify({cups:[exhibition],people:[],clubs:[]}))
      }
      if(req.method==='GET'&&Object.hasOwn(files,route)){
        const file=files[route]
        if(file.startsWith('web/')&&file.endsWith('.html')){
          check(!preview||user==='admin','Ingresá como administrador para ver el borrador.')
          res.setHeader('Content-Type',mime.html)
          let html=site.render(file,preview)
          const page=pages[route.replace(/\/$/,'')]
          if(page)html=html.replace('Overtime Esports · Jugadores','Overtime Esports · '+page).replace(/<main>[\s\S]*?<\/main>/,'<main><section id="arena">Cargando…</section></main>').replace('aria-current="page" class="active" href="/jugadores"','href="/jugadores"')
          return res.end(html)
        }
        res.setHeader('Content-Type',mime[file.split('.').pop()])
        return res.end(readFileSync(new URL('./public/'+file,import.meta.url)))
      }
      if(req.method==='GET'&&/^\/picture\/[a-f0-9-]{36}\?v=[a-f0-9-]{36}$/.test(req.url)){
        const bytes=community.picture(req.url.split('?')[0].slice(9))
        check(bytes)
        res.setHeader('Content-Type','image/png')
        return res.end(bytes)
      }
      res.setHeader('Content-Type','application/json')
      check(req.url==='/api')
      const send=o=>res.end(JSON.stringify(o))
      if(req.method==='GET')return send({revision:8,user,audit:user==='admin'?history.all():undefined,...community.state(user),cups:all.all().map(row=>({id:row.id,...view(JSON.parse(row.data),user)}))})
      check(req.method==='POST'&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json')
      let body=''
      req.setEncoding('utf8')
      for await(const part of req){body+=part;check(body.length<1600000)}
      const p=JSON.parse(body)
      if(p.action==='login'||p.action==='register'){
        const account=await authenticate(p,community.account)
        const token=randomBytes(32).toString('hex')
        sessions.delete(key)
        sessions.set(token,{user:account,until:Date.now()+43200000})
        res.setHeader('Set-Cookie',cookie+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200')
        return send({ok:true})
      }
      check(user,'Ingresá de nuevo')
      function record(detail=''){
        if(user==='admin')audit.run(Date.now(),p.action,String(detail))
      }
      if(['siteUpload','siteRead','siteDraft','siteDiscard','siteRevert','sitePublish'].includes(p.action)){
        check(user==='admin')
        const result=site.manage(p)
        if(p.action==='sitePublish')record('Web · versión '+result.rev)
        return send(result)
      }
      if(p.action==='moderateImage'){
        check(user==='admin')
        community.moderate(p)
        record(p.id+' · '+p.field)
        return send({ok:true})
      }
      if(p.action==='teamBanner'){
        check(community.state(user).clubs.some(t=>t.captain===user),'Solo el capitán puede cambiar la portada.')
        community.change(user,{action:'teamBanner',banner:p.image?site.upload(p.image):''})
        return send({ok:true})
      }
      if(p.action==='removePhoto'){community.change(user,{action:'removePhoto'});return send({ok:true})}
      if(p.action==='deleteCup'){
        check(user==='admin','Solo la administración puede eliminar torneos.')
        check(Number.isSafeInteger(p.id)&&p.id>0,'Torneo inválido.')
        db.exec('BEGIN IMMEDIATE')
        try{
          const row=db.prepare('SELECT data FROM cups WHERE id=?').get(p.id)
          check(row,'El torneo ya no existe.')
          const cup=JSON.parse(row.data)
          check(cup.version===p.version,'El torneo cambió. Cerrá esta ventana y revisalo antes de eliminarlo.')
          check(p.confirmation==='ELIMINAR '+p.id,'Escribí ELIMINAR '+p.id+' para confirmar.')
          db.prepare('INSERT INTO retired_cups(id) VALUES(?)').run(p.id)
          db.prepare('DELETE FROM cups WHERE id=?').run(p.id)
          record('#'+p.id+' · '+cup.name)
          db.exec('COMMIT')
        }catch(err){db.exec('ROLLBACK');throw err}
        return send({ok:true})
      }
      if(p.action==='series'){
        check(user==='admin')
        const cups=all.all().map(r=>({id:r.id,...JSON.parse(r.data)}))
        const source=cups.find(o=>o.id===+p.id)
        check(source&&source.version===p.version,'Actualizá la copa de origen')
        const list=series(source,p)
        check(!list.some(o=>cups.some(x=>x.date===o.date&&x.name.toLowerCase()===o.name.toLowerCase())),'Ya existe una fecha con ese nombre y horario')
        db.exec('BEGIN')
        try{
          const ids=list.map(o=>add.run(JSON.stringify(o)).lastInsertRowid)
          record(list[0].name+' · Copas '+ids.join(', '))
          db.exec('COMMIT')
          return send({ids})
        }catch(e){db.exec('ROLLBACK');throw e}
      }
      if(['avatar','emblem'].includes(p.action)){community.upload(user,p);return send({ok:true})}
      if(['profile','club','invite','accept','captain','bench','depart','penalty','revoke'].includes(p.action)){
        community.change(user,p);record(p.person||p.key)
        return send({ok:true})
      }
      if(p.action==='backup'){
        check(user==='admin'&&path!==':memory:')
        const file=basename(snapshot(db,join(dirname(path),'copias')));record(file);return send({file})
      }
      if(p.action==='logout')sessions.delete(key)
      else if(p.action==='create'||p.action==='practice'){
        check(user==='admin')
        const cup=p.action==='practice'?practice():create(p)
        const id=add.run(JSON.stringify(cup)).lastInsertRowid
        record('#'+id+' · '+cup.name);return send({id})
      } else {
        // No await between reading and saving. One local Node process owns this database.
        const row=db.prepare('SELECT data FROM cups WHERE id=?').get(+p.id)
        check(row,'Torneo inexistente')
        const c=JSON.parse(row.data)
        // Cada operación se valida también en apply contra la copa recién leída.
        // No invalidar una sala por actividad en otra ni una inscripción por otra.
        const game=c.games[p.game], team=c.teams[p.team]
        const independent=['chat','report','present','requestPause','side','redeem','ticket','reply'].includes(p.action)
          || (['join','wait'].includes(p.action)&&Number.isInteger(p.version)&&p.version>=(c.entryVersion??0)&&p.version<c.version)
          || (p.action==='ban'&&game&&p.turn===game.bans.length)
          || (p.action==='ready'&&team&&team.owner===user&&p.wasReady===team.ready&&p.teamName===team.name)
        check(independent||p.version===c.version,'La copa cambió. Revisá el estado y volvé a intentar.')
        const entry=['join','wait'].includes(p.action)?community.roster(user,c,p):null
        apply(c,p,user)
        if(entry)Object.assign((p.action==='join'?c.teams:c.queue).at(-1),entry)
        if(p.action!=='chat')c.version++
        if(['edit','rules'].includes(p.action))c.entryVersion=c.version
        db.prepare('UPDATE cups SET data=? WHERE id=?').run(JSON.stringify(c),+p.id)
        record('#'+Number(p.id)+' · '+c.name+' · '+(p.action==='chat'?'Sala '+(+p.game+1):c.log[0]?.label||''))
      }
      send({ok:true})
    }catch(err){
      res.statusCode=400
      res.end(JSON.stringify({error:err.constructor===Error&&!err.code?err.message:'Solicitud inválida'}))
    }
  })
  const pending=db.prepare("SELECT id,data FROM cups WHERE json_extract(data,'$.auto')=1 OR json_extract(data,'$.seconds')>0")
  function tick(){
    for(const row of pending.all()){
      const c=JSON.parse(row.data)
      if(scheduled(c)||advance(c)){
        c.version++
        db.prepare('UPDATE cups SET data=? WHERE id=?').run(JSON.stringify(c),row.id)
      }
    }
  }
  tick()
  const timer=setInterval(tick,5000)
  timer.unref()
  server.on('close',()=>{clearInterval(timer);db.close()})
  return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  mkdirSync('data',{recursive:true})
  app('data/overtime.sqlite').on('error',err=>{
    if(err.code!=='EADDRINUSE')throw err
    console.error('El puerto 4317 ya está ocupado. Si Overtime está abierto, cerrá su consola antes de reiniciar.')
    process.exitCode=1
  }).listen(4317,'127.0.0.1',()=>console.log('Overtime • http://127.0.0.1:4317 • Configuración inicial del administrador en Cuentas.cmd.'))
}

