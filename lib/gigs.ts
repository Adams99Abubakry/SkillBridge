import { rows } from './db'

export const gigSource='https://www.freelancer.com/api/projects/0.1/projects/active/'
export const gigKinds=['Fixed-price gig','Hourly gig'] as const

export function externalGigs(search='',category='',limit=60){
 const term='%'+search+'%'
 return rows(`SELECT id,title,organization,industry,min,max,currency,kind FROM jobs
  WHERE active=1 AND source=? AND checked>=? AND (title LIKE ? OR skills LIKE ? OR detail LIKE ?)
  AND industry LIKE ? ORDER BY created DESC,id LIMIT ?`,
 gigSource,Date.now()-30*60*1000,term,term,term,'%'+category+'%',limit)
}
