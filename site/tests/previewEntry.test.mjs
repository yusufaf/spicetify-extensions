import { describe, expect, it } from 'vitest'
import { previewEntry } from '../src/lib/previewEntry.mjs'

const cell = (over = {}) => ({
    elements: { badge: { reasons: [], warnings: [] } },
    errors: { extension: [], theme: [] },
    scheme: 'Mono',
    status: 'pass',
    ...over,
})
const result = (...args) => previewEntry(...args).entry.result

describe('previewEntry', () => {
    it('only calls a clean pass with an image "works"', () => {
        expect(previewEntry(cell(), 'a.webp')).toEqual({ entry: { image: 'a.webp', note: '', result: 'works', scheme: 'Mono' }, reasons: [] })
    })

    it('asks for a review whenever the sweep had trouble, even if the checks passed', () => {
        expect(result(cell({ status: 'fail' }), 'a.webp')).toBeNull()
        expect(result(cell(), null)).toBeNull()
        expect(result(cell({ shotErrors: { tracklist: 'refusing to capture' } }), null)).toBeNull()
        expect(result(cell({ errors: { extension: [], theme: ['TypeError: x\n at y'] } }), 'a.webp')).toBeNull()
    })

    it('keeps notes on refresh and never upgrades a verdict by itself', () => {
        expect(previewEntry(cell(), 'a.webp', { note: 'Blurred.', result: 'works' }).entry).toMatchObject({ note: 'Blurred.', result: 'works' })
        expect(previewEntry(cell(), 'a.webp', { note: 'Too faint.', result: 'hard-to-see' }).entry).toMatchObject({ note: 'Too faint.', result: null })
    })
})
