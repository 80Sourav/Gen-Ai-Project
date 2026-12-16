const jwt = require('jsonwebtoken')
const Blacklist = require('../models/blacklist.model')
const User = require('../models/user.model')

exports.authUser = async (req, res, next) => {
    const token = req.cookies.token
    const reject = () => res.status(401).json({ message: 'Please sign in again.' })
    let claims
    try {
        claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
    } catch {
        return reject()
    }
    if (await Blacklist.exists({ token })) return reject()
    req.user = await User.findById(claims.id).select('username email')
    if (!req.user) return reject()
    req.expiresAt = new Date(claims.exp * 1000)
    next()
}
