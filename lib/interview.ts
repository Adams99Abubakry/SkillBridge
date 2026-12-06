// Historical transcripts remain readable after voice assessments were retired.
export type InterviewJudgment = 'supported'|'contradicted'|'incomplete'|'unavailable'
export type InterviewTurn = {prompt:string;answer:string;judgment?:InterviewJudgment;skillCheck?:string;code?:string}
