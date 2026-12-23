import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { EXTENSIONS } from '../src/data/extensions.mjs'
import { themeGallery } from '../src/lib/themeGallery.mjs'

const extension = { name: 'Listening List', slug: 'listening-list' }
const gallery = (capture) =>
    themeGallery(
        {
            capturedAt: '2026-12-22',
            extensionVersion: '1.2.3',
            lookFor: 'Look for the check mark.',
            spotifyVersion: '1.3.6.1921',
            stock: { image: 'stock--default.webp' },
            themes: [{ captures: [{ image: 'comfy--mono.webp', note: '', result: 'works', scheme: 'Mono', ...capture }], name: 'Comfy', pinned: '2026-10-18', repo: 'Comfy-Themes/Spicetify' }],
        },
        extension,
    )

describe('themeGallery', () => {
    it('names every version the captures depend on', () => {
        const page = gallery()
        expect(page).toContain('Captured on 2026-12-22 with Spotify 1.3.6.1921 and Listening List 1.2.3.')
        expect(page).toContain('[Comfy-Themes/Spicetify](https://github.com/Comfy-Themes/Spicetify), as of 2026-10-18.')
    })

    it('shows the page without a theme first, then each theme with its result', () => {
        const page = gallery()
        expect(page.indexOf('stock--default.webp')).toBeLessThan(page.indexOf('## Comfy'))
        expect(page).toContain('### Comfy, Mono\n\n**Works.**\n\n![Listening List with the Comfy, Mono theme](/previews/listening-list/comfy--mono.webp)')
    })

    it('still lists a capture that has no image', () => {
        expect(gallery({ image: null, note: 'The badges are missing.', result: 'broken' })).toContain('**Broken.** The badges are missing.\n\nNo image.')
    })

    it('refuses captures nobody reviewed, and problems without an explanation', () => {
        expect(() => gallery({ result: null })).toThrow(/needs a result/)
        expect(() => gallery({ result: 'hard-to-see' })).toThrow(/needs a note/)
    })
})

describe('committed previews', () => {
    const dir = path.join(import.meta.dirname, '..', 'src', 'data', 'previews')
    const files = existsSync(dir) ? readdirSync(dir) : []

    it.each(files)('%s belongs to an extension, renders, and has all its images', (file) => {
        const slug = path.basename(file, '.json')
        expect(EXTENSIONS.map((entry) => entry.slug)).toContain(slug)
        const page = themeGallery(JSON.parse(readFileSync(path.join(dir, file), 'utf8')), { name: slug, slug })
        const images = [...page.matchAll(/\]\((\/previews\/[^)]+)\)/g)].map(([, url]) => url)
        expect(images.filter((url) => !existsSync(path.join(import.meta.dirname, '..', 'public', url)))).toEqual([])
    })
})
