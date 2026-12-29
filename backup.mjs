import {DatabaseSync} from 'node:sqlite'
import {existsSync,mkdirSync,copyFileSync,constants} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {pathToFileURL} from 'node:url'
import {randomUUID} from 'node:crypto'

export function verify(file){
  const db=new DatabaseSync(file,{readOnly:true})
  try{
    if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('La base no pasó la comprobación de integridad.')
    const rows=db.prepare('SELECT id,data FROM cups').all()
    for(const row of rows){
      const c=JSON.parse(row.data)
      if(!c.name||!['games','teams','tickets','log'].every(k=>Array.isArray(c[k])))throw Error('Formato de torneo inválido.')
    }
    return rows.length
  }finally{db.close()}
}
export function snapshot(db,folder){
  mkdirSync(folder,{recursive:true})
  const path=join(folder,new Date().toISOString().replaceAll(':','-')+'-'+randomUUID().slice(0,8)+'.sqlite')
  db.prepare('VACUUM INTO ?').run(path)
  verify(path)
  return path
}
export function restore(source,dest){
  if(existsSync(dest))throw Error('Ya existe una base. Cerrá el servidor y guardá la base actual en otra carpeta antes de restaurar.')
  verify(source)
  mkdirSync(dirname(dest),{recursive:true})
  copyFileSync(source,dest,constants.COPYFILE_EXCL)
  return verify(dest)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const file=resolve('data/overtime.sqlite')
  try{
    if(process.argv[2]==='restore'&&process.argv[3]){
      console.log('Torneos recuperados:',restore(resolve(process.argv[3]),file))
    }else if(!process.argv[2]){
      if(!existsSync(file))throw Error('Primero iniciá Overtime para crear una base local.')
      const db=new DatabaseSync(file,{readOnly:true})
      try{console.log('Copia verificada:',snapshot(db,resolve('data/copias')))}finally{db.close()}
    }else throw Error('Uso: node backup.mjs o node backup.mjs restore "ruta"')
  }catch(e){console.error(e.message);process.exitCode=1}
}
