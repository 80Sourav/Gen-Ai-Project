const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { randomUUID } = require('node:crypto')
const { z } = require('zod')
const User = require('../models/user.model')
const Blacklist = require('../models/blacklist.model')

const credentials = z.object({
    email: z.string().trim().max(254).email(),
    password: z.string().min(1).max(1024)
})
const registration = credentials.extend({
    username: z.string().trim().min(1).max(60),
    password: z.string().min(8).refine(value => Buffer.byteLength(value) <= 72)
})

function cookieOptions() {
    return { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' }
}

function account({ id, username, email }) {
    return { id, username, email }
}

function startSession(res, user, status) {
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '1d', jwtid: randomUUID() })
    res.cookie('token', token, { ...cookieOptions(), maxAge: 86400000 })
    res.status(status).json({ user: account(user) })
}

exports.registerUser = async (req, res) => {
    const result = registration.safeParse(req.body)
    if (!result.success) return res.status(400).json({
        message: 'Provide a username, a valid email and a password of at least 8 characters and at most 72 bytes.'
    })
    const { username, email, password } = result.data
    const user = await User.create({ username, email, password: await bcrypt.hash(password, 12) })
    startSession(res, user, 201)
}

exports.loginUser = async (req, res) => {
    const result = credentials.safeParse(req.body)
    const user = result.success && await User.findOne({ email: result.data.email }).select('+password')
    if (!user || !await bcrypt.compare(result.data.password, user.password)) {
        return res.status(400).json({ message: 'Check your email and password and try again.' })
    }
    startSession(res, user, 200)
}

exports.logoutUser = async (req, res) => {
    await Blacklist.create({ token: req.cookies.token, expiresAt: req.expiresAt })
    res.clearCookie('token', cookieOptions())
    res.sendStatus(204)
}

exports.getMe = (req, res) => res.json({ user: account(req.user) })
