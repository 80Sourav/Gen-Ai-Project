const express = require ('express')
const authcontroller = require("../controllers/auth.controller")
const authRouter = express.Router()


authRouter.post("/register",authcontroller.registerUser)


authRouter.post("/login",authcontroller.loginUser)


authRouter.get("/logout",authcontroller.logoutUser)

module.exports=authRouter