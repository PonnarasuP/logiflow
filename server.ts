import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("logistics.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    password TEXT,
    role TEXT, -- 'admin', 'supervisor', 'customer'
    name TEXT
  );

  CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    price REAL,
    description TEXT,
    image_url TEXT
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER,
    supervisor_id INTEGER,
    status TEXT, -- 'pending', 'processing', 'shipped', 'delivered', 'cancelled'
    total_amount REAL,
    delivery_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(customer_id) REFERENCES users(id),
    FOREIGN KEY(supervisor_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER,
    item_name TEXT,
    quantity INTEGER,
    price REAL,
    FOREIGN KEY(order_id) REFERENCES orders(id)
  );

  CREATE TABLE IF NOT EXISTS finances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT, -- 'income', 'expense'
    amount REAL,
    category TEXT,
    date DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Seed initial data if empty
const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
if (userCount.count === 0) {
  db.prepare("INSERT INTO users (email, password, role, name) VALUES (?, ?, ?, ?)").run("admin@logiflow.com", "admin123", "admin", "System Admin");
  db.prepare("INSERT INTO users (email, password, role, name) VALUES (?, ?, ?, ?)").run("sup@logiflow.com", "sup123", "supervisor", "John Supervisor");
  db.prepare("INSERT INTO users (email, password, role, name) VALUES (?, ?, ?, ?)").run("cust@logiflow.com", "cust123", "customer", "Alice Customer");

  // Seed items
  const items = [
    ["Industrial Pump", 1200.00, "Heavy duty industrial water pump", "https://picsum.photos/seed/pump/400/300"],
    ["Steel Pipes (10m)", 450.00, "High-grade stainless steel pipes", "https://picsum.photos/seed/pipes/400/300"],
    ["Control Panel", 850.00, "Automated system control unit", "https://picsum.photos/seed/panel/400/300"],
    ["Safety Gear Kit", 150.00, "Complete safety equipment for site workers", "https://picsum.photos/seed/safety/400/300"]
  ];
  const insertItem = db.prepare("INSERT INTO items (name, price, description, image_url) VALUES (?, ?, ?, ?)");
  items.forEach(item => insertItem.run(...item));

  // Seed some finances
  db.prepare("INSERT INTO finances (type, amount, category) VALUES (?, ?, ?)").run("income", 5000, "Order Payment");
  db.prepare("INSERT INTO finances (type, amount, category) VALUES (?, ?, ?)").run("expense", 1200, "Fuel");
  db.prepare("INSERT INTO finances (type, amount, category) VALUES (?, ?, ?)").run("expense", 800, "Maintenance");
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Auth API
  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE email = ? AND password = ?").get(email, password) as any;
    if (user) {
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  // Admin: Manage Supervisors
  app.get("/api/admin/supervisors", (req, res) => {
    const supervisors = db.prepare("SELECT id, name, email FROM users WHERE role = 'supervisor'").all();
    res.json(supervisors);
  });

  app.post("/api/admin/supervisors", (req, res) => {
    const { name, email, password } = req.body;
    try {
      db.prepare("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'supervisor')").run(name, email, password);
      res.status(201).json({ success: true });
    } catch (e) {
      res.status(400).json({ error: "Email already exists" });
    }
  });

  // Finance API
  app.get("/api/finances", (req, res) => {
    const finances = db.prepare("SELECT * FROM finances ORDER BY date DESC").all();
    res.json(finances);
  });

  // Items API
  app.get("/api/items", (req, res) => {
    const items = db.prepare("SELECT * FROM items").all();
    res.json(items);
  });

  // Orders API
  app.get("/api/orders", (req, res) => {
    const { role, userId } = req.query;
    let orders;
    if (role === 'admin') {
      orders = db.prepare(`
        SELECT o.*, c.name as customer_name, s.name as supervisor_name 
        FROM orders o 
        JOIN users c ON o.customer_id = c.id 
        LEFT JOIN users s ON o.supervisor_id = s.id
        ORDER BY o.created_at DESC
      `).all();
    } else if (role === 'supervisor') {
      orders = db.prepare(`
        SELECT o.*, c.name as customer_name 
        FROM orders o 
        JOIN users c ON o.customer_id = c.id 
        WHERE o.supervisor_id = ? OR o.supervisor_id IS NULL
        ORDER BY o.created_at DESC
      `).all(userId);
    } else {
      orders = db.prepare("SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC").all(userId);
    }
    res.json(orders);
  });

  app.post("/api/orders", (req, res) => {
    const { customer_id, items, total_amount, delivery_address } = req.body;
    const info = db.prepare("INSERT INTO orders (customer_id, status, total_amount, delivery_address) VALUES (?, 'pending', ?, ?)").run(customer_id, total_amount, delivery_address);
    const orderId = info.lastInsertRowid;

    const insertOrderItem = db.prepare("INSERT INTO order_items (order_id, item_name, quantity, price) VALUES (?, ?, ?, ?)");
    items.forEach((item: any) => {
      insertOrderItem.run(orderId, item.name, item.quantity, item.price);
    });

    // Record income in finances
    db.prepare("INSERT INTO finances (type, amount, category) VALUES ('income', ?, 'Order Payment')").run(total_amount);

    res.status(201).json({ id: orderId });
  });

  app.patch("/api/orders/:id", (req, res) => {
    const { status, supervisor_id } = req.body;
    const { id } = req.params;
    if (status && supervisor_id) {
      db.prepare("UPDATE orders SET status = ?, supervisor_id = ? WHERE id = ?").run(status, supervisor_id, id);
    } else if (status) {
      db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, id);
    } else if (supervisor_id) {
      db.prepare("UPDATE orders SET supervisor_id = ? WHERE id = ?").run(supervisor_id, id);
    }
    res.json({ success: true });
  });

  app.get("/api/orders/:id/items", (req, res) => {
    const items = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(req.params.id);
    res.json(items);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
