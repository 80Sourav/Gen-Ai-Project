const express = require ('express')
const authcontroller = require("../controllers/auth.controller")
const authRouter = express.Router()
const authMiddleware = require("../middleware/auth.middleware")

authRouter.post("/register",authcontroller.registerUser)


authRouter.post("/login",authcontroller.loginUser)


authRouter.get("/logout",authcontroller.logoutUser)


authRouter.get("/get-me",authMiddleware.authUser,authcontroller.getMe)

 
module.exports=authRouter