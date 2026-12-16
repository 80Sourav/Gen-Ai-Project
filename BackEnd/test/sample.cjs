const question = {
    question: 'How would you validate input in Express?',
    intention: 'Explain how to reject invalid data.',
    answer: 'I would validate the request body before calling the database.'
}

module.exports = {
    title: 'Backend Developer',
    matchScore: 72,
    rationale: 'The profile shows experience with Node.js. The role also calls for Docker.',
    suggestions: ['Describe how you tested your API and handled invalid requests.'],
    skillGaps: [{ skill: 'Docker', severity: 'medium' }],
    technicalQuestions: [question],
    behavioralQuestions: [{ ...question, question: 'How did you handle a difficult bug?' }],
    preparationPlan: [{ focus: 'Express', tasks: ['Test an API endpoint'] }],
    resume: {
        name: 'Test Candidate',
        contact: 'test@example.com',
        summary: 'Node.js developer with experience building APIs.',
        sections: [{ heading: 'Projects', items: ['Built a résumé service with Express.'] }]
    }
}
