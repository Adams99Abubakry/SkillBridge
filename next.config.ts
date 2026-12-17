import type { NextConfig } from 'next'
const config: NextConfig = {
  poweredByHeader:false,
  serverExternalPackages:['pdfkit'],
  outputFileTracingIncludes:{
    '/*':['./lib/schema.sql','./content/official-jobs.json'],
    '/api/credentials/*/certificate':['./public/email-logo.png','./lib/certificate-assets/*.ttf','./node_modules/pdfkit/js/data/**/*'],
  },
  distDir:process.env.SKILLBRIDGE_DIST_DIR || '.next',
  async headers(){return [{source:'/:path*',headers:[
    {key:'X-Content-Type-Options',value:'nosniff'},
    {key:'Content-Security-Policy',value:"object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"},
    {key:'X-Frame-Options',value:'DENY'},
    {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
    {key:'Permissions-Policy',value:'camera=(self), microphone=(), geolocation=()'}
  ]},{source:'/SkillBridge-Product-Tour.mp4',headers:[
    {key:'Content-Disposition',value:'attachment; filename="SkillBridge-Product-Tour.mp4"'},
  ]}]}
}
export default config
