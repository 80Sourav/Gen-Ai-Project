const mongoose = require('mongoose')

module.exports = mongoose.model('blacklist', new mongoose.Schema({
    token: { type: String, required: true, index: true },
    expiresAt: { type: Date, expires: 0 }
}))
