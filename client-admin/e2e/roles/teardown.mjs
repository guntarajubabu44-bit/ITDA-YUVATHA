import { removeSeedFiles } from './seed.mjs'

export default function teardown() {
  removeSeedFiles()
}
