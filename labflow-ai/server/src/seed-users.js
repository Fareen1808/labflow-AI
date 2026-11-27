import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const users = [
  ['Asha Employee', 'employee@labflow.test', 'employee'],
  ['Rahul Employee', 'employee2@labflow.test', 'employee'],
  ['Meera Manager', 'manager@labflow.test', 'manager'],
  ['Admin', 'admin@labflow.test', 'admin'],
  ['System (auto)', 'system@labflow.local', 'admin'], // owner of auto-generated requests
];
const hash = await bcrypt.hash('labflow123', 10); // demo password
for (const [name, email, role] of users) {
  const pw = email.startsWith('system@') ? '!no-login' : hash; // system user can never log in
  await pool.query(
    `INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,$4)
     ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash`, [name, email, pw, role]);
}
console.log('Seeded demo users (password: labflow123)');
await pool.end();
