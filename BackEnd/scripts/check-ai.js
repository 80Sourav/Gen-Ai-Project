require('dotenv').config({ path: require('node:path').join(__dirname, '../.env'), quiet: true })
const { analyze } = require('../src/services/analysis')

analyze({
    jobDescription: 'Backend intern working with Express, MongoDB and Docker.',
    profile: 'Computer science student. Built a Node.js music catalog with Express and MongoDB.'
}).then(report => {
    console.log('Validated a live response for', report.title)
    console.log('Study days', report.preparationPlan.length)
}).catch(error => {
    console.error(error.message)
    process.exitCode = 1
})
