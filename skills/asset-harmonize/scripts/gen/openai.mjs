// OpenAI Images API adapter.
// Docs (checked 2026-12-21):
//   https://platform.openai.com/docs/api-reference/images/create
//   https://platform.openai.com/docs/guides/image-generation
// Generation: POST /v1/images/generations, JSON { model, prompt, size, background, output_format }.
// With reference images: POST /v1/images/edits, multipart with repeated "image[]" files.
// Both answer { data: [{ b64_json }] }. Transparent output: background "transparent" with png or webp.
export default {
  name: 'openai',
  envKeys: ['OPENAI_API_KEY'],
  defaultModel: 'gpt-image-2.5-sunburst', // model id used in the guide's examples on the check date
  docs: [
    'https://platform.openai.com/docs/api-reference/images/create',
    'https://platform.openai.com/docs/guides/image-generation',
  ],
  terms: 'https://openai.com/policies/terms-of-use/',
  async generate({ prompt, model, size = '1024x1024', transparent = true, refs = [], apiKey, fetch = globalThis.fetch }) {
    const base = 'https://api.openai.com/v1/images';
    const background = transparent ? 'transparent' : 'auto';
    let res;
    if (refs.length === 0) {
      res = await fetch(`${base}/generations`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, prompt, size, background, output_format: 'png', n: 1 }),
      });
    } else {
      const form = new FormData();
      form.append('model', model);
      form.append('prompt', prompt);
      form.append('size', size);
      form.append('background', background);
      form.append('output_format', 'png');
      for (const r of refs) form.append('image[]', new Blob([r.bytes], { type: r.mime }), r.name);
      res = await fetch(`${base}/edits`, { method: 'POST', headers: { Authorization: `Bearer ${apiKey}` }, body: form });
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`openai ${res.status}: ${json.error?.message ?? 'request failed'}`);
    const b64 = json.data?.[0]?.b64_json;
    if (!b64) throw new Error('openai: response has no data[0].b64_json');
    return { bytes: Buffer.from(b64, 'base64'), mime: 'image/png', model: json.model ?? model };
  },
};
