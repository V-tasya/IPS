import { defineConfig } from 'orval'

const spec = process.env.ORVAL_SPEC ?? '../backend/openapi.yaml'

export default defineConfig({
  ips: {
    input: {
      target: spec
    },
    output: {
      mode: 'tags-split',
      target: './src/api/generated',
      schemas: './src/api/generated/model',
      client: 'react-query',
      httpClient: 'axios',
      clean: true,
      override: {
        mutator: {
          path: './src/api/client.ts',
          name: 'customInstance'
        }
      }
    }
  },
  ipsZod: {
    input: {
      target: spec
    },
    output: {
      mode: 'tags-split',
      client: 'zod',
      target: './src/api/generated',
      fileExtension: '.zod.ts'
    }
  }
})
