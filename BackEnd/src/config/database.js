const mongoose = require('mongoose')


async function connnectDB() {
    try{
        await mongoose.connect(process.env.MONGO_URI)
        console.log("DataBase Connected")
    }catch(err){
        console.log(err)
    }
}


module.exports=connnectDB



