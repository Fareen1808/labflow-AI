import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, HttpError } from '../db.js';
import { authenticate } from '../middleware/auth.js';

const r = Router();

r.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) throw new HttpError(400, 'Email and password required');
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(password, u.password_hash))) throw new HttpError(401, 'Invalid credentials');
  const user = { id: u.id, name: u.name, role: u.role };
  const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, user });
});

r.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

export default r;
