import next from 'eslint-config-next/core-web-vitals'
import {defineConfig,globalIgnores} from 'eslint/config'
export default defineConfig([...next,globalIgnores(['.next/**','.next-test/**','.next-prod/**','playwright-report/**','test-results/**','next-env.d.ts'])])
