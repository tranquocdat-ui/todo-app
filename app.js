const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const session = require('express-session');

const User = require('./models/User');
const Task = require('./models/Task');

const app = express();

// ====== CONNECT DB ======
mongoose.connect('mongodb://127.0.0.1:27017/todo-db')
    .then(() => console.log('MongoDB connected'))
    .catch(err => console.log(err));

// ====== CONFIG ======
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(session({
    secret: 'secret-key',
    resave: false,
    saveUninitialized: false
}));

// ====== MIDDLEWARE LOGIN ======
const requireLogin = (req, res, next) => {
    if (!req.session.userId) return res.redirect('/login');
    next();
};

// ====== AUTH ======
app.get('/login', (req, res) => {
    res.render('login');
});

app.post('/register', async (req, res) => {
    const { username, password, fullName, role } = req.body;
    try {
        const hashed = await bcrypt.hash(password, 10);
        await User.create({ username, password: hashed, fullName, role });
        res.redirect('/login');
    } catch {
        res.send('Username đã tồn tại');
    }
});

app.post('/login', async (req, res) => {
    const user = await User.findOne({ username: req.body.username });
    if (!user) return res.send('Sai tài khoản');

    const ok = await bcrypt.compare(req.body.password, user.password);
    if (!ok) return res.send('Sai mật khẩu');

    req.session.userId = user._id;
    res.redirect('/');
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

// ====== HOME ======
app.get('/', requireLogin, async (req, res) => {
    const currentUser = await User.findById(req.session.userId);
    const allUsers = await User.find();

    const tasks = await Task.find({
        $or: [
            { createdBy: currentUser._id },
            { 'assignments.user': currentUser._id }
        ]
    }).populate('assignments.user');

    res.render('index', { user: currentUser, tasks, allUsers });
});

// ====== CREATE TASK ======
app.post('/tasks', requireLogin, async (req, res) => {
    const currentUser = await User.findById(req.session.userId);

    let assignments = [];

    if (currentUser.role === 'admin' && req.body.assignedTo) {
        const ids = Array.isArray(req.body.assignedTo)
            ? req.body.assignedTo
            : [req.body.assignedTo];

        assignments = ids.map(id => ({ user: id }));
    } else {
        assignments = [{ user: currentUser._id }];
    }

    await Task.create({
        title: req.body.title,
        createdBy: currentUser._id,
        assignments
    });

    res.redirect('/');
});

// ====== COMPLETE TASK ======
app.post('/tasks/:id/complete', requireLogin, async (req, res) => {
    const task = await Task.findById(req.params.id);
    const userId = req.session.userId;

    const a = task.assignments.find(x => x.user.toString() === userId);
    if (a) a.completed = true;

    if (task.assignments.every(x => x.completed)) {
        task.isCompleted = true;
        task.completedAt = new Date();
    }

    await task.save();
    res.redirect('/');
});

// ====== DELETE ======
app.post('/tasks/:id/delete', requireLogin, async (req, res) => {
    await Task.findByIdAndDelete(req.params.id);
    res.redirect('/');
});

// ====== API LEVEL 1 ======
app.get('/api/tasks', async (req, res) => {
    res.json(await Task.find());
});

app.get('/api/tasks/user/:username', async (req, res) => {
    const user = await User.findOne({ username: req.params.username });
    if (!user) return res.json([]);

    const tasks = await Task.find({
        $or: [{ createdBy: user._id }, { 'assignments.user': user._id }]
    });
    res.json(tasks);
});

app.get('/api/tasks/today', async (req, res) => {
    const s = new Date(); s.setHours(0,0,0,0);
    const e = new Date(); e.setHours(23,59,59,999);

    res.json(await Task.find({ createdAt: { $gte: s, $lte: e } }));
});

app.get('/api/tasks/incomplete', async (req, res) => {
    res.json(await Task.find({ isCompleted: false }));
});

app.get('/api/tasks/nguyen', async (req, res) => {
    const users = await User.find({ fullName: /^Nguyễn/i });
    const ids = users.map(u => u._id);

    const tasks = await Task.find({
        $or: [{ createdBy: { $in: ids } }, { 'assignments.user': { $in: ids } }]
    });
    res.json(tasks);
});

// ====== START ======
app.listen(3000, () => {
    console.log('http://localhost:3000');
});