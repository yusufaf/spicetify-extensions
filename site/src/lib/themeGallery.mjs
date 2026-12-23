export const RESULTS = {
    broken: 'Broken',
    'hard-to-see': 'Hard to see',
    works: 'Works',
}

/**
 * The body of an extension's "Themes" page, from src/data/previews/<slug>.json.
 * Plain Markdown, so the page's "Copy Markdown" action and llms.txt carry it too.
 *
 * @param {object} data - Contents of the preview file. See scripts/convert-previews.mjs.
 * @param {{ name: string, slug: string }} extension
 * @returns {string} Markdown. Throws when a capture has not been reviewed.
 */
export function themeGallery(data, { name, slug }) {
    const { capturedAt, extensionVersion, lookFor, spotifyVersion, stock, themes } = data
    if (!lookFor) throw new Error(`previews/${slug}.json needs "lookFor": a sentence saying what the extension adds to the images`)
    if (!spotifyVersion || !extensionVersion) throw new Error(`previews/${slug}.json needs the Spotify and extension versions`)
    const image = (file, alt) => `![${alt}](/previews/${slug}/${file})`

    const theme = ({ captures, name: themeName, pinned, repo }) => [
        `## ${themeName}`,
        `[${repo}](https://github.com/${repo}), as of ${pinned}.`,
        ...captures.flatMap(({ image: file, note, result, scheme }) => {
            const label = scheme ? `${themeName}, ${scheme}` : themeName
            if (!(result in RESULTS)) {
                throw new Error(`previews/${slug}.json: "${label}" needs a result (${Object.keys(RESULTS).join(', ')})`)
            }
            if (result !== 'works' && !note) throw new Error(`previews/${slug}.json: "${label}" needs a note saying what is wrong`)
            return [
                `### ${label}`,
                `**${RESULTS[result]}.**${note ? ` ${note}` : ''}`,
                file ? image(file, `${name} with the ${label} theme`) : 'No image.',
            ]
        }),
    ]

    return `${[
        `${name} in the Spotify desktop client under popular Spicetify themes. Every image is a real capture of the same page. ${lookFor}`,
        `Captured on ${capturedAt} with Spotify ${spotifyVersion} and ${name} ${extensionVersion}. Other versions of Spotify, the extension or a theme may look different.`,
        '## No theme',
        image(stock.image, `${name} with no theme`),
        ...themes.flatMap(theme),
    ].join('\n\n')}\n`
}
