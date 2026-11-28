import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.cwd()
const sourceRoot = join(root, 'src')

function walk(directory) {
  const results = []
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry)
    if (statSync(path).isDirectory()) {
      results.push(...walk(path))
    } else if (path.endsWith('.tsx')) {
      results.push(path)
    }
  }
  return results
}

const files = walk(sourceRoot)
const issues = []

for (const file of files) {
  const source = readFileSync(file, 'utf8')
  const inputs = source.match(/<input\b[\s\S]*?\/>/g) ?? []
  for (const tag of inputs) {
    if (!/aria-label=|id=|type="checkbox"/.test(tag)) {
      issues.push(`${relative(root, file)}: input without aria-label or id: ${tag.replace(/\s+/g, ' ').slice(0, 160)}`)
    }
  }
  const images = source.match(/<img\b[\s\S]*?\/>/g) ?? []
  for (const tag of images) {
    if (!/alt=/.test(tag)) {
      issues.push(`${relative(root, file)}: img without alt`)
    }
  }
  const anchors = source.match(/<a\b[^>]*>\s*<\/a>/g) ?? []
  if (anchors.length) {
    issues.push(`${relative(root, file)}: empty anchor`)
  }
}

console.log(`Accessibility gate checked ${files.length} TSX files.`)
if (issues.length) {
  console.log(`${issues.length} static issue(s):`)
  for (const issue of issues) {
    console.log(`- ${issue}`)
  }
  process.exit(1)
}
console.log('Static gate passed. Manual screen reader, keyboard and zoom checks are still required.')
