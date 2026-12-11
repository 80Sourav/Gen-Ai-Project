const usermodel = require("../models/user.model")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const blacklistModel = require("../models/blacklist.model")
async function registerUser(req,res){
    const {username,email,password} = req.body
    if(!username || !email || !password) {
        return res.status(400).json({message:"Please provide username,email and password"})
    }
    const isUserExist = await usermodel.findOne({
        $or:[
            {username:username},
            {email:email}
        ]
    })
    if(isUserExist){
        return res.status(400).json({message:"User already exists"})
    }

    const hashedPassword = await bcrypt.hash(password,10)
    const newUser = await usermodel.create({
        username:username,
        email:email,
        password:hashedPassword
    })
    const token = jwt.sign({id:newUser._id, username:newUser.username},process.env.JWT_SECRET,{expiresIn:"1d"})
    res.cookie("token",token)
    return res.status(201).json({message:"User registered successfully"},
        {
            user:{
                id:newUser._id,
                username:newUser.username,
                email:newUser.email
            }
        }
    )

}

async function loginUser(req,res){
    const {email,password} = req.body
    if(!email || !password){
        return res.status(400).json({message:"Please provide email and password"})
    }


    const user = await usermodel.findOne({email:email})
    if(!user){
        return res.status(400).json({message:"User does not exist"})
    }


    const isPasswordValid = await bcrypt.compare(password,user.password)
    if(!isPasswordValid){
        return res.status(400).json({message:"Invalid password"})
    }



    const token = jwt.sign({id:user._id, username:user.username},process.env.JWT_SECRET,{expiresIn:"1d"})
    res.cookie("token",token)
    return res.status(200).json({message:"User logged in successfully"},
        {
            user:{
                id:user._id,
                username:user.username,
                email:user.email
            }
        }
    )
}

async function logoutUser(req,res){
    const token = req.cookies.token
    if(!token){
        return res.status(400).json({message:"User is not logged in"})
    }
    await blacklistModel.create({token:token})
    res.clearCookie("token")
    return res.status(200).json({message:"User logged out successfully"})
}

async function getMe(req,res){
    const user = await usermodel.findById(req.user.id)
    return res.status(200).json({user})
}

module.exports={registerUser, loginUser, logoutUser, getMe}