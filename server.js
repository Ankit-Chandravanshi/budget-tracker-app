import express from 'express';
import sqlite3 from 'sqlite3';
import cors from 'cors';

const app = express();
const PORT = 5001;

// --- Middlewares ---
// 1. CORS: Allows our React app (on port 5173) to talk to our backend (on port 5001)
app.use(cors());
// 2. JSON Parser: Converts incoming request body (JSON) into an object (req.body)
app.use(express.json());

// --- Database Connection ---
const db = new sqlite3.Database('./budget.db', (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    // Create the transactions table if it doesn't exist
    db.run(`CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      date TEXT NOT NULL
    )`);
  }
});

// --- API ROUTES (Our Endpoints) ---

// 1. CREATE a new transaction
// Endpoint: POST /api/transactions
app.post('/api/transactions', (req, res) => {
  const { description, amount, type } = req.body;
  const date = new Date().toISOString();

  const sql = 'INSERT INTO transactions (description, amount, type, date) VALUES (?, ?, ?, ?)';
  db.run(sql, [description, amount, type, date], function (err) {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    res.status(201).json({ id: this.lastID });
  });
});

// 2. READ all transactions
// Endpoint: GET /api/transactions
app.get('/api/transactions', (req, res) => {
  const sql = 'SELECT * FROM transactions ORDER BY date DESC';
  db.all(sql, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// 3. UPDATE a transaction
// Endpoint: PUT /api/transactions/:id
app.put('/api/transactions/:id', (req, res) => {
  const { id } = req.params;
  const { description, amount, type } = req.body;

  const sql = 'UPDATE transactions SET description = ?, amount = ?, type = ? WHERE id = ?';
  db.run(sql, [description, amount, type, id], function (err) {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    res.json({ message: 'Transaction updated', changes: this.changes });
  });
});

// 4. DELETE a transaction
// Endpoint: DELETE /api/transactions/:id
app.delete('/api/transactions/:id', (req, res) => {
  const { id } = req.params;
  const sql = 'DELETE FROM transactions WHERE id = ?';

  db.run(sql, id, function (err) {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    res.json({ message: 'Transaction deleted', changes: this.changes });
  });
});

// --- Start the Server ---
app.listen(PORT, () => {
  console.log(`✅ Backend server is ready at http://localhost:${PORT}`);
});