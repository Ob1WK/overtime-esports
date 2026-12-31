import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {check} from './engine.mjs'
import {DatabaseSync} from 'node:sqlite'
import {pathToFileURL} from 'node:url'
const derive=promisify(scrypt)
const options={N:131072,r:8,p:1,maxmem:192*1024*1024}
export function credentials(db){
  db.exec('CREATE TABLE IF NOT EXISTS credentials(email TEXT PRIMARY KEY, account TEXT UNIQUE NOT NULL, salt BLOB NOT NULL, digest BLOB NOT NULL)')
  const lookup=db.prepare('SELECT * FROM credentials WHERE email=?')
  const create=db.prepare('INSERT INTO credentials VALUES(?,?,?,?)')
  const people=()=>JSON.parse(db.prepare('SELECT data FROM community WHERE id=1').get()?.data||'{"people":[]}').people
  const failures=new Map()
  // Limitar el trabajo costoso a dos accesos y atender el resto por orden.
  const waiting=[]
  let busy=0
  return async function authenticate(input,createPlayer,localAccount){
    const email=typeof input.email==='string'?input.email.trim().toLowerCase():''
    const password=input.password
    check(email.length<=120&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Ingresá un correo válido.')
    check(typeof password==='string'&&password.length>=12&&password.length<=128,'Usá una contraseña de 12 a 128 caracteres.')
    if(busy<2)busy++
    else{
      check(waiting.length<48,'Hay otros accesos en curso. Reintentá en unos segundos.')
      await new Promise(resolve=>waiting.push(resolve))
    }
    try{return await verify(input,createPlayer,localAccount,email,password)}
    finally{
      if(waiting.length)waiting.shift()()
      else busy--
    }
  }
  async function verify(input,createPlayer,localAccount,email,password){
    const now=Date.now()
    for(const [address,item] of failures)if(item.until<=now)failures.delete(address)
    const attempt=failures.get(email)||{count:0,until:now+300000}
    check(attempt.count<6,'Demasiados intentos. Esperá cinco minutos.')
    const old=lookup.get(email),salt=old?.salt||randomBytes(16)
    const digest=await derive(password,salt,64,options)
    if(input.action==='login'){
      if(!old||!timingSafeEqual(old.digest,digest)){
        attempt.count++;failures.set(email,attempt)
        throw Error('Correo o contraseña incorrectos.')
      }
      failures.delete(email)
      return old.account
    }
    db.exec('BEGIN IMMEDIATE')
    try{
      check(!lookup.get(email),'Correo no disponible. Intentá ingresar.')
      const existing=people().find(p=>p.email===email)
      check(!existing||localAccount===existing.id,'Perfil anterior. Configurá la contraseña desde Cuentas.cmd en el equipo local.')
      const account=localAccount||createPlayer(email)
      check(!db.prepare('SELECT 1 FROM credentials WHERE account=?').get(account),'Esa cuenta ya está configurada.')
      create.run(email,account,salt,digest)
      db.exec('COMMIT')
      return account
    }catch(e){db.exec('ROLLBACK');throw e}
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const db=new DatabaseSync('data/overtime.sqlite')
  try{
    let data=''
    process.stdin.setEncoding('utf8')
    for await(const chunk of process.stdin)data+=chunk
    const input=JSON.parse(data)
    const email=input.email.trim().toLowerCase()
    const d=JSON.parse(db.prepare('SELECT data FROM community WHERE id=1').get()?.data||'{"people":[]}')
    let id='admin'
    if(input.mode==='2'){
      id=d.people.find(p=>p.email===email)?.id
      check(id,'No existe un perfil anterior con ese correo.')
    }else if(input.mode==='3'){
      id=input.alias.trim().toLowerCase()
      check(id!=='admin'&&/^[a-z0-9_-]{3,24}$/.test(id)&&db.prepare('SELECT data FROM cups').all().some(row=>JSON.parse(row.data).teams.some(t=>t.owner===id)),'Alias de capitán inexistente.')
    }else check(input.mode==='1','Opción inválida.')
    await credentials(db)({email,password:input.password},null,id)
    console.log('Cuenta configurada. Ya podés ingresar en Mi panel.')
  }catch(e){console.error(e.message);process.exitCode=1}finally{db.close()}
}
