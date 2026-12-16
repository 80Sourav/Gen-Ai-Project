const express = require('express')
const path = require('node:path')
const mongoose = require('mongoose')
const helmet = require('helmet')
const cors = require('cors')
const cookieParser = require('cookie-parser')
const RequestError = require('./services/errors')

const app = express()
const production = process.env.NODE_ENV === 'production'
const origin = process.env.APP_ORIGIN || 'http://localhost:5173'
if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS))
app.use(helmet({ contentSecurityPolicy: production ? undefined : false }))
app.get('/healthz', (req, res) => {
    const ready = mongoose.connection.readyState === 1
    res.status(ready ? 200 : 503).json({ ready })
})

app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (req.headers.origin && req.headers.origin !== origin) {
        return res.status(403).json({ message: 'Origin not allowed.' })
    }
    next()
}, cors({ origin, credentials: true }), express.json({ limit: '64kb' }), cookieParser())

app.use('/api/auth', require('./routes/auth.routes'))
app.use('/api/interview', require('./routes/interview.routes'))
app.use('/api', (req, res) => res.status(404).json({ message: 'Unknown API route.' }))

if (production) {
    const dist = path.resolve(__dirname, '../../FrontEnd/dist')
    app.use(express.static(dist))
    app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')))
}

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err instanceof RequestError) return res.status(err.status).json({ message: err.message })
    if (err.code === 11000) return res.status(409).json({ message: 'Username or email already in use.' })
    if (err.status === 413) return res.status(413).json({ message: 'Request too large.' })
    if (err.status === 400) return res.status(400).json({ message: 'Invalid request.' })
    console.error('Request failed', err.name)
    res.status(500).json({ message: 'Something went wrong. Please try again.' })
})

module.exports = app
