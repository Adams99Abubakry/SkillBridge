export const STANDARD_QUIZ_MINUTES=35
export const JAVASCRIPT_QUIZ_MINUTES=50
export const QUIZ_DELIVERY_GRACE_MS=10_000

export function assessmentMinutes(template:string){
 return template==='quiz-software'?JAVASCRIPT_QUIZ_MINUTES:STANDARD_QUIZ_MINUTES
}
