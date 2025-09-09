// src/db.ts
import sqlite3 from 'sqlite3';

// Ye humare database file ko khojega aur connect karega.
const db = new sqlite3.Database('../budget.db', (err) => {
    if (err) {
        console.error("Database se connect hone mein error:", err.message);
    } else {
        console.log("Database se connection safal hua!");
    }
});

export default db;