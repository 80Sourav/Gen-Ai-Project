require('dotenv').config({ path: require('node:path').join(__dirname, '.env'), quiet: true })
const connect = require('./src/config/database')
const mongoose = require('mongoose')
const fs = require('node:fs')
const path = require('node:path')

async function start() {
    for (const name of ['JWT_SECRET', 'MONGO_URI', 'GROQ_API_KEY']) {
        if (!process.env[name]?.trim()) throw new Error('Missing ' + name)
    }
    if (process.env.JWT_SECRET.length < 32) throw new Error('Use a longer JWT_SECRET')
    if (process.env.NODE_ENV === 'production') {
        const origin = new URL(process.env.APP_ORIGIN)
        if (origin.protocol !== 'https:' || origin.origin !== process.env.APP_ORIGIN) {
            throw new Error('Set APP_ORIGIN to the public HTTPS origin without a trailing slash')
        }
        if (!fs.existsSync(path.resolve(__dirname, '../FrontEnd/dist/index.html'))) {
            throw new Error('Build the frontend before starting production')
        }
    }
    const app = require('./src/app')
    await connect()
    const server = app.listen(process.env.PORT || 3000, () => console.log('ResumeLens AI is ready'))
    function stop() {
        server.close(() => mongoose.disconnect())
    }
    process.once('SIGTERM', stop)
    process.once('SIGINT', stop)
}

start().catch(error => {
    // Connection errors may contain credentials.
    console.error(error.name === 'Error' && /^(Missing |Use a |Set APP_|Build the )/.test(error.message)
        ? error.message : 'Startup failed. Check the environment and MongoDB connection.')
    process.exit(1)
})
