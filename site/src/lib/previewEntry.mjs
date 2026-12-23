/**
 * One capture for src/data/previews/<slug>.json, from one cell of a theme sweep.
 *
 * `result: null` fails the build until someone looks at the image and decides. Only a
 * clean pass skips that, and never for a capture a person marked down before: a
 * refresh must not turn their verdict back into "Works".
 *
 * @param {object} cell - A cell from the sweep's report.json.
 * @param {string | null} image - The converted file name, or null when there is none.
 * @param {{ note?: string, result?: string } | undefined} previous - The same theme and
 *   scheme in the data being replaced.
 * @returns {{ entry: object, reasons: string[] }} `reasons` says why it needs a look.
 */
export function previewEntry(cell, image, previous) {
    const reasons = [
        cell.error,
        ...Object.values(cell.elements).flatMap((element) => [...element.reasons, ...element.warnings]),
        ...Object.values(cell.shotErrors ?? {}),
        ...cell.errors.extension.map((error) => `extension error: ${error.split('\n')[0]}`),
        ...cell.errors.theme.map((error) => `theme error: ${error.split('\n')[0]}`),
        image ? null : 'no image',
        previous && previous.result !== 'works' ? `was "${previous.result}" before` : null,
    ].filter(Boolean)
    const clean = cell.status === 'pass' && reasons.length === 0
    return { entry: { image, note: previous?.note ?? '', result: clean ? 'works' : null, scheme: cell.scheme }, reasons }
}
