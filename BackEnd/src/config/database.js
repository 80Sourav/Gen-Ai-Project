const mongoose = require('mongoose')

module.exports = async function connect() {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 })
    await Promise.all(Object.values(mongoose.models).map(model => model.init()))
}
