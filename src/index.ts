// Backend/src/index.ts
// THE REAL, COMPLETE, FINAL BACKEND CODE (PERSONAL + GROUP FEATURES)

import express from 'express';
import cors from 'cors';
import db from './db';

const app = express();
const port = 5001;

app.use(cors());
app.use(express.json());

// --- PERSONAL TRANSACTION CRUD ---
app.get('/api/transactions', (req, res) => {
    let sql = `SELECT t.*, c.name as category_name FROM transactions t JOIN categories c ON t.category_id = c.id ORDER BY t.date DESC`;
    db.all(sql, [], (err, rows) => {
        if (err) { return res.status(500).json({ error: err.message }); }
        res.json({ message: "Success", data: rows });
    });
});
app.post('/api/transactions', (req, res) => {
    const { description, amount, date, category_id } = req.body;
    const sql = `INSERT INTO transactions (description, amount, date, category_id) VALUES (?, ?, ?, ?)`;
    db.run(sql, [description, amount, date, category_id], function(err) {
        if (err) { return res.status(400).json({ error: err.message }); }
        res.status(201).json({ id: this.lastID });
    });
});
app.put('/api/transactions/:id', (req, res) => {
    const { id } = req.params;
    const { description, amount, date, category_id } = req.body;
    const sql = `UPDATE transactions SET description = ?, amount = ?, date = ?, category_id = ? WHERE id = ?`;
    db.run(sql, [description, amount, date, category_id, id], function(err) {
        if (err) { return res.status(400).json({ error: err.message }); }
        res.json({ message: "Transaction updated", changes: this.changes });
    });
});
app.delete('/api/transactions/:id', (req, res) => {
    const { id } = req.params;
    const sql = "DELETE FROM transactions WHERE id = ?";
    db.run(sql, [id], function(err) {
        if (err) { return res.status(400).json({ error: err.message }); }
        res.json({ message: "Transaction deleted", changes: this.changes });
    });
});

// --- PERSONAL CATEGORY & BUDGET ---
app.get('/api/categories', (req, res) => { db.all("SELECT * FROM categories", [], (err, rows) => { if (err) { return res.status(500).json({ error: err.message }); } res.json({ data: rows }); }); });
app.get('/api/budgets', (req, res) => { const sql = `SELECT b.id, c.name as category_name, b.amount FROM budgets b JOIN categories c ON b.category_id = c.id`; db.all(sql, [], (err, rows) => { if (err) { return res.status(500).json({ error: err.message }); } res.json({ data: rows }); }); });
app.post('/api/budgets', (req, res) => { const { category_id, amount } = req.body; const sql = `INSERT INTO budgets (category_id, amount) VALUES (?, ?) ON CONFLICT(category_id) DO UPDATE SET amount = excluded.amount`; db.run(sql, [category_id, amount], function(err) { if (err) { return res.status(400).json({ error: err.message }); } res.status(201).json({ message: "Budget saved" }); }); });

// --- PERSONAL REPORTS ---
app.get('/api/summary', (req, res) => {
    const summary = { totalBalance: 0, monthlySpending: [] as any[] };
    const balanceSql = "SELECT SUM(amount) AS totalBalance FROM transactions";
    db.get(balanceSql, [], (err, row: { totalBalance: number }) => {
        if (err) { return res.status(500).json({ error: err.message }); }
        summary.totalBalance = row.totalBalance || 0;
        const spendingSql = `SELECT c.name as category, b.amount as budget, COALESCE(SUM(CASE WHEN t.amount < 0 THEN -t.amount ELSE 0 END), 0) as spent FROM categories c LEFT JOIN budgets b ON c.id = b.category_id LEFT JOIN transactions t ON c.id = t.category_id AND strftime('%Y-%m', t.date) = strftime('%Y-%m', 'now', 'localtime') WHERE c.type = 'expense' GROUP BY c.name ORDER BY c.id;`;
        db.all(spendingSql, [], (err, rows) => {
            if (err) { return res.status(500).json({ error: err.message }); }
            summary.monthlySpending = rows;
            res.json({ data: summary });
        });
    });
});
app.get('/api/reports/category-spending', (req, res) => { const sql = `SELECT c.name as category, COALESCE(SUM(CASE WHEN t.amount < 0 THEN -t.amount ELSE 0 END), 0) as total FROM categories c LEFT JOIN transactions t ON c.id = t.category_id AND strftime('%Y-%m', t.date) = strftime('%Y-%m', 'now', 'localtime') WHERE c.type = 'expense' GROUP BY c.name HAVING total > 0 ORDER BY total DESC;`; db.all(sql, [], (err, rows) => { if (err) { return res.status(500).json({ error: err.message }); } res.json({ data: rows }); }); });

// --- GROUP EXPENSE ENDPOINTS ---
app.post('/api/groups', (req, res) => {
    const { name, user_ids } = req.body;
    db.serialize(() => { db.run("BEGIN TRANSACTION"); const groupSql = `INSERT INTO groups (name) VALUES (?)`; db.run(groupSql, [name], function(err) { if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); } const groupId = this.lastID; const memberStmt = db.prepare("INSERT INTO group_members (group_id, user_id) VALUES (?, ?)"); for (const userId of user_ids) { memberStmt.run(groupId, userId); } memberStmt.finalize((err) => { if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); } db.run("COMMIT"); res.status(201).json({ id: groupId, name, user_ids }); }); }); });
});
app.post('/api/groups/:groupId/expenses', (req, res) => {
    const { groupId } = req.params;
    const { paid_by_user_id, description, amount, splits } = req.body;
    db.serialize(() => { db.run("BEGIN TRANSACTION"); const expenseSql = `INSERT INTO group_expenses (group_id, paid_by_user_id, description, amount, date) VALUES (?, ?, ?, ?, date('now'))`; db.run(expenseSql, [groupId, paid_by_user_id, description, amount], function(err) { if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); } const expenseId = this.lastID; const splitStmt = db.prepare("INSERT INTO expense_splits (expense_id, user_id, amount) VALUES (?, ?, ?)"); for (const split of splits) { splitStmt.run(expenseId, split.user_id, split.amount); } splitStmt.finalize((err) => { if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }); } db.run("COMMIT"); res.status(201).json({ id: expenseId }); }); }); });
});
app.get('/api/groups/:groupId/balance', (req, res) => {
    const { groupId } = req.params;
    const sql = `SELECT u.id as user_id, u.name as user_name, COALESCE(SUM(paid.amount), 0) as total_paid, COALESCE(SUM(owed.amount), 0) as total_owed FROM users u LEFT JOIN (SELECT paid_by_user_id, SUM(amount) as amount FROM group_expenses WHERE group_id = ? GROUP BY paid_by_user_id) paid ON u.id = paid.paid_by_user_id LEFT JOIN (SELECT user_id, SUM(amount) as amount FROM expense_splits WHERE expense_id IN (SELECT id FROM group_expenses WHERE group_id = ?) GROUP BY user_id) owed ON u.id = owed.user_id WHERE u.id IN (SELECT user_id FROM group_members WHERE group_id = ?) GROUP BY u.id, u.name;`;
    db.all(sql, [groupId, groupId, groupId], (err, rows) => { if (err) { return res.status(500).json({ error: err.message }); } const balances = rows.map((row: any) => ({ user_id: row.user_id, user_name: row.user_name, balance: row.total_paid - row.total_owed })); res.json({ data: balances }); });
});

// --- Server Start ---
app.listen(port, () => {
  console.log(`✅ FINAL Backend server (Personal + Group) chalu hai http://localhost:${port} par`);
});