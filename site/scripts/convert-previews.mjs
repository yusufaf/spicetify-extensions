#!/usr/bin/env node
// Turns a finished theme sweep (tools/skills/skills/spicetify-theme-matrix) into the
// images and data behind an extension's Themes page.
//
// Usage: node scripts/convert-previews.mjs <slug> <run-dir>
//
// Look at every image first: they are published. Captures that need a verdict get
// `result: null`, which fails the site build until someone fills it in. The sweep's
// own reasons are for developers, so they are printed here, not published.
//
// The gallery shows one page of Spotify, so a spec with several surfaces uses its first.

import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { previewEntry } from '../src/lib/previewEntry.mjs'

const MAX_WIDTH = 1400
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const [slug, runDir] = process.argv.slice(2)
if (!/^[a-z0-9-]+$/.test(slug ?? '') || !runDir) throw new Error('usage: convert-previews.mjs <slug> <run-dir>')

const report = JSON.parse(await readFile(path.join(runDir, 'report.json'), 'utf8'))
const surface = report.elements[0].surface
const shotOf = (cell) => cell.shots[surface]
const stock = report.cells.find((cell) => cell.theme === 'stock')
if (!report.finished || report.notes.some((note) => /^(aborted|stopped)/.test(note))) throw new Error('the sweep did not finish')
if (!stock || !shotOf(stock)) throw new Error('the sweep has no image without a theme')

const imagesDir = path.join(ROOT, 'public', 'previews', slug)
await rm(imagesDir, { force: true, recursive: true })
await mkdir(imagesDir, { recursive: true })

async function convert(cell) {
    const shot = shotOf(cell)
    if (!shot) return null
    const image = `${shot.split('--').slice(0, 2).join('--')}.webp`
    await sharp(path.join(runDir, shot)).resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality: 85 }).toFile(path.join(imagesDir, image))
    return image
}

const dataFile = path.join(ROOT, 'src', 'data', 'previews', `${slug}.json`)
const previous = existsSync(dataFile) ? JSON.parse(await readFile(dataFile, 'utf8')) : null

for (const { name } of previous?.themes ?? []) {
    if (!report.themes.some((theme) => theme.name === name)) console.warn(`WARNING: ${name} is not in this sweep and leaves the page`)
}

async function capture(cell, themeName) {
    const before = previous?.themes.find((theme) => theme.name === themeName)?.captures.find(({ scheme }) => scheme === cell.scheme)
    const { entry, reasons } = previewEntry(cell, await convert(cell), before)
    if (entry.result === null) console.log(`review ${themeName}, ${cell.scheme}: ${reasons.join('; ')}`)
    return entry
}

const data = {
    // The local day, as YYYY-MM-DD: an evening sweep is already tomorrow in UTC.
    capturedAt: new Date(report.started).toLocaleDateString('sv-SE'),
    extensionVersion: report.extensionVersion,
    lookFor: previous?.lookFor ?? '',
    spotifyVersion: report.spotifyVersion,
    stock: { image: await convert(stock) },
    themes: await Promise.all(
        report.themes.map(async ({ id, name, pinned, repo }) => ({
            captures: await Promise.all(report.cells.filter((cell) => cell.theme === id).map((cell) => capture(cell, name))),
            name,
            pinned,
            repo,
        })),
    ),
}

await mkdir(path.dirname(dataFile), { recursive: true })
await writeFile(dataFile, `${JSON.stringify(data, null, 2)}\n`)
console.log(`wrote ${path.relative(process.cwd(), dataFile)} and ${path.relative(process.cwd(), imagesDir)}`)
