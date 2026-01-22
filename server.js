const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const db = require('./database.js');
const OpenAI = require('openai');
const path = require('path');
const fs = require('fs');

// Read .env file manually to ensure we get the correct value
const envPath = path.join(__dirname, '.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const apiKeyMatch = envContent.match(/OPENAI_API_KEY=(.+)/);
const OPENAI_API_KEY = apiKeyMatch ? apiKeyMatch[1].trim() : null;

const app = express();
const port = 3000;

// Debug: Check if API key is loaded
console.log('OpenAI API Key loaded:', OPENAI_API_KEY ? 'Yes (ends with: ...' + OPENAI_API_KEY.slice(-4) + ')' : 'No');

// Initialize OpenAI
const openai = new OpenAI({
    apiKey: OPENAI_API_KEY
});

app.use(express.json());
app.use(express.static(__dirname));

app.use(session({
    secret: 'super-secret-key-change-it-later', // Replace with a real secret in a production environment
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 24 * 60 * 60 * 1000 } // 1 day
}));

// Registration endpoint
app.post('/api/register', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }
        const hashedPassword = await bcrypt.hash(password, 10);
        const sql = 'INSERT INTO users (email, password_hash) VALUES (?,?)';
        db.run(sql, [email, hashedPassword], function(err) {
            if (err) {
                return res.status(400).json({ message: "Email already exists" });
            }
            res.status(201).json({ message: "User created successfully", userId: this.lastID });
        });
    } catch (error) {
        res.status(500).json({ message: "Server error" });
    }
});

// Login endpoint
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    const sql = 'SELECT * FROM users WHERE email = ?';
    db.get(sql, [email], async (err, user) => {
        if (err || !user) {
            return res.status(401).json({ message: "Invalid credentials" });
        }
        const match = await bcrypt.compare(password, user.password_hash);
        if (match) {
            req.session.userId = user.id;
            req.session.userEmail = user.email;
            res.json({ message: "Logged in successfully", user: { id: user.id, email: user.email } });
        } else {
            res.status(401).json({ message: "Invalid credentials" });
        }
    });
});

// Logout endpoint
app.post('/api/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.status(500).json({ message: "Could not log out." });
        }
        res.clearCookie('connect.sid'); // The default session cookie name
        res.json({ message: "Logged out successfully" });
    });
});

// Check auth status endpoint
app.get('/api/check-auth', (req, res) => {
    if (req.session.userId) {
        res.json({ loggedIn: true, user: { id: req.session.userId, email: req.session.userEmail } });
    } else {
        res.json({ loggedIn: false });
    }
});

// Subscription endpoint
app.post('/api/subscribe', (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({ message: "You must be logged in to subscribe." });
    }

    const newEndDate = new Date();
    newEndDate.setDate(newEndDate.getDate() + 1); // Add 1 day

    const sql = 'UPDATE users SET subscription_status = ?, subscription_end_date = ? WHERE id = ?';
    db.run(sql, ['active', newEndDate.toISOString(), req.session.userId], function(err) {
        if (err) {
            return res.status(500).json({ message: "Database error during subscription." });
        }
        res.json({ message: "Subscription successful!", subscriptionEndDate: newEndDate.toISOString() });
    });
});


// Middleware to check subscription status
const checkSubscription = (req, res, next) => {
    if (!req.session.userId) {
        return res.status(401).json({ error: "You must be logged in." });
    }
    const sql = 'SELECT * FROM users WHERE id = ?';
    db.get(sql, [req.session.userId], (err, user) => {
        if (err || !user) {
            return res.status(404).json({ error: "User not found." });
        }
        const now = new Date();
        const endDate = user.subscription_end_date ? new Date(user.subscription_end_date) : null;

        if (user.subscription_status === 'active' && endDate && endDate > now) {
            next();
        } else {
            res.status(403).json({ error: "An active subscription is required to ask questions." });
        }
    });
};

app.post('/api/ask', checkSubscription, async (req, res) => {
    try {
        const { question } = req.body;
        const userId = req.session.userId;

        // Use OpenAI API
        const completion = await openai.chat.completions.create({
            model: 'gpt-3.5-turbo',
            messages: [
                { role: 'system', content: 'You are a helpful, wise, and mystical AI assistant. Answer questions thoughtfully and concisely.' },
                { role: 'user', content: question }
            ],
            max_tokens: 500,
            temperature: 0.7
        });

        const answer = completion.choices[0].message.content;

        // Save the question and answer to the database
        const sql = 'INSERT INTO questions (user_id, question_text, answer_text) VALUES (?,?,?)';
        db.run(sql, [userId, question, answer], (err) => {
            if (err) {
                console.error("Database error:", err.message);
            }
        });

        res.json({ answer: answer });
    } catch (error) {
        console.error('OpenAI Error:', error);
        res.status(500).json({ error: 'Failed to get response from AI' });
    }
});

app.listen(port, () => {
    console.log(`Server listening at http://localhost:${port}`);
});

