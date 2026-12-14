const mongoose = require('mongoose')

const interviewReportschema = new mongoose.Schema({
    jobDescription :{
        type:String,
        required:true,
    },
    resume:{
        type:String,

    },
    selfDescription:{
        type:String,
    },
    MatchScore:{
        type:Number,
        min:0,
        max:100,
    },
})