// Gemini API image adapter (Interactions API).
// Docs (checked 2026-12-21): https://ai.google.dev/gemini-api/docs/image-generation
// POST https://generativelanguage.googleapis.com/v1beta/interactions
//   headers: x-goog-api-key, Api-Revision: 2026-05-20
//   body: { model, input: [{ type: "text", text }, { type: "image", mime_type, data }],
//           response_format: { type: "image", background: "transparent", mime_type: "image/png", aspect_ratio } }
// Answer: steps[] with type "model_output", whose content[] has { type: "image", data } (base64).
// Native alpha (background "transparent") is documented for gemini-nano-banana-3 only.
export default {
  name: 'gemini',
  envKeys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
  defaultModel: 'gemini-nano-banana-3',
  docs: ['https://ai.google.dev/gemini-api/docs/image-generation'],
  terms: 'https://ai.google.dev/gemini-api/terms',
  async generate({ prompt, model, size = '1024x1024', transparent = true, refs = [], apiKey, fetch = globalThis.fetch }) {
    const [w, h] = size.split('x').map(Number);
    const g = (a, b) => (b ? g(b, a % b) : a);
    const aspect = w && h ? `${w / g(w, h)}:${h / g(w, h)}` : '1:1';
    const input = [{ type: 'text', text: prompt }, ...refs.map((r) => ({ type: 'image', mime_type: r.mime, data: Buffer.from(r.bytes).toString('base64') }))];
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({
        model,
        input,
        response_format: { type: 'image', background: transparent ? 'transparent' : 'auto', mime_type: 'image/png', aspect_ratio: aspect },
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`gemini ${res.status}: ${json.error?.message ?? 'request failed'}`);
    const img = (json.steps ?? []).filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? []).find((c) => c.type === 'image');
    if (!img?.data) throw new Error('gemini: response has no model_output image');
    return { bytes: Buffer.from(img.data, 'base64'), mime: img.mime_type ?? 'image/png', model: json.model ?? model };
  },
};
