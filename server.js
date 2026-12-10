const app =require("./src/app");
require('dotenv').config()

// DB connection
const connnectDB = require('./src/config/database')
connnectDB()




app.listen(3000,()=>{
    console.log("Server is running on port 3000");
})