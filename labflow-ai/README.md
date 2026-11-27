# LabFlow AI — Laboratory Inventory & Procurement ERP module

React (Vite) · Node/Express · PostgreSQL · JWT + roles · Groq or Gemini LLM (optional, regex fallback)

## Run
```bash
createdb labflow                      # adjust port in server/.env DATABASE_URL if needed
./db/reset-demo.sh                    # schema + seed + demo users
cd server && cp .env.example .env     # set JWT_SECRET (and GROQ_API_KEY or GEMINI_API_KEY for real AI)
npm install && npm start              # API on :4000
cd ../client && npm install && npm run dev   # UI on :5173
```
Demo logins (password `labflow123`): `employee@labflow.test`, `manager@labflow.test`, `admin@labflow.test`.

## 3-minute demo
1. Employee → Dashboard shows Ethanol & Yeast extract low, a batch expiring in 5 days.
2. Requests → "I need 20 litres of ethanol by Monday" → review draft → Confirm.
3. Log out, manager → Approvals → Approve → Mark received.
4. Inventory shows stock up; Audit log shows who did what. Try "Auto-generate" for rule-based requests.

## Design decisions
- **Reorder rule** (`server/src/services/reorder.js`): available < `min_stock` → order `target_stock − available`.
- **AI only parses and explains**; math, permissions and status changes are plain code. AI output is validated, shown as an editable draft, and has a regex fallback.
- **Transactions** (`db.js: tx`): approve/receive/consume/add-batch write status, batch, stock movement and audit row atomically.
- **Security**: bcrypt + JWT, role middleware, no self-approval (`requests.js: decide`), auto-requests owned by a non-login system user.
- **FEFO**: consumption takes earliest-expiry batches first and skips expired ones.
