// Keep only public GitHub repository paths. Drop query strings and fragments.
function repository(value) {
    const match = value?.trim().match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([a-z0-9-]+)\/([\w.-]+)\/?(?:[?#].*)?$/i)
    if (!match || /^\.+$/.test(match[2])) return ''
    return 'https://github.com/' + match[1] + '/' + match[2]
}

function sourceRepositories(profile) {
    const links = profile.match(/(?:^|[\s(<|])(?:https?:\/\/)?(?:www\.)?github\.com\/[a-z0-9-]+\/[\w.-]+/gi) || []
    return links.map(raw => repository(raw.replace(/^[\s(<|]|[.]+$/g, ''))).filter(Boolean)
}

function contactLink(text) {
    if (/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(text)) return 'mailto:' + text
    if (/^\+?[\d ()-]{7,25}$/.test(text)) return 'tel:' + text.replace(/[ ()-]/g, '')
    if (/^(?:https?:\/\/)?(?:www\.)?(?:github|linkedin|leetcode)\.com\/[\w./-]+$/i.test(text)) {
        return 'https://' + text.replace(/^https?:\/\//i, '')
    }
    return ''
}

module.exports = { repository, sourceRepositories, contactLink }
