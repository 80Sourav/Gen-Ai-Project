const express = require('express')
const app = express();
const cookieParser = require('cookie-parser')
//middleware
app.use(express.json())
app.use(cookieParser())
//requiring routes 
const authRoutes = require("./routes/auth.routes")

//using routes  
app.use("/api/auth",authRoutes)


module.exports=app