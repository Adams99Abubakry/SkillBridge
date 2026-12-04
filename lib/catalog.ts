export type Question = {prompt:string; options?:string[]; answer?:number; explanation?:string}
const q=(prompt:string,correct:string,alternatives:string[],explanation:string):Question=>({prompt,options:[correct,...alternatives],answer:0,explanation})
export const catalog = [
  {id:'javascript',skill:'JavaScript',level:'Foundation',format:'Quiz',title:'JavaScript fundamentals',detail:'Test your understanding of modern JavaScript, from values and arrays to asynchronous execution.',duration:0,questions:[
    q('What does Array.prototype.map return?','A new array of transformed values',['The input array after mutation','Only the matching items','A single accumulated value'],'map returns a new array containing the callback result for each visited element.'),
    q('What does === compare?','Values without type coercion',['Only the operand types','Values after string conversion','Object properties recursively'],'Strict equality does not coerce operands. Objects compare by identity.'),
    q('What does an async function always return?','A promise',['A generator','An object literal','A synchronous value'],'An async function wraps its return value in a promise.'),
    q('Where is a let binding visible?','Within its containing block',['Throughout any module that imports the file','Only outside the current function','On the global object'],'let is block-scoped and becomes available after initialization.'),
    q('What does Promise.allSettled report?','The outcome of every input promise',['Only the first rejected reason','The first successful value','An empty object as soon as an input rejects'],'It returns the final status and value or reason of every input.'),
    q('What does the spread syntax do in an object literal?','Copies own enumerable properties into the new object',['Recursively clones nested objects','Copies inherited properties by default','Freezes each property'],'Object spread copies own enumerable properties and leaves nested references shared.'),
    q('What does JSON.parse do with invalid JSON?','Throws a SyntaxError',['Returns the original input','Returns the nearest valid object','Returns false'],'Invalid JSON is reported as a SyntaxError.'),
    q('What is a closure?','A function with access to its lexical environment',['A loop that ends early','A method that clears a promise','An immutable object'],'Closures let functions retain access to variables in the scope where they were created.')
  ]},
  {id:'data',skill:'Data Analysis',level:'Foundation',format:'Quiz',title:'Data analysis essentials',detail:'Check your grasp of measurement, sampling and communicating findings.',duration:600,questions:[
    q('Which statistic is usually less sensitive to extreme outliers?','Median',['Mean','Range','Maximum'],'The median depends on rank, not the magnitude of extreme observations.'),
    q('What is a common source of selection bias?','Recruiting only people who volunteer from one channel',['Checking missing values','Documenting sampling methods','Using a random sample'],'Volunteers from one channel can differ systematically from the target population.'),
    q('Which chart best shows change over regular time intervals?','A line chart',['A pie chart','A treemap','A single histogram'],'Line charts display ordered changes across time.'),
    q('What is the purpose of a primary key?','Uniquely identify each row',['Sort text alphabetically','Aggregate a measure','Replace every foreign key'],'A primary key uniquely identifies a record.'),
    q('What should you do first when two teams report different conversion rates?','Compare definitions, time windows, and populations',['Average their reported rates','Choose the percentage with more decimals','Drop whichever report is older'],'Align the definitions and observations before comparing the results.'),
    q('Which number should accompany a reported percentage?','The relevant sample size or denominator',['The most recent unrelated metric','A rounded random value','The number of colors in the chart'],'The denominator gives context about reliability and scale.'),
    q('Why might a random sample be stratified?','To preserve representation across known groups',['To avoid collecting data','To remove changes over time','To force different values into the same category'],'Stratification samples separately within groups researchers need to represent.'),
    q('What can a correlation alone establish?','An association',['A causal mechanism','A guaranteed forecast','A representative sample'],'Causality needs additional evidence and design.')
  ]},
  {id:'design',skill:'UI/UX Design',level:'Intermediate',format:'Practical',title:'Design an accessible onboarding flow',detail:'Submit a prototype or annotated portfolio case study for human rubric review.',duration:0,questions:[{prompt:'Design an onboarding flow for a tool that helps first-time job seekers build a portfolio. Share a link to your work and explain your research assumptions, accessibility choices, and test plan.'}]},
  {id:'product',skill:'Product Management',level:'Intermediate',format:'Written',title:'Product decision case study',detail:'Explain how you would prioritize and measure a product improvement. A human reviewer evaluates submissions.',duration:0,questions:[{prompt:'A job marketplace has many signups but few completed applications. Explain how you would diagnose the problem, prioritize an experiment, and decide whether to ship it.'}]},
  {id:'interview',skill:'JavaScript',level:'Intermediate',format:'Interview',title:'JavaScript technical interview',detail:'Practice a turn-based technical interview. Use the microphone where supported or type your answers. Submissions require human review.',duration:0,questions:[{prompt:'How would you coordinate several independent API calls and report partial failures to users?'}]},
]
export const skillGroups:Record<string,string[]> = {
  'Software development':['JavaScript','TypeScript','React','Python','SQL'],
  'Data and AI':['Data Analysis','Machine Learning','Artificial Intelligence'],
  'Design and product':['UI/UX Design','Product Management','User Research'],
  'Business and communication':['Digital Marketing','Business Administration','Technical Writing','Project Management'],
  'Technical and operations':['Cybersecurity','Engineering','Cloud Computing','Customer Support'],
}
