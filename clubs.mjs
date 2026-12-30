import {randomBytes,randomUUID} from 'node:crypto'
import {check,field} from './engine.mjs'
const day=86400000
export function directory(db){
  db.exec('CREATE TABLE IF NOT EXISTS community(id INTEGER PRIMARY KEY, data TEXT NOT NULL)')
  const read=()=>JSON.parse(db.prepare('SELECT data FROM community WHERE id=1').get()?.data||'{"people":[],"clubs":[],"penalties":[]}')
  const save=d=>db.prepare('INSERT OR REPLACE INTO community VALUES(1,?)').run(JSON.stringify(d))
  const blocked=(d,id)=>d.penalties.some(x=>x.id===id&&!x.revoked&&x.until>Date.now())
  db.exec('CREATE TABLE IF NOT EXISTS pictures(id TEXT PRIMARY KEY, bytes BLOB NOT NULL)')
  function picture(id){return db.prepare('SELECT bytes FROM pictures WHERE id=?').get(id)?.bytes}
  function upload(user,p){
    const d=read()
    const entity=p.action==='avatar'?d.people.find(x=>x.id===user):d.clubs.find(t=>t.captain===user)
    check(entity)
    savePicture(d,entity,p)
  }
  function savePicture(d,entity,p){
    check(typeof p.image==='string')
    const bytes=Buffer.from(p.image,'base64')
    const size=512
    check(bytes.length<=(size===144?150000:1150000)&&bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&bytes.length>32&&bytes.readUInt32BE(16)===size&&bytes.readUInt32BE(20)===size,'Imagen inválida')
    entity.picture=randomUUID()
    db.exec('BEGIN')
    try{
      db.prepare('INSERT OR REPLACE INTO pictures VALUES(?,?)').run(entity.id,bytes)
      save(d)
      db.exec('COMMIT')
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  function moderate({id,field,version}){
    check(['picture','banner'].includes(field)&&typeof version==='string'&&version)
    const d=read()
    const entity=[...d.people,...d.clubs].find(x=>x.id===id)
    check(entity&&entity[field]===version,'La imagen cambió. Actualizá antes de continuar.')
    delete entity[field]
    db.exec('BEGIN')
    try{
      if(field==='picture')db.prepare('DELETE FROM pictures WHERE id=?').run(id)
      else db.prepare('DELETE FROM media WHERE id=?').run(version)
      save(d)
      db.exec('COMMIT')
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  function account(key){
    if(!key.includes('@'))return key
    const d=read()
    let me=d.people.find(x=>x.email===key)
    if(!me){
      const id=randomUUID()
      me={id,email:key,nick:'Jugador-'+id.slice(0,8),bio:'',steam:'',history:[],icon:'Fuego'}
      d.people.push(me);save(d)
    }
    return me.id
  }
  function state(user){
    const d=read()
    const people=d.people.map(({email,steam,...p})=>p.id===user||user==='admin'?{...p,email,steam}:p)
    const clubs=d.clubs.map(({invite,...t})=>t.captain===user?{...t,invite}:t)
    return {people,clubs,penalties:d.penalties.filter(x=>x.id===user||user==='admin')}
  }
  function change(user,p){
    const d=read(),me=d.people.find(x=>x.id===user)
    const club=d.clubs.find(t=>t.members.includes(user))
    const owner=club?.captain===user
    const unique=(a,b)=>a.toLowerCase()!==b.toLowerCase()
    const now=Date.now()
    if(p.action==='penalty'){
      check(user==='admin'&&d.people.some(x=>x.id===p.person))
      check([0,1,7,30].includes(+p.days))
      d.penalties.unshift({key:randomUUID(),id:p.person,reason:field(p.text,240),time:now,until:now+day*Number(p.days)})
    }else if(p.action==='revoke'){
      const x=d.penalties.find(x=>x.key===p.key)
      check(user==='admin'&&x&&!x.revoked)
      x.revoked=now
    }else{
      check(me,'Usá una cuenta de correo para gestionar un equipo')
      if(p.action==='removePhoto'){
        delete me.picture
        db.prepare('DELETE FROM pictures WHERE id=?').run(me.id)
      }else if(p.action==='teamBanner'){
        check(owner)
        club.banner=p.banner
      }else if(p.action==='profile'){
        const nick=field(p.nick,22)
        check(d.people.every(x=>x===me||unique(nick,x.nick)),'Nickname ocupado')
        check(!p.steam||/^7656\d{13}$/.test(p.steam),'Ingresá los 17 dígitos de SteamID64')
        check(['Fuego','Rayo','Estrella','Escudo'].includes(p.icon))
        const country=p.country?field(p.country,2).toUpperCase():''
        check(!country||/^[A-Z]{2}$/.test(country),'Usá el código de país de dos letras.')
        Object.assign(me,{nick,country,steam:p.steam||'',bio:p.bio?field(p.bio,200):'',icon:p.icon})
      }else if(p.action==='club'){
        check(!club&&!blocked(d,user))
        const name=field(p.name),tag=field(p.tag,5).toUpperCase()
        check(/^[A-Z0-9]{2,5}$/.test(tag),'Usá 2 a 5 letras o números')
        check(d.clubs.every(t=>unique(name,t.name)&&t.tag!==tag),'Nombre o sigla ocupados')
        check(['Fuego','Rayo','Estrella','Escudo'].includes(p.icon))
        d.clubs.push({id:randomUUID(),name,tag,icon:p.icon,captain:user,members:[user],bench:[]})
        me.history.unshift({name,since:now})
        if(p.image)return savePicture(d,d.clubs.at(-1),p)
      }else if(p.action==='invite'){
        check(owner&&!blocked(d,user))
        club.invite={code:randomBytes(24).toString('hex'),expires:now+day}
      }else if(p.action==='accept'){
        const t=d.clubs.find(x=>x.invite&&x.invite.code===p.invitation)
        check(t&&t.invite.expires>now,'Invitación vencida o ya utilizada')
        check(!club&&!blocked(d,user)&&t.members.length<7,'Ya tenés equipo, hay una suspensión o no quedan lugares')
        if(t.members.length-t.bench.length>=5)t.bench.push(user)
        t.members.push(user);delete t.invite
        me.history.unshift({name:t.name,since:now})
      }else{
        check(club&&club.members.includes(p.person))
        const id=p.person
        if(p.action==='depart'){
          check((owner||id===user)&&id!==club.captain,'Transferí la capitanía antes de salir')
          club.members=club.members.filter(x=>x!==id)
          club.bench=club.bench.filter(x=>x!==id)
          d.people.find(x=>x.id===id).history[0].until=now
        }else{
          check(owner&&id!==user)
          if(p.action==='captain'){
            check(!club.bench.includes(id),'Elegí a un titular')
            club.captain=id;delete club.invite
          }else if(p.action==='bench'){
            if(club.bench.includes(id)){
              check(club.members.length-club.bench.length<5,'Pasá primero un titular al banco')
              club.bench=club.bench.filter(x=>x!==id)
            }else club.bench.push(id)
          }else check(false)
        }
      }
    }
    save(d)
  }
  function roster(user,c,p){
    const d=read()
    check(!blocked(d,user),'Cuenta suspendida')
    if(!d.people.some(x=>x.id===user))return
    const t=d.clubs.find(x=>x.captain===user)
    check(t,'Solo puede inscribir el capitán')
    const ids=[user,...t.members.filter(x=>x!==user&&!t.bench.includes(x))]
    check(ids.length===5,'Necesitás cinco titulares')
    const entries=c.teams.concat(c.queue||[])
    check(!entries.some(e=>e.club===t.id||e.ids?.some(id=>ids.includes(id))),'Equipo o titular ya inscripto')
    check(!ids.some(id=>blocked(d,id)),'Hay un titular suspendido')
    p.name=t.name
    ids.forEach((id,i)=>p['player'+i]=d.people.find(x=>x.id===id).nick)
    return {club:t.id,ids}
  }
  return {account,state,change,roster,upload,picture,moderate}
}
