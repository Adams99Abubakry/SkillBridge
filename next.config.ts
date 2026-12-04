import type { NextConfig } from 'next'
const config: NextConfig = {
  poweredByHeader:false,
  outputFileTracingIncludes:{'/*':['./lib/schema.sql','./content/official-jobs.json']},
  distDir:process.env.SKILLBRIDGE_DIST_DIR || '.next',
  async headers(){return [{source:'/:path*',headers:[
    {key:'X-Content-Type-Options',value:'nosniff'},
    {key:'X-Frame-Options',value:'DENY'},
    {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
    {key:'Permissions-Policy',value:'camera=(), microphone=(self), geolocation=()'}
  ]}]}
}
export default config
