import { mkdirSync,writeFileSync } from 'node:fs'
import { gigSource } from '../lib/gigs'
import { rows } from '../lib/db'
import { expireIdentityEvidence } from '../lib/identity-retention'
import { syncJobs } from '../lib/job-feeds'
expireIdentityEvidence().catch(()=>console.error('Identity evidence cleanup deferred')).then(()=>syncJobs(true)).then(count=>{
 console.log(count,'external listings checked')
 if(!process.argv.includes('--snapshot'))return
 const listings=rows('SELECT id,organization,title,location,work,kind,level,skills,industry,source,url,checked,created FROM jobs WHERE active=1 AND source IS NOT NULL AND source<>? AND company IS NULL ORDER BY created DESC,id',gigSource)
 if(!listings.length)throw new Error('No official listings to snapshot')
 mkdirSync('content',{recursive:true})
 const snapshot=listings.map(job=>JSON.stringify({...job,detail:'Read the complete job description and location requirements on the employer’s website.'}))
 writeFileSync('content/official-jobs.json','[\n'+snapshot.join(',\n')+'\n]\n')
})
