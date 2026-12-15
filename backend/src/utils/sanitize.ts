import sanitizeHtml from 'sanitize-html'

export const sanitizePlainText = (value: string) =>
    sanitizeHtml(value, {
        allowedTags: [],
        allowedAttributes: {},
    }).trim()

export const sanitizeRichText = (value: string) =>
    sanitizeHtml(value, {
        allowedTags: [
            'p',
            'br',
            'strong',
            'em',
            'u',
            's',
            'ul',
            'ol',
            'li',
            'a',
        ],
        allowedAttributes: {
            a: ['href', 'title'],
        },
        allowedSchemes: ['http', 'https', 'mailto'],
        allowProtocolRelative: false,
    })
