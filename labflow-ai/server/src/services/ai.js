// AI only PARSES text and EXPLAINS decisions. All stock math/permissions are plain code.
// Every AI call has a deterministic fallback so the app works without an API key.
// Provider: Groq (OpenAI-compatible) if GROQ_API_KEY is set, else Gemini, else deterministic fallback.
const provider = () => (process.env.GROQ_API_KEY ? 'groq' : process.env.GEMINI_API_KEY ? 'gemini' : null);
const KEY = () => provider();

async function groq(prompt, json) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
      temperature: 0,
      messages: [{ role: 'user', content: prompt }],
      ...(json && { response_format: { type: 'json_object' } }),
    }),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}`);
  return (await res.json()).choices?.[0]?.message?.content ?? '';
}

async function gemini(prompt, schema) {
  const body = { contents: [{ parts: [{ text: prompt }] }] };
  if (schema) body.generationConfig = { responseMimeType: 'application/json', responseSchema: schema };
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-2.5-flash'}:generateContent`,
    { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body: JSON.stringify(body) }
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  return (await res.json()).candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

// One entry point for the app; `schema` (Gemini) / json flag (Groq) request structured output.
const llm = (prompt, schema) => (provider() === 'groq' ? groq(prompt, !!schema) : gemini(prompt, schema));

const UNIT_ALIASES = { l: 'L', lt: 'L', ltr: 'L', litre: 'L', litres: 'L', liter: 'L', liters: 'L',
  kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', kilograms: 'kg', g: 'g', gram: 'g', grams: 'g',
  pcs: 'pcs', pc: 'pcs', piece: 'pcs', pieces: 'pcs', units: 'pcs' };

function nextWeekday(name) {
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const target = days.indexOf(name);
  const d = new Date();
  let diff = (target - d.getDay() + 7) % 7;
  if (diff === 0) diff = 7;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

function parseDate(text) {
  const t = text.toLowerCase();
  const iso = t.match(/\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];
  if (/\btomorrow\b/.test(t)) { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); }
  if (/\bnext week\b/.test(t)) { const d = new Date(); d.setDate(d.getDate() + 7); return d.toISOString().slice(0, 10); }
  const wd = t.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  return wd ? nextWeekday(wd[1]) : null;
}

function regexParse(text) {
  const m = text.toLowerCase().match(/(\d+(?:\.\d+)?)\s*([a-z]+)?/);
  return {
    quantity: m ? Number(m[1]) : null,
    unit: m && m[2] ? UNIT_ALIASES[m[2]] ?? null : null,
    neededBy: parseDate(text),
    priority: /urgent|asap|immediately|critical/i.test(text) ? 'high' : 'medium',
  };
}

// Returns a DRAFT only: { materialId, materialName, quantity, unit, neededBy, priority, engine }
export async function parseRequest(text, materials) {
  let parsed = null;
  let engine = 'regex';
  if (KEY()) {
    try {
      const prompt = `Extract a lab purchase request from the text. Today is ${new Date().toISOString().slice(0, 10)}.
Known materials: ${materials.map((m) => `${m.name} (${m.unit})`).join(', ')}.
Pick itemName exactly from the known materials if one matches, else best guess. neededBy is YYYY-MM-DD or empty.
Text: "${text}"`;
      const out = await llm(prompt + (provider() === 'groq' ? '\nReply with a JSON object with keys: itemName (string), quantity (number), unit (string), neededBy (YYYY-MM-DD or empty string), priority (low|medium|high).' : ''), {
        type: 'OBJECT',
        properties: {
          itemName: { type: 'STRING' }, quantity: { type: 'NUMBER' }, unit: { type: 'STRING' },
          neededBy: { type: 'STRING' }, priority: { type: 'STRING', enum: ['low', 'medium', 'high'] },
        },
        required: ['itemName', 'quantity'],
      });
      const j = JSON.parse(out);
      parsed = { itemName: j.itemName, quantity: Number(j.quantity), unit: j.unit, neededBy: j.neededBy || null, priority: j.priority };
      engine = provider();
    } catch (e) {
      console.warn('LLM parse failed, using fallback:', e.message);
    }
  }
  if (!parsed) parsed = { ...regexParse(text), itemName: null };

  const lower = text.toLowerCase();
  const name = (parsed.itemName || '').toLowerCase();
  const material =
    materials.find((m) => name && m.name.toLowerCase() === name) ||
    materials.find((m) => lower.includes(m.name.toLowerCase())) ||
    materials.find((m) => name && (m.name.toLowerCase().includes(name) || name.includes(m.name.toLowerCase())));

  // Validate AI output before the human ever sees it.
  const quantity = Number(parsed.quantity);
  const validDate = parsed.neededBy && /^\d{4}-\d{2}-\d{2}$/.test(parsed.neededBy) ? parsed.neededBy : null;
  return {
    materialId: material?.id ?? null,
    materialName: material?.name ?? parsed.itemName ?? null,
    quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : null,
    unit: material?.unit ?? parsed.unit ?? null,
    neededBy: validDate,
    priority: ['low', 'medium', 'high'].includes(parsed.priority) ? parsed.priority : 'medium',
    engine,
  };
}

export async function explainPriority({ name, unit, available, min_stock, quantity, priority, soonestExpiryDays }) {
  const fallback =
    `${name} stock is ${available} ${unit}, below the minimum of ${min_stock} ${unit}; ordering ${quantity} ${unit} restores it. Priority: ${priority}.` +
    (soonestExpiryDays != null && soonestExpiryDays <= 30 ? ` A batch expires in ${soonestExpiryDays} days.` : '');
  if (!KEY()) return fallback;
  try {
    const out = await llm(
      `In ONE plain-English sentence (max 30 words), explain to a lab manager why this purchase is ${priority} priority. ` +
      `Facts: ${name}, available ${available} ${unit}, minimum ${min_stock} ${unit}, order ${quantity} ${unit}` +
      (soonestExpiryDays != null ? `, soonest batch expires in ${soonestExpiryDays} days` : '') + '.'
    );
    return out.trim() || fallback;
  } catch {
    return fallback;
  }
}

export async function dashboardInsight(stats) {
  const fallback = `${stats.low} item(s) are below minimum stock, ${stats.expiring} batch(es) expire within 30 days and ${stats.pending} request(s) await approval.`;
  if (!KEY()) return fallback;
  try {
    const out = await llm(`Give a 2-sentence inventory insight for a lab manager from this data: ${JSON.stringify(stats)}`);
    return out.trim() || fallback;
  } catch {
    return fallback;
  }
}
