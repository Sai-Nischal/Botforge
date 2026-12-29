import { getCategoryDeterministicFaqs } from '../server/templates.ts';
import { ApiError, clean, type Env, type Body } from './data.ts';

async function generate(env: Env, prompt: string) {
  const model = env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
  if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY.startsWith('MY_'))
    throw new ApiError(503, 'Configure GEMINI_API_KEY in Pages.');
  const r = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) +
      ':generateContent',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
      signal: AbortSignal.timeout(25000),
      redirect: 'error',
    },
  );
  if (!r.ok) throw new ApiError(502, 'Gemini generation failed.');
  const response = (await r.json()) as Body;
  return JSON.parse(
    response.candidates[0].content.parts
      .filter((p: Body) => !p.thought)
      .map((p: Body) => p.text)
      .join(''),
  );
}

export async function businessDraft(env: Env, input: Body) {
  const query = clean(input.query, 1000);
  if (!query) throw new ApiError(400, 'Enter a business query.');
  const result = await generate(
    env,
    'Extract a business profile as JSON with string fields name, category, hours, phone, address, services. Leave unknown facts blank. Input: ' +
      JSON.stringify(query),
  );
  return Object.fromEntries(
    ['name', 'category', 'hours', 'phone', 'address', 'services'].map((k) => [k, clean(result[k], 500)]),
  );
}

export async function faqs(env: Env, input: Body) {
  const name = clean(input.name, 120);
  if (!name) throw new ApiError(400, 'Business name is required.');
  const profile = {
    name,
    category: clean(input.category),
    address: clean(input.address),
    phone: clean(input.phone),
    hours: clean(input.hours),
    services: clean(input.services, 1800),
    priceRange: clean(input.priceRange, 600),
    additionalInfo: clean(input.additionalInfo, 1000),
    website: clean(input.website),
  };
  const welcomeMessage = 'Welcome to ' + name + '! Ask me about hours, services or prices.';
  try {
    const result = await generate(
      env,
      'Return JSON with welcomeMessage (string) and faqs (exactly 12 objects with question and answer strings). List six common questions first. Use only the supplied business facts and invite the user to contact the business for unknowns. Data: ' +
        JSON.stringify(profile),
    );
    const items = result.faqs
      .slice(0, 12)
      .map((f: Body) => ({ question: clean(f.question, 200), answer: clean(f.answer, 1000) }));
    if (items.length === 12 && items.every((f: Body) => f.question && f.answer))
      return {
        source: 'ai',
        welcomeMessage: clean(result.welcomeMessage, 600) || welcomeMessage,
        faqs: items,
      };
  } catch {
    /* Local templates keep onboarding available during provider outages. */
  }
  const items = getCategoryDeterministicFaqs(
    {
      ...profile,
      phone: profile.phone || 'our support desk',
      address: profile.address || 'our main location',
    },
    profile.hours || 'Please contact us for hours',
    profile.services || 'Please ask for our current services',
    profile.priceRange || 'Contact us for a quote',
  );
  if (profile.additionalInfo)
    items[10] = { question: 'What else should I know?', answer: profile.additionalInfo };
  return { welcomeMessage, faqs: items.slice(0, 12), source: 'fallback' };
}
