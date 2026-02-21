const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
    title: { type: String, required: true },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    assignments: [
        {
            user: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User'
            },
            completed: { type: Boolean, default: false }
        }
    ],

    isCompleted: { type: Boolean, default: false },
    completedAt: Date,

    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Task', taskSchema);