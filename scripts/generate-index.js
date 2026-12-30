/**
 * 扫描 public/recipes/ 目录，读取每个菜谱的 Front Matter，
 * 生成 public/recipes-index.json 供前端加载。
 *
 * 使用：node scripts/generate-index.js
 */

import { readdir, readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const recipesDir = join(__dirname, '../public/recipes')
const outputFile = join(__dirname, '../public/recipes-index.json')

const CATEGORY_ORDER = ['海鲜', '家常', '汤', '冷菜', '酱料']

function parseFrontMatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!match) return {}

  const meta = {}
  const lines = match[1].split('\n')

  for (const line of lines) {
    const colonIdx = line.indexOf(':')
    if (colonIdx === -1) continue
    const key = line.slice(0, colonIdx).trim()
    const rawValue = line.slice(colonIdx + 1).replace(/\s*#.*$/, '').trim()

    if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      meta[key] = rawValue
        .slice(1, -1)
        .split(',')
        .map(s => s.trim().replace(/['"]/g, ''))
        .filter(Boolean)
    } else if (rawValue !== '' && !isNaN(rawValue)) {
      meta[key] = Number(rawValue)
    } else {
      meta[key] = rawValue
    }
  }

  return meta
}

function inferCategory(meta) {
  if (typeof meta.category === 'string' && meta.category.trim()) {
    return meta.category.trim()
  }
  const tags = Array.isArray(meta.tags) ? meta.tags : []
  for (const category of CATEGORY_ORDER) {
    if (tags.includes(category)) return category
  }
  return '家常'
}

function extractIngredients(raw) {
  const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
  const ingredients = []
  const seen = new Set()
  let inIngredients = false
  let inPrep = false

  for (const line of body.split(/\r?\n/)) {
    if (/^##\s+/.test(line)) {
      inIngredients = /^##\s+食材\s*$/.test(line)
      inPrep = false
      continue
    }
    if (!inIngredients) continue
    if (/^###\s+/.test(line)) {
      inPrep = /^###\s+预处理\s*$/.test(line)
      continue
    }
    if (inPrep) continue

    const match = line.match(/^\s*[-*]\s+(.+)/)
    if (!match) continue
    const text = match[1]
      .replace(/\*\*/g, '')
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .trim()
    if (!text || seen.has(text)) continue
    seen.add(text)
    ingredients.push(text)
  }

  return ingredients
}

async function generateIndex() {
  let entries
  try {
    entries = await readdir(recipesDir, { withFileTypes: true })
  } catch {
    console.error(`找不到目录：${recipesDir}`)
    process.exit(1)
  }

  const recipes = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue

    const mdPath = join(recipesDir, entry.name, 'index.md')
    try {
      const raw = await readFile(mdPath, 'utf-8')
      const meta = parseFrontMatter(raw)

      // 优先使用 front matter 里的外链；没有外链时再扫描目录下的 mp4
      let video = typeof meta.video === 'string' && meta.video.trim() ? meta.video.trim() : null
      if (!video) {
        const dirFiles = await readdir(join(recipesDir, entry.name))
        const mp4Files = dirFiles.filter(f => f.toLowerCase().endsWith('.mp4'))
        if (mp4Files.length === 1) {
          video = mp4Files[0]
        } else if (mp4Files.length > 1) {
          mp4Files.sort()
          video = mp4Files[0]
          console.warn(`⚠️ ${entry.name} 下有多个 mp4，取第一个：${video}`)
        }
      }

      recipes.push({
        id: entry.name,
        title: meta.title || entry.name,
        category: inferCategory(meta),
        tags: Array.isArray(meta.tags) ? meta.tags : [],
        ingredients: extractIngredients(raw),
        time: meta.time || null,
        difficulty: meta.difficulty || null,
        servings: meta.servings || null,
        cover: meta.cover || null,
        video,
      })
    } catch {
      console.warn(`跳过 ${entry.name}：找不到 index.md`)
    }
  }

  await writeFile(outputFile, `${JSON.stringify(recipes, null, 2)}\n`, 'utf-8')
  console.log(`✅ 已生成菜谱索引，共 ${recipes.length} 个菜谱`)
  recipes.forEach(r => console.log(`   - ${r.title}`))
}

generateIndex().catch(console.error)
