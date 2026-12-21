// Registry of bundled image-generation adapters. Each adapter is one file exporting:
//   name, envKeys (any one is enough), defaultModel, docs (official doc URLs), terms (provider terms URL),
//   async generate({ prompt, model, size, transparent, refs, apiKey, fetch }) -> { bytes: Buffer, mime, model }
// refs: [{ name, mime, bytes }] reference images (the anchor) for image-to-image derivatives.
// To add a provider, write <name>.mjs with the same exports and list it here.
import openai from './openai.mjs';
import gemini from './gemini.mjs';

export const adapters = [openai, gemini];
export const byName = (name) => adapters.find((a) => a.name === name);
