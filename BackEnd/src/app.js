const express = require('express')
const app = express();
const cookieParser = require('cookie-parser')
const cors = require("cors")

//middleware
app.use(express.json())
app.use(cookieParser())
app.use(cors({
    origin:"http://localhost:5173",
    credentials:true
}))
//requiring routes 
const authRoutes = require("./routes/auth.routes")

//using routes  
app.use("/api/auth",authRoutes)


module.exports=app