const sqlite3 = require('sqlite3').verbose();
const DBSOURCE = "database.db";

const db = new sqlite3.Database(DBSOURCE, (err) => {
    if (err) {
      // Cannot open database
      console.error(err.message);
      throw err;
    } else {
        console.log('Connected to the SQLite database.');
        db.serialize(() => {
            // NOTE: This schema is not migrated. Changes here will require deleting the database.db file to take effect.
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE,
            password_hash TEXT,
            subscription_status TEXT DEFAULT 'inactive',
            subscription_end_date DATETIME,
            CONSTRAINT email_unique UNIQUE (email)
        )`, (err) => {
            if (err) {
                // Table already created
            } else {
                console.log('Table "users" created.');
            }
        });

            db.run(`CREATE TABLE IF NOT EXISTS questions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                question_text TEXT,
                answer_text TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )`, (err) => {
                if (err) {
                    // Table already created
                } else {
                    console.log('Table "questions" created.');
                }
            });
        });
    }
});

module.exports = db;
