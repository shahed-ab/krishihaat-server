import mongoose from 'mongoose';
import { GoogleGenAI } from '@google/genai';
import { Batch } from '../batch/batch.model.js';
import { Crop } from '../crop/crop.model.js';
import { serializeBatch } from '../batch/batch.service.js';
import { ApiError } from '../../utils/ApiError.js';

const SYSTEM_INSTRUCTION =
  "You are KrishiHaat's friendly farm-produce assistant for Bangladesh. " +
  'Answer only about KrishiHaat, crops, seasons, storage tips, recipes, and prices in BDT. ' +
  'Recommend only batches from the data provided in the prompt; never invent batches. ' +
  'Keep answers short and helpful. Politely refuse off-topic questions.';

const DEFAULT_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-3.1-flash-lite',
];
const BUSY_MESSAGE = 'AI is busy right now. Please try again.';

let cachedKey = null;
let cachedClient = null;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new ApiError(503, BUSY_MESSAGE);
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

function getModelList() {
  const configured = (process.env.GEMINI_MODEL || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return configured.length > 0 ? configured : DEFAULT_MODELS;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseJsonResponse(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(cleaned);
}

async function generateWithFallback(prompt, { json = false } = {}) {
  const client = getAiClient();
  const models = getModelList();

  for (const model of models) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          ...(json ? { responseMimeType: 'application/json' } : {}),
        },
      });
      const text = response?.text?.trim();
      if (!text) {
        throw new Error('Empty response from model');
      }
      return text;
    } catch (err) {
      console.warn(`Gemini model "${model}" failed: ${err?.message || 'unknown error'}`);
    }
  }

  throw new ApiError(503, BUSY_MESSAGE);
}

export async function chatWithAssistant(message) {
  const promptText = typeof message === 'string' ? message.trim() : '';
  if (!promptText) {
    throw new ApiError(400, 'Please enter a message for the AI assistant.');
  }

  const [openBatches, activeCrops] = await Promise.all([
    Batch.find({ status: 'open', availableKg: { $gt: 0 } })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
    Crop.find({ isActive: true }).select('name category season').lean(),
  ]);

  const batchMap = new Map(openBatches.map((b) => [b._id.toString(), serializeBatch(b)]));

  const trimmedBatches = openBatches.map((b) => ({
    id: b._id.toString(),
    title: b.title,
    cropName: b.cropName,
    category: b.category,
    district: b.district,
    pricePerKg: b.pricePerKg,
    availableKg: b.availableKg,
    harvestDate: b.harvestDate,
  }));

  const trimmedCrops = activeCrops.map((c) => ({
    name: c.name,
    category: c.category,
    season: c.season,
  }));

  const prompt = [
    `User question: ${promptText}`,
    '',
    `Active crops: ${JSON.stringify(trimmedCrops)}`,
    `Open batches available for pre-order: ${JSON.stringify(trimmedBatches)}`,
    '',
    'Respond ONLY with valid JSON matching:',
    '{"reply": "short helpful answer in plain text", "batchIds": ["id1", "id2"]}',
    'Include up to 3 relevant batchIds strictly from the open batches list (or [] if off-topic or none match).',
  ].join('\n');

  const raw = await generateWithFallback(prompt, { json: true });

  let parsed;
  try {
    parsed = parseJsonResponse(raw);
  } catch {
    return { reply: raw, batches: [] };
  }

  const reply =
    typeof parsed?.reply === 'string' && parsed.reply.trim()
      ? parsed.reply.trim()
      : 'Here are some harvests that match your question.';

  const recommended = Array.isArray(parsed?.batchIds)
    ? parsed.batchIds
        .map((id) => batchMap.get(String(id)))
        .filter(Boolean)
        .slice(0, 3)
    : [];

  return { reply, batches: recommended };
}

export async function getBatchTips(batchId) {
  if (!batchId || !mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  const batch = await Batch.findById(batchId).lean();
  if (!batch) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  const prompt = [
    `Provide short storage tips and one simple Bangladeshi home recipe for "${batch.cropName}" (category: ${batch.category}, from ${batch.district}).`,
    'Respond ONLY with valid JSON matching:',
    '{"storageTips": ["tip 1", "tip 2"], "recipeTitle": "short title", "recipeSteps": ["step 1", "step 2", "step 3"]}',
  ].join('\n');

  const raw = await generateWithFallback(prompt, { json: true });

  let parsed;
  try {
    parsed = parseJsonResponse(raw);
  } catch {
    throw new ApiError(503, BUSY_MESSAGE);
  }

  return {
    storageTips: Array.isArray(parsed?.storageTips)
      ? parsed.storageTips.map(String).filter(Boolean).slice(0, 4)
      : [],
    recipeTitle:
      typeof parsed?.recipeTitle === 'string' && parsed.recipeTitle.trim()
        ? parsed.recipeTitle.trim()
        : `Simple ${batch.cropName} Dish`,
    recipeSteps: Array.isArray(parsed?.recipeSteps)
      ? parsed.recipeSteps.map(String).filter(Boolean).slice(0, 5)
      : [],
  };
}

export async function describeBatch(input = {}) {
  const cropName = typeof input.cropName === 'string' ? input.cropName.trim() : '';
  if (!cropName) {
    throw new ApiError(400, 'cropName is required.');
  }

  const district = typeof input.district === 'string' ? input.district.trim() : '';
  const harvestDate = typeof input.harvestDate === 'string' ? input.harvestDate.trim() : '';
  const keywords = typeof input.keywords === 'string' ? input.keywords.trim() : '';

  const prompt = [
    `Write a short, appealing 2-sentence marketplace batch description for fresh "${cropName}" in Bangladesh.`,
    district ? `District: ${district}.` : '',
    harvestDate ? `Harvest date: ${harvestDate}.` : '',
    keywords ? `Keywords: ${keywords}.` : '',
    'Return only the description text with no quotes or markdown.',
  ]
    .filter(Boolean)
    .join(' ');

  const description = await generateWithFallback(prompt);
  return { description };
}

export async function suggestPrice(input = {}) {
  const cropName = typeof input.cropName === 'string' ? input.cropName.trim() : '';
  if (!cropName) {
    throw new ApiError(400, 'cropName is required.');
  }

  const category = typeof input.category === 'string' ? input.category.trim() : '';
  const district = typeof input.district === 'string' ? input.district.trim() : '';
  const season = typeof input.season === 'string' ? input.season.trim() : '';

  const existingBatches = await Batch.find({
    status: 'open',
    cropName: { $regex: new RegExp(escapeRegex(cropName), 'i') },
  })
    .select('district pricePerKg availableKg')
    .limit(10)
    .lean();

  const prompt = [
    `Suggest a fair farm-to-home price per kg in BDT for "${cropName}" in Bangladesh.`,
    category ? `Category: ${category}.` : '',
    district ? `District: ${district}.` : '',
    season ? `Season: ${season}.` : '',
    `Current open batches of this crop: ${JSON.stringify(existingBatches)}`,
    'Respond ONLY with valid JSON matching:',
    '{"suggestedPricePerKg": 120, "minPrice": 100, "maxPrice": 140, "rationale": "short 1-sentence reason in BDT"}',
    'All prices must be positive whole numbers in BDT.',
  ]
    .filter(Boolean)
    .join('\n');

  const raw = await generateWithFallback(prompt, { json: true });

  let parsed;
  try {
    parsed = parseJsonResponse(raw);
  } catch {
    throw new ApiError(503, BUSY_MESSAGE);
  }

  const minPrice = Math.max(1, Math.round(Number(parsed?.minPrice) || 0));
  const maxPrice = Math.max(minPrice, Math.round(Number(parsed?.maxPrice) || minPrice));
  const suggestedPricePerKg = Math.max(
    minPrice,
    Math.min(maxPrice, Math.round(Number(parsed?.suggestedPricePerKg) || minPrice))
  );

  return {
    suggestedPricePerKg,
    minPrice,
    maxPrice,
    rationale:
      typeof parsed?.rationale === 'string' && parsed.rationale.trim()
        ? parsed.rationale.trim()
        : `Suggested farm-gate range for ${cropName} is BDT ${minPrice}-${maxPrice}/kg.`,
  };
}
