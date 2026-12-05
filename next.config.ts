import type { NextConfig } from 'next'
const config: NextConfig = {
  poweredByHeader:false,
  serverExternalPackages:['onnxruntime-node'],
  outputFileTracingExcludes:{'/*':['./node_modules/onnxruntime-node/bin/**/win32/**/*','./node_modules/onnxruntime-node/bin/**/darwin/**/*','./node_modules/onnxruntime-node/bin/**/linux/arm64/**/*','./node_modules/onnxruntime-node/bin/**/libonnxruntime_providers_cuda.so','./node_modules/onnxruntime-node/bin/**/libonnxruntime_providers_tensorrt.so']},
  outputFileTracingIncludes:{'/*':['./lib/schema.sql','./content/official-jobs.json'],'/api/action':['./node_modules/onnxruntime-node/bin/**/linux/x64/libonnxruntime.so*']},
  distDir:process.env.SKILLBRIDGE_DIST_DIR || '.next',
  async headers(){return [{source:'/:path*',headers:[
    {key:'X-Content-Type-Options',value:'nosniff'},
    {key:'Content-Security-Policy',value:"object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"},
    {key:'X-Frame-Options',value:'DENY'},
    {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
    {key:'Permissions-Policy',value:'camera=(self), microphone=(self), geolocation=()'}
  ]}]}
}
export default config
