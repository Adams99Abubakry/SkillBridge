// The public catalog can run on Vercel without a database connection.
export const catalogOnly=process.env.VERCEL==='1'
