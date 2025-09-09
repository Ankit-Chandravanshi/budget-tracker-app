// Backend/src/database-setup.ts
// FINAL & COMPLETE DATABASE SETUP (PERSONAL + GROUP FEATURES)

import sqlite3 from 'sqlite3';

const db = new sqlite3.Database('../budget.db', (err) => {
    if (err) { return console.error(err.message); }
});

const run = (sql: string) => new Promise<void>((resolve, reject) => db.run(sql, (err) => err ? reject(err) : resolve()));

const setupDatabase = async () => {
    console.log("--- FINAL Database Setup Shuru ---");
    // Drop all tables for a clean slate
    await run(`DROP TABLE IF EXISTS expense_splits`);
    await run(`DROP TABLE IF EXISTS group_expenses`);
    await run(`DROP TABLE IF EXISTS group_members`);
    await run(`DROP TABLE IF EXISTS groups`);
    await run(`DROP TABLE IF EXISTS users`);
    await run(`DROP TABLE IF EXISTS budgets`);
    await run(`DROP TABLE IF EXISTS transactions`);
    await run(`DROP TABLE IF EXISTS categories`);
    console.log("- Purani saari tables delete ho gayi.");

    // --- PERSONAL FINANCE TABLES ---
    await run(`CREATE TABLE categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, type TEXT NOT NULL)`);
    await run(`CREATE TABLE transactions (id INTEGER PRIMARY KEY, description TEXT NOT NULL, amount REAL NOT NULL, date TEXT NOT NULL, category_id INTEGER)`);
    await run(`CREATE TABLE budgets (id INTEGER PRIMARY KEY, category_id INTEGER NOT NULL UNIQUE, amount REAL NOT NULL)`);
    console.log("✅ Personal finance tables ban gayi.");

    // --- GROUP FINANCE TABLES ---
    await run(`CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE)`);
    await run(`CREATE TABLE groups (id INTEGER PRIMARY KEY, name TEXT NOT NULL)`);
    await run(`CREATE TABLE group_members (group_id INTEGER, user_id INTEGER, PRIMARY KEY (group_id, user_id))`);
    await run(`CREATE TABLE group_expenses (id INTEGER PRIMARY KEY, group_id INTEGER, paid_by_user_id INTEGER, description TEXT, amount REAL, date TEXT)`);
    await run(`CREATE TABLE expense_splits (id INTEGER PRIMARY KEY, expense_id INTEGER, user_id INTEGER, amount REAL)`);
    console.log("✅ Group finance tables ban gayi.");

    // --- SEED DATA ---
    // Personal Data
    const catStmt = db.prepare("INSERT INTO categories (id, name, type) VALUES (?, ?, ?)");
    catStmt.run(1, 'Salary', 'income'); catStmt.run(2, 'Food', 'expense'); catStmt.run(3, 'Transport', 'expense');
    catStmt.finalize();
    const budStmt = db.prepare("INSERT INTO budgets (category_id, amount) VALUES (?, ?)");
    budStmt.run(2, 15000); budStmt.run(3, 5000);
    budStmt.finalize();
    const txStmt = db.prepare("INSERT INTO transactions (description, amount, date, category_id) VALUES (?, ?, ?, ?)");
    txStmt.run('Monthly Salary', 85000, '2025-09-01', 1); txStmt.run('Groceries', -4200, '2025-09-02', 2);
    txStmt.finalize();

    // Group Data
    const userStmt = db.prepare("INSERT INTO users (id, name) VALUES (?, ?)");
    userStmt.run(1, 'Ankit'); userStmt.run(2, 'Rohan'); userStmt.run(3, 'Priya');
    userStmt.finalize();
    db.run("INSERT INTO groups (id, name) VALUES (1, 'Goa Trip')");
    const memStmt = db.prepare("INSERT INTO group_members (group_id, user_id) VALUES (?, ?)");
    memStmt.run(1, 1); memStmt.run(1, 2); memStmt.run(1, 3);
    memStmt.finalize();
    console.log("🌱 Saara sample data daal diya.");
    
    db.close();
    console.log("--- FINAL Database Setup Complete ---");
};

setupDatabase();