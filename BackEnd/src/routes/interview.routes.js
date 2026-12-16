const router = require('express').Router()
const multer = require('multer')
const { rateLimit } = require('express-rate-limit')
const { authUser } = require('../middleware/auth.middleware')
const controller = require('../controllers/interview.controller')
const RequestError = require('../services/errors')

const maxBytes = 5 * 1024 * 1024
const parse = multer({
    storage: multer.memoryStorage(),
    limits: { files: 1, fileSize: maxBytes + 1, fields: 2, fieldSize: 40000, parts: 4 }
}).single('resume')

function upload(req, res, next) {
    parse(req, res, error => {
        if (error?.code === 'LIMIT_FILE_SIZE' || req.file?.size > maxBytes) {
            return next(new RequestError(413, 'Choose a file up to 5 MB.'))
        }
        if (error) return next(new RequestError(400, 'Send one résumé and check the input lengths.'))
        next()
    })
}

const byAccount = limit => rateLimit({
    windowMs: 15 * 60 * 1000, limit, keyGenerator: req => req.user.id,
    message: { message: 'Request limit reached. Please try again in 15 minutes.' }
})

router.use(authUser)
router.post('/', byAccount(10), upload, controller.create)
router.get('/', controller.list)
router.get('/report/:id', controller.detail)
router.delete('/report/:id', controller.remove)
router.post('/resume/pdf/:id', byAccount(30), controller.download)
module.exports = router
