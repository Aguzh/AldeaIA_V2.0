import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOUD_PROVIDER_BASE_URLS,
  createDefaultAIConfig,
  DEFAULT_CLOUD_MODELS,
  getAIProviderBadge,
  isExternalAIActive,
  listLocalModels,
  parseOllamaTags,
  parseOpenAIModels,
  parseStructuredAIJson,
  stripReasoningTags,
} from './aiProviders';
import type { CloudAIProvider } from '../types/simulation';

test('DEFAULT_CLOUD_MODELS cubre todos los proveedores de nube (Gemini, OpenAI, Claude, DeepSeek, Groq, OpenRouter, custom)', () => {
  const providers: CloudAIProvider[] = [
    'gemini',
    'openai',
    'anthropic',
    'deepseek',
    'groq',
    'openrouter',
    'custom_openai',
  ];
  for (const p of providers) {
    assert.ok(
      typeof DEFAULT_CLOUD_MODELS[p] === 'string' && DEFAULT_CLOUD_MODELS[p].length > 0,
      `Falta modelo por defecto para ${p}`
    );
  }
  assert.equal(DEFAULT_CLOUD_MODELS.deepseek, 'deepseek-chat');
  assert.equal(CLOUD_PROVIDER_BASE_URLS.openai, 'https://api.openai.com/v1');
  assert.equal(CLOUD_PROVIDER_BASE_URLS.groq, 'https://api.groq.com/openai/v1');
  assert.equal(CLOUD_PROVIDER_BASE_URLS.openrouter, 'https://openrouter.ai/api/v1');
});

test('createDefaultAIConfig ya no depende del nombre "qwen" del modelo', () => {
  const cfg = createDefaultAIConfig({
    enabled: true,
    model: 'llama3.2:3b',
    url: 'http://localhost:11434/api/generate',
  });
  assert.equal(cfg.modality, 'ollama_qwen'); // modalidad local Ollama (nombre heredado)
  assert.equal(cfg.localModel, 'llama3.2:3b');
});

test('isExternalAIActive detecta nube y local activo', () => {
  assert.equal(isExternalAIActive({ ...createDefaultAIConfig(), modality: 'cloud' }), true);
  assert.equal(
    isExternalAIActive(
      { ...createDefaultAIConfig(), modality: 'ollama_qwen', status: 'ready' },
      { enabled: true, url: 'http://localhost:11434', model: 'x' }
    ),
    true
  );
  assert.equal(
    isExternalAIActive(
      { ...createDefaultAIConfig(), modality: 'ollama_qwen', status: 'ready' },
      { enabled: false, url: '', model: 'x' }
    ),
    false
  );
  assert.equal(isExternalAIActive({ ...createDefaultAIConfig(), modality: 'none' }), false);
});

test('getAIProviderBadge reconoce DeepSeek/Groq/OpenRouter', () => {
  const badge = getAIProviderBadge({
    ...createDefaultAIConfig(),
    modality: 'cloud',
    cloudProvider: 'deepseek',
    cloudModel: 'deepseek-chat',
  });
  assert.equal(badge.label, 'Nube · DeepSeek (deepseek-chat)');
});

test('parseOllamaTags y parseOpenAIModels normalizan respuestas', () => {
  assert.deepEqual(parseOllamaTags({ models: [{ name: 'llama3.2:3b' }, { name: ' qwen2.5:3b ' }] }), [
    'llama3.2:3b',
    'qwen2.5:3b',
  ]);
  assert.deepEqual(parseOllamaTags(null), []);
  assert.deepEqual(parseOpenAIModels({ data: [{ id: 'gpt-4o-mini' }, { id: 'gpt-4o' }] }), [
    'gpt-4o-mini',
    'gpt-4o',
  ]);
  assert.deepEqual(parseOpenAIModels({}), []);
});

test('listLocalModels detecta modelos en Ollama /api/tags y OpenAI-compatible /models', async () => {
  const ollamaFetch = (async (url: string | URL | Request) => {
    assert.equal(String(url), 'http://localhost:11434/api/tags');
    return new Response(JSON.stringify({ models: [{ name: 'llama3.2:3b' }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as unknown as typeof fetch;
  const ollamaRes = await listLocalModels(
    { localProtocol: 'ollama', localUrl: 'http://localhost:11434/api/generate' },
    ollamaFetch
  );
  assert.equal(ollamaRes.ok, true);
  assert.deepEqual(ollamaRes.models, ['llama3.2:3b']);

  const openAiFetch = (async (url: string | URL | Request) => {
    assert.equal(String(url), 'http://localhost:1234/v1/models');
    return new Response(JSON.stringify({ data: [{ id: 'mistral-7b' }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as unknown as typeof fetch;
  const openAiRes = await listLocalModels(
    { localProtocol: 'openai_compatible', localUrl: 'http://localhost:1234/v1/chat/completions' },
    openAiFetch
  );
  assert.equal(openAiRes.ok, true);
  assert.deepEqual(openAiRes.models, ['mistral-7b']);
});

test('stripReasoningTags y parseStructuredAIJson limpian bloques <think> de modelos de razonamiento', () => {
  const raw = '<think>razono sobre la aldea y el clima</think>\n\n{"reply": "Hola, soy el Representante", "actions": []}';
  assert.equal(stripReasoningTags(raw), '{"reply": "Hola, soy el Representante", "actions": []}');
  const parsed = parseStructuredAIJson<{ reply?: string }>(raw);
  assert.equal(parsed?.reply, 'Hola, soy el Representante');

  // Sin bloque de razonamiento, el comportamiento no cambia
  assert.equal(stripReasoningTags('{"ok": true}'), '{"ok": true}');
});
