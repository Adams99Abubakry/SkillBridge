export const blobDatabase=process.env.VERCEL==='1'&&Boolean(process.env.BLOB_READ_WRITE_TOKEN&&process.env.SKILLBRIDGE_STATE_KEY)
export const catalogOnly=process.env.VERCEL==='1'&&!blobDatabase
