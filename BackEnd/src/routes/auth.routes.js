const router = require('express').Router()
const { rateLimit } = require('express-rate-limit')
const auth = require('../controllers/auth.controller')
const { authUser } = require('../middleware/auth.middleware')

const limit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 30,
    message: { message: 'Too many attempts. Try again in 15 minutes.' }
})
router.post('/register', limit, auth.registerUser)
router.post('/login', limit, auth.loginUser)
router.post('/logout', authUser, auth.logoutUser)
router.get('/get-me', authUser, auth.getMe)
module.exports = router
