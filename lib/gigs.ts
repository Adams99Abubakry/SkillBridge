import { rows } from './db'
import { identityStatus } from './identity'
export function shortGigs(search=''){
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos'}).format(new Date())
 return rows(`SELECT p.id,p.owner,p.title,p.skills,p.category,p.currency,p.budget,g.hours,g.hourly_rate
  FROM short_gigs g JOIN projects p ON p.id=g.project
  WHERE p.status='Open' AND p.deadline>=? AND (p.title LIKE ? OR p.skills LIKE ?) ORDER BY p.created DESC LIMIT 60`,date,'%'+search+'%','%'+search+'%')
  .filter(item=>identityStatus(item.owner).document)
}
