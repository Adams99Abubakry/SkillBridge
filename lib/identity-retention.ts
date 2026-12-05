import { row,rows,run,transaction,withMutation } from './db'
import { discardIdentityEvidence } from './identity-files'

export async function expireIdentityEvidence(){
 const now=Date.now()
 const locations=await withMutation(async()=>transaction(()=>{
  const records=rows(`SELECT e.location FROM identity_evidence e JOIN identity_checks i ON i.id=e.check_id WHERE i.expires<=?`,now)
  if(records.length)run('DELETE FROM identity_evidence WHERE check_id IN (SELECT id FROM identity_checks WHERE expires<=?)',now)
  if(row('SELECT owner FROM identity_challenges WHERE expires<=? LIMIT 1',now))run('DELETE FROM identity_challenges WHERE expires<=?',now)
  return records.map(record=>record.location).filter(Boolean)
 }))
 await discardIdentityEvidence(locations)
}
