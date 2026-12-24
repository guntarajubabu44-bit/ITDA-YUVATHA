import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import openapiTS, { astToString } from 'openapi-typescript'
import { openApiSpec } from '../../Backend/src/docs/openapi.js'

const output = fileURLToPath(new URL('../src/services/generated/api.d.ts', import.meta.url))
await mkdir(path.dirname(output), { recursive: true })
const ast = await openapiTS(openApiSpec)
await writeFile(output, `${astToString(ast)}\n`)
