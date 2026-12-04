const section = (typeof input !== "undefined" && input && input.section) ? input.section : "all";

const DIARY_FOLDER_NAME = "Ежедневник";
const MANUAL_HABITS_PREFIX = "dh_today_manual_habits_v1:";

function clearManualHabitOverrideForDate(dateISO, habitKey) {
  try {
    const storageKey = MANUAL_HABITS_PREFIX + dateISO;
    const raw = window.localStorage?.getItem(storageKey);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && habitKey in parsed) {
      delete parsed[habitKey];
      window.localStorage?.setItem(storageKey, JSON.stringify(parsed));
    }
  } catch {}
}

function getNutritionPlugin() {
  return app.plugins?.plugins?.["my-nutrition-tracker"] ?? null;
}

function getWorkoutPlugin() {
  return app.plugins?.plugins?.["my-workout-companion"] ?? null;
}

const HEALTH_GOAL_PATH = "_system/health-goal.json";
const HEALTH_RECORDS_PATH = "_system/health-records.json";
const OPENROUTER_CONFIG_PATH = "_system/openrouter.json";
const HEALTH_MUSCLE_GROUPS = ["Спина", "Грудь", "Плечи", "Бицепс", "Трицепс", "Хват", "Кор", "Ноги"];
const HEALTH_MUSCLE_TARGETS = {
  "Спина": { min: 10, max: 18, major: true },
  "Грудь": { min: 10, max: 16, major: true },
  "Ноги": { min: 8, max: 16, major: true },
  "Плечи": { min: 6, max: 14, major: false, hint: "пайк / стойка" },
  "Трицепс": { min: 6, max: 14, major: false },
  "Бицепс": { min: 6, max: 14, major: false, hint: "обратный хват / кольца" },
  "Кор": { min: 6, max: 12, major: false, hint: "уголок / подъёмы ног" },
  "Хват": { min: 4, max: 10, major: false, hint: "вис на турнике" }
};
const HEALTH_GOAL_META = {
  cut: { label: "Сушка", kcalDelta: -400, proteinPerKg: 2.0, fatMaxPerKg: 0.85, carbsPrefix: "≤ ", accent: "var(--color-orange, #e5a158)" },
  maintain: { label: "Поддержание", kcalDelta: 0, proteinPerKg: 1.8, fatMaxPerKg: 0.95, carbsPrefix: "~", accent: "var(--color-blue, #599ed6)" },
  bulk: { label: "Набор", kcalDelta: 250, proteinPerKg: 1.8, fatMaxPerKg: 1.0, carbsPrefix: "≥ ", accent: "var(--color-green, #4aab80)" }
};

const DEFAULT_EXERCISE_MUSCLES = {
  "Выходы силой": { primary: ["Спина", "Грудь", "Трицепс"], secondary: ["Плечи", "Хват"] },
  "Подтягивания": { primary: ["Спина"], secondary: ["Бицепс", "Хват"] },
  "Высокие подтягивания": { primary: ["Спина"], secondary: ["Бицепс", "Хват", "Плечи"] },
  "Брусья": { primary: ["Грудь", "Трицепс"], secondary: ["Плечи"] },
  "Брусья на кольцах": { primary: ["Грудь", "Трицепс"], secondary: ["Плечи", "Кор"] },
  "Жим на брусьях": { primary: ["Грудь", "Трицепс"], secondary: ["Плечи"] },
  "Жим на кольцах": { primary: ["Грудь", "Трицепс"], secondary: ["Плечи", "Кор"] },
  "Подтягивания на кольцах": { primary: ["Спина"], secondary: ["Бицепс", "Хват"] },
  "Подводящие к выходу на кольцах": { primary: ["Спина", "Хват"], secondary: ["Бицепс", "Грудь", "Трицепс"] },
  "Отжимания на кольцах": { primary: ["Грудь"], secondary: ["Трицепс", "Плечи", "Кор"] },
  "Отжимания от пола": { primary: ["Грудь"], secondary: ["Трицепс", "Плечи", "Кор"] },
  "Приседания": { primary: ["Ноги"], secondary: ["Кор"] },
  "Выпады": { primary: ["Ноги"], secondary: ["Кор"] },
  "Подъёмы на носки": { primary: [], secondary: ["Ноги"] },
  "Вис на турнике": { primary: ["Хват"], secondary: ["Спина", "Плечи"] },
  "Передний вис": { primary: ["Спина", "Кор"], secondary: ["Хват", "Плечи"] },
  "Уголок на турнике": { primary: ["Кор"], secondary: ["Хват", "Плечи"] },
  "Уголок на паралетсах": { primary: ["Кор"], secondary: ["Трицепс", "Плечи"] }
};

const MEAL_LINE_REGEX = /^[-*]\s*(?:(\d{1,2}:\d{2})\s*[·•|]\s*)?(.+?)\s*[·•|]\s*([\d.,]+)\s*(г|мл|шт|порц\.?)?(?:\s*\([^)]*\))?\s*[·•|]\s*([\d.,]+)\s*ккал(?:\s*[·•|]\s*Б:\s*([\d.,]+)\s*г?\s*[·•|]\s*Ж:\s*([\d.,]+)\s*г?\s*[·•|]\s*У:\s*([\d.,]+)\s*г?)?/i;
const FLUID_LINE_REGEX = /^[-*]\s*(?:(\d{1,2}:\d{2})\s*[·•|]\s*)?(.+?)\s*[·•|]\s*([\d.,]+)\s*мл(?:\s*[·•|]\s*=\s*([\d.,]+)\s*мл(?:\s*воды)?)?\s*$/i;

const NUT_TREAT_NAME_RE = /сникерс|милки|твикс|марс|баунти|киткат|шоколад|конфет|печень|вафл|пряник|торт|пирожн|пончик|круассан|булочк|ватрушк|чипс|сухарик|бургер|пицц|чебупицц|шаурм|фри|наггетс|кола|пепси|фанта|спрайт|газировк|энергетик|морожен|зефир|мармелад|нутелл|сырок|глазир|фастфуд|майонез|сосиск|колбас|кекс|маффин|брауни|донат|халв|козинак|батончик/i;
const NUT_BASE_NAME_RE = /протеин|орех|миндал|фундук|кешью|арахис|фисташк|семечк|авокадо|масло|яйц|творог|сырник|рыб|лосос|семг|форел|скумбр|сельд|куриц|курин|индейк|говядин|свинин|мясо|гречк|рис|овсян|макарон|хлеб|банан|яблок|ягод|овощ|капуст|молок|кефир|йогурт|плов|сыр(?![а-яё])/i;

const MEAL_TAIL_WATER_RE = /[·•|]\s*Вода:\s*([\d.,]+)\s*мл/i;
const MEAL_TAIL_NA_RE = /[·•|]\s*Na:\s*([\d.,]+)\s*мг/i;
const MEAL_TAIL_K_RE = /[·•|]\s*K:\s*([\d.,]+)\s*мг/i;
const MEAL_TAIL_SUGAR_RE = /[·•|]\s*Сах:\s*([\d.,]+)\s*г/i;

function parseClockMinutes(v) {
  if (typeof v !== "string") return null;
  const m = v.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = Number(m[1]), mm = Number(m[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function formatClockMinutes(totalMin) {
  const norm = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(norm / 60)).padStart(2, "0");
  const mm = String(norm % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function inferHealthFoodQuality(name, kcalPer100, pPer100, fPer100, cPer100) {
  const n = String(name || "").trim();
  if (/протеин/i.test(n)) return "base";
  if (NUT_TREAT_NAME_RE.test(n)) return "treat";
  if (NUT_BASE_NAME_RE.test(n)) return "base";
  if (kcalPer100 != null && fPer100 != null && cPer100 != null && pPer100 != null) {
    if (kcalPer100 >= 320 && fPer100 >= 12 && cPer100 >= 30 && pPer100 < 10) return "treat";
    if (kcalPer100 >= 300 && cPer100 >= 70 && pPer100 < 5) return "treat";
  }
  return "base";
}

async function loadFoodQualityMap() {
  const map = new Map();
  const register = (foods) => {
    if (!Array.isArray(foods)) return;
    for (const f of foods) {
      if (!f || !f.name) continue;
      const key = String(f.name).toLowerCase().replace(/\s+/g, " ").trim();
      const q = f.quality === "base" || f.quality === "treat"
        ? f.quality
        : inferHealthFoodQuality(f.name, f.kcalPer100, f.proteinPer100, f.fatPer100, f.carbsPer100);
      map.set(key, q);
    }
  };
  try {
    const nutPlugin = getNutritionPlugin();
    const loaded = nutPlugin?.foodStore?.getAllFoods?.();
    if (Array.isArray(loaded) && loaded.length > 0) {
      register(loaded);
      return map;
    }
    const dbPath = nutPlugin?.settings?.foodDbPath || "Знания/База продуктов.json";
    if (await app.vault.adapter.exists(dbPath)) {
      const parsed = JSON.parse(await app.vault.adapter.read(dbPath));
      if (parsed && Array.isArray(parsed.foods)) register(parsed.foods);
    }
  } catch {}
  return map;
}

async function loadHealthGoalConfig() {
  const fallback = { version: 1, mode: "maintain", cutDeltaKcal: -400, bulkDeltaKcal: 250 };
  try {
    const adapter = app.vault.adapter;
    if (await adapter.exists(HEALTH_GOAL_PATH)) {
      const raw = await adapter.read(HEALTH_GOAL_PATH);
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        const mode = ["cut", "maintain", "bulk"].includes(parsed.mode) ? parsed.mode : "maintain";
        return { ...fallback, ...parsed, mode };
      }
    }
  } catch {}
  return fallback;
}

async function saveHealthGoalConfig(config) {
  try {
    const adapter = app.vault.adapter;
    if (!(await adapter.exists("_system"))) {
      try { await app.vault.createFolder("_system"); } catch {}
    }
    await adapter.write(HEALTH_GOAL_PATH, JSON.stringify(config, null, 2));
  } catch {}
}

async function loadHealthRecordsConfig() {
  const fallback = { version: 1, hiddenKeys: [], pinnedKeys: [] };
  try {
    const adapter = app.vault.adapter;
    if (await adapter.exists(HEALTH_RECORDS_PATH)) {
      const parsed = JSON.parse(await adapter.read(HEALTH_RECORDS_PATH));
      if (parsed && typeof parsed === "object") {
        const cleanArr = (v) =>
          Array.isArray(v)
            ? [...new Set(v.filter((x) => typeof x === "string" && x.trim()))]
            : [];
        return {
          version: 1,
          hiddenKeys: cleanArr(parsed.hiddenKeys),
          pinnedKeys: cleanArr(parsed.pinnedKeys)
        };
      }
    }
  } catch {}
  return fallback;
}

async function saveHealthRecordsConfig(config) {
  try {
    const adapter = app.vault.adapter;
    if (!(await adapter.exists("_system"))) {
      try { await app.vault.createFolder("_system"); } catch {}
    }
    const payload = {
      version: 1,
      hiddenKeys: [...new Set(config.hiddenKeys || [])],
      pinnedKeys: [...new Set(config.pinnedKeys || [])]
    };
    await adapter.write(HEALTH_RECORDS_PATH, JSON.stringify(payload, null, 2));
  } catch {}
}

const DEFAULT_OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

async function loadOpenRouterConfig() {
  try {
    const adapter = app.vault.adapter;
    if (!(await adapter.exists(OPENROUTER_CONFIG_PATH))) return null;
    const raw = (await adapter.read(OPENROUTER_CONFIG_PATH)).replace(/^\uFEFF/, "");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;

    if (Array.isArray(parsed.providers)) {
      const list = [];
      for (const item of parsed.providers) {
        if (!item || typeof item !== "object" || item.enabled === false) continue;
        const url = typeof item.url === "string" && item.url.trim()
          ? item.url.trim()
          : DEFAULT_OPENROUTER_URL;
        const model = typeof item.model === "string" && item.model.trim()
          ? item.model.trim()
          : (url.includes("openrouter.ai") ? "openrouter/free" : "");
        const apiKey = typeof item.apiKey === "string" ? item.apiKey.trim() : "";
        if (!model) continue;
        const name = typeof item.name === "string" && item.name.trim()
          ? item.name.trim()
          : model;
        const reasoning = item.reasoning && typeof item.reasoning === "object"
          ? item.reasoning
          : null;
        list.push({ name, url, apiKey, model, reasoning });
      }
      return list;
    }

    return [{
      name: "OpenRouter",
      url: DEFAULT_OPENROUTER_URL,
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey.trim() : "",
      model: typeof parsed.model === "string" && parsed.model.trim()
        ? parsed.model.trim()
        : "openrouter/free",
      reasoning: { effort: "low" }
    }];
  } catch {
    return null;
  }
}

function getObsidianRequestUrl() {
  try {
    if (typeof requestUrl === "function") return requestUrl;
    if (typeof window.requestUrl === "function") return window.requestUrl;
    if (typeof require === "function") {
      const obs = require("obsidian");
      if (obs && typeof obs.requestUrl === "function") return obs.requestUrl;
    }
  } catch {}
  return null;
}

function normalizeHttpHeaders(hdrs) {
  const out = {};
  if (!hdrs) return out;
  if (typeof hdrs.forEach === "function") {
    hdrs.forEach((v, k) => { out[String(k).toLowerCase()] = String(v); });
  } else if (typeof hdrs === "object") {
    for (const [k, v] of Object.entries(hdrs)) {
      if (v != null) out[String(k).toLowerCase()] = String(v);
    }
  }
  return out;
}

function parseRateLimitResetMs(headers, nowMs) {
  const retryAfter = headers["retry-after"]?.trim();
  if (retryAfter) {
    const sec = Number(retryAfter);
    if (Number.isFinite(sec) && sec > 0) return nowMs + Math.ceil(sec * 1000);
    const parsedDate = Date.parse(retryAfter);
    if (Number.isFinite(parsedDate)) return parsedDate;
  }

  for (const key of ["x-ratelimit-reset", "x-ratelimit-reset-requests", "ratelimit-reset"]) {
    const val = headers[key]?.trim();
    if (!val) continue;
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      if (num >= 1e12) return num;
      if (num >= 1e9) return num * 1000;
      return nowMs + Math.ceil(num * 1000);
    }
    const durMatch = val.match(
      /^(?:(\d+(?:\.\d+)?)h)?(?:(\d+(?:\.\d+)?)m(?!s))?(?:(\d+(?:\.\d+)?)s)?(?:(\d+(?:\.\d+)?)ms)?$/i
    );
    if (durMatch && (durMatch[1] || durMatch[2] || durMatch[3] || durMatch[4])) {
      const ms =
        (Number(durMatch[1] || 0) * 3600 +
          Number(durMatch[2] || 0) * 60 +
          Number(durMatch[3] || 0)) * 1000 +
        Number(durMatch[4] || 0);
      if (ms > 0) return nowMs + Math.ceil(ms);
    }
    const parsedDate = Date.parse(val);
    if (Number.isFinite(parsedDate)) return parsedDate;
  }
  return null;
}

function formatRateLimitMessage(headers, apiErr) {
  const now = Date.now();
  const resetMs = parseRateLimitResetMs(headers, now);
  if (resetMs !== null && resetMs > now - 5000) {
    const diffSec = Math.max(1, Math.ceil((resetMs - now) / 1000));
    if (diffSec <= 90) return `Попробуй через ${diffSec} с`;
    const dt = new Date(resetMs);
    const pad2 = (n) => String(n).padStart(2, "0");
    const timeStr = `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
    const nowDt = new Date(now);
    const sameDay =
      dt.getFullYear() === nowDt.getFullYear() &&
      dt.getMonth() === nowDt.getMonth() &&
      dt.getDate() === nowDt.getDate();
    return sameDay
      ? `Лимит до ${timeStr}`
      : `Лимит до ${pad2(dt.getDate())}.${pad2(dt.getMonth() + 1)} в ${timeStr}`;
  }
  return apiErr || "Лимит запросов (HTTP 429)";
}

const cleanAiLine = (line) =>
  String(line || "")
    .replace(/^\s*(?:[-*•—–]\s+|\d+[.)]\s+)/, "")
    .replace(/\*\*/g, "")
    .trim();

async function callOpenRouter(systemPrompt, userPrompt, { temperature = 0.2, maxTokens = 8192 } = {}) {
  const allProviders = await loadOpenRouterConfig();
  if (!allProviders) {
    return { ok: false, error: `Файл ${OPENROUTER_CONFIG_PATH} не найден или повреждён.` };
  }
  const providers = allProviders.filter(
    (p) => p.apiKey && !p.apiKey.includes("сюда-вставь")
  );
  if (!providers.length) {
    return { ok: false, error: `Вставь API-ключ в ${OPENROUTER_CONFIG_PATH}.` };
  }

  const extractContent = (msg) => {
    if (!msg) return "";
    if (typeof msg.content === "string") return msg.content;
    if (Array.isArray(msg.content)) {
      return msg.content
        .map(p => (typeof p === "string" ? p : typeof p?.text === "string" ? p.text : ""))
        .join("\n");
    }
    return "";
  };

  const errors = [];
  const prefixErr = (p, msg) => (providers.length > 1 ? `${p.name}: ${msg}` : msg);

  for (const provider of providers) {
    const payload = {
      model: provider.model,
      temperature,
      max_tokens: Math.max(maxTokens, 8192),
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ]
    };
    if (provider.reasoning) payload.reasoning = provider.reasoning;
    const reqBody = JSON.stringify(payload);

    const headers = {
      Authorization: `Bearer ${provider.apiKey}`,
      "Content-Type": "application/json"
    };
    if (provider.url.includes("openrouter.ai")) {
      headers["HTTP-Referer"] = "https://obsidian.md";
      headers["X-Title"] = "Obsidian Health Advisor";
    }

    const maxAttempts = providers.length === 1 || provider.model === "openrouter/free" ? 2 : 1;
    let providerErr = "";

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      let status = 0;
      let rawText = "";
      let parsedJson = null;
      let resHeaders = {};

      try {
        const obsReq = getObsidianRequestUrl();
        if (obsReq) {
          const res = await obsReq({
            url: provider.url,
            method: "POST",
            headers,
            body: reqBody,
            throw: false
          });
          status = res.status;
          rawText = typeof res.text === "string" ? res.text : "";
          resHeaders = normalizeHttpHeaders(res.headers);
          try {
            if (res.json && typeof res.json === "object") parsedJson = res.json;
          } catch {}
        } else {
          const res = await fetch(provider.url, {
            method: "POST",
            headers,
            body: reqBody
          });
          status = res.status;
          rawText = await res.text();
          resHeaders = normalizeHttpHeaders(res.headers);
        }
      } catch (err) {
        providerErr = `Нет ответа (${err instanceof Error ? err.message : String(err)})`;
        break;
      }

      let data = parsedJson;
      if (!data && rawText) {
        try { data = JSON.parse(rawText); } catch {}
      }

      if (status < 200 || status >= 300) {
        const apiErr = data?.error?.message || data?.message || "";
        if (status === 429) {
          const mergedHeaders = {
            ...normalizeHttpHeaders(data?.error?.metadata?.headers),
            ...resHeaders
          };
          providerErr = formatRateLimitMessage(mergedHeaders, apiErr);
        } else if (status === 401 || status === 403) {
          providerErr = "Ключ отклонён";
        } else if (status === 402) {
          providerErr = apiErr || "Нужна бесплатная модель";
        } else {
          providerErr = apiErr || `HTTP ${status}`;
        }
        break;
      }

      const rawContent = extractContent(data?.choices?.[0]?.message)
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/<think>[\s\S]*$/gi, "")
        .trim();

      if (rawContent) {
        return {
          ok: true,
          content: rawContent,
          model: typeof data?.model === "string" && data.model.trim() ? data.model.trim() : provider.model
        };
      }

      const finish = data?.choices?.[0]?.finish_reason || "нет";
      const hasReasoning = Boolean(
        data?.choices?.[0]?.message?.reasoning ||
        data?.choices?.[0]?.message?.reasoning_content
      );
      providerErr = `Пустой ответ (finish: ${finish}${hasReasoning ? ", ушло в reasoning" : ""})`;
    }

    if (providerErr) errors.push(prefixErr(provider, providerErr));
  }

  return {
    ok: false,
    error: errors.length ? errors.join(" | ") : "Все ИИ-провайдеры недоступны."
  };
}

async function askOpenRouterAdvisorCheck(summaryText) {
  const systemPrompt = [
    "Ты проверяешь план тренировки по калистенике и воркауту с доп. весом, который сгенерировал алгоритм по истории пользователя.",
    "Ищи ТОЛЬКО реальные проблемы: перегруз невосстановленной мышцы, резкий скачок веса/объёма, конфликт упражнений, длительность >75 мин или логический сбой.",
    "НЕ выдумывай замечания ради галочки. Если план логичный и безопасный — так и скажи.",
    "Отвечай на русском, без приветствий, заголовков и таблиц. Строгий формат:",
    "1-я строка: ровно одно слово — ОК или ВНИМАНИЕ.",
    "Далее 1–3 короткие строки (до 18 слов каждая): если ОК — коротко почему план адекватен; если ВНИМАНИЕ — конкретная проблема и что скорректировать."
  ].join("\n");

  const res = await callOpenRouter(systemPrompt, summaryText);
  if (!res.ok) return res;

  const rawLines = res.content.split(/\r?\n/).map(cleanAiLine).filter(Boolean);

  let verdict = "ok";
  let lines = rawLines;
  if (rawLines.length > 0) {
    const first = rawLines[0];
    if (/^внимание(?![а-яё])/i.test(first)) {
      verdict = "warn";
      const restFirst = first.replace(/^внимание[:.\s—–-]*/i, "").trim();
      lines = restFirst ? [restFirst, ...rawLines.slice(1)] : rawLines.slice(1);
    } else if (/^ок(?![а-яё])/i.test(first)) {
      verdict = "ok";
      const restFirst = first.replace(/^ок[:.\s—–-]*/i, "").trim();
      lines = restFirst ? [restFirst, ...rawLines.slice(1)] : rawLines.slice(1);
    }
  }

  return {
    ok: true,
    verdict,
    lines: (lines.length ? lines : [res.content]).slice(0, 4),
    model: res.model
  };
}

async function askOpenRouterAdjustPlan(summaryText, basePlan, direction, availableWeights) {
  const dirGoal = direction === "easier"
    ? "Сделай план ЛЕГЧЕ примерно на 20–30%: уменьши число подходов в базе на 1, либо снизь доп. вес на ступень (из весов пользователя или до 0), либо сократи повторы/убери лишнюю добивку. Сохрани фокус дня."
    : "Сделай план СЛОЖНЕЕ примерно на 15–25%: добавь 1 рабочий подход в базовых упражнениях, либо аккуратно подними целевые повторы/секунды, либо подними вес (только из доступных весов пользователя или логичным шагом), либо усиль добивку. Длительность не выше 70–75 мин, не смешивай верх и ноги.";

  const systemPrompt = [
    "Ты редактируешь готовый JSON-план тренировки по калистенике и воркауту с доп. весом.",
    dirGoal,
    "Используй только существующие названия упражнений из исходного плана (не выдумывай экзотику).",
    "Верни СТРОГО один валидный JSON-объект без пояснений и без markdown-разметки:",
    '{"note":"кратко в 1 строку до 16 слов, что именно изменено","plan":[{"name":"string","variant":"optional","weight":0,"sets":4,"target":"12","rest":120}]}',
    "Поля: weight — число в кг (0 для своего веса), sets — целое 1..10, target — строка вроде \"12\", \"MAX→6\" или \"20с\", rest — секунды (60..240)."
  ].join("\n");

  const userPrompt = [
    summaryText,
    availableWeights?.length ? `Доступные доп. веса пользователя (кг): ${availableWeights.join(", ")}.` : "",
    "Исходный JSON-план:",
    JSON.stringify(basePlan)
  ].filter(Boolean).join("\n");

  const res = await callOpenRouter(systemPrompt, userPrompt, { temperature: 0.25, maxTokens: 2500 });
  if (!res.ok) return res;

  const jsonMatch = res.content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return { ok: false, error: "Модель не вернула JSON-план — нажми ещё раз." };
  }

  let parsed = null;
  try { parsed = JSON.parse(jsonMatch[0]); } catch {}
  if (!parsed || !Array.isArray(parsed.plan) || parsed.plan.length === 0) {
    return { ok: false, error: "Некорректный формат плана от модели — попробуй повторно." };
  }

  const sanitized = [];
  for (let i = 0; i < parsed.plan.length; i++) {
    const raw = parsed.plan[i];
    if (!raw || typeof raw !== "object") continue;
    const fallback = basePlan[Math.min(i, basePlan.length - 1)] || {};
    const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : (fallback.name || "");
    if (!name) continue;

    let w = typeof raw.weight === "number"
      ? raw.weight
      : parseFloat(String(raw.weight ?? "").replace(",", ".").replace(/[^\d.]/g, ""));
    if (!Number.isFinite(w) || w < 0) w = Number(fallback.weight) || 0;
    w = Math.min(100, Math.round(w * 2) / 2);

    let sets = Math.round(Number(raw.sets));
    if (!Number.isFinite(sets) || sets < 1) sets = Number(fallback.sets) || 3;
    sets = Math.max(1, Math.min(12, sets));

    let rest = Number(raw.rest);
    if (!Number.isFinite(rest) || rest <= 0) rest = Number(fallback.rest) || 120;
    if (rest < 15) rest = rest * 60;
    rest = Math.max(30, Math.min(360, Math.round(rest / 15) * 15));

    const target = raw.target != null && String(raw.target).trim()
      ? String(raw.target).trim()
      : String(fallback.target || "10");

    const variant = typeof raw.variant === "string" && raw.variant.trim() && raw.variant.trim() !== "Основной"
      ? raw.variant.trim()
      : (fallback.variant && fallback.variant !== "Основной" ? fallback.variant : undefined);

    sanitized.push({
      name,
      ...(variant ? { variant } : {}),
      weight: w,
      sets,
      target,
      rest
    });
  }

  if (!sanitized.length) {
    return { ok: false, error: "После проверки план оказался пустым — попробуй повторно." };
  }

  return {
    ok: true,
    direction,
    note: typeof parsed.note === "string" ? cleanAiLine(parsed.note) : "",
    plan: sanitized,
    model: res.model
  };
}

async function askOpenRouterWeeklyReview(digestText) {
  const systemPrompt = [
    "Ты делаешь краткий разбор стыка «питание + вес + тренировки» за последние 14 дней по реальным цифрам пользователя.",
    "Никаких приветствий, общих банальностей и воды. Опирайся только на переданные данные; если данных нет — не выдумывай.",
    "Отвечай на русском. Строгий формат — ровно 3 или 4 строки, каждая начинается с одного из тегов:",
    "УЗКОЕ МЕСТО: <главный тормоз или перекос на стыке питания, веса и тренировок, с цифрами>",
    "СИЛЬНО: <что идёт хорошо и менять не нужно>",
    "ШАГ: <конкретное действие на следующую неделю с цифрами>",
    "Максимум 20 слов на строку. Без списков, заголовков и жирного шрифта."
  ].join("\n");

  const res = await callOpenRouter(systemPrompt, digestText, { temperature: 0.25, maxTokens: 2500 });
  if (!res.ok) return res;

  const rawLines = res.content.split(/\r?\n/).map(cleanAiLine).filter(Boolean);
  const items = [];
  for (const line of rawLines) {
    if (/^узкое место(?![а-яё])/i.test(line)) {
      const text = line.replace(/^узкое место[:.\s—–-]*/i, "").trim();
      if (text) items.push({ kind: "warn", tag: "Узкое место", text });
    } else if (/^сильно(?![а-яё])/i.test(line)) {
      const text = line.replace(/^сильно[:.\s—–-]*/i, "").trim();
      if (text) items.push({ kind: "good", tag: "Сильно", text });
    } else if (/^шаг(?![а-яё])/i.test(line)) {
      const text = line.replace(/^шаг[:.\s—–-]*/i, "").trim();
      if (text) items.push({ kind: "step", tag: "Шаг", text });
    } else if (items.length < 4) {
      items.push({ kind: "info", tag: "Заметка", text: line });
    }
  }

  return {
    ok: true,
    items: (items.length ? items : [{ kind: "info", tag: "Разбор", text: res.content }]).slice(0, 4),
    model: res.model
  };
}

function parseMealsFromDiaryContent(content) {
  const meals = [];
  if (!content) return meals;
  const lines = content.split(/\r?\n/);
  let inNutrition = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^#{1,6}\s+/.test(line)) {
      inNutrition = /^#{1,6}\s+Питание(?:\s|$)/i.test(line);
      continue;
    }
    if (!inNutrition || !line) continue;
    const m = line.match(MEAL_LINE_REGEX);
    if (!m) continue;
    const toN = (s) => {
      if (s == null || s === "") return null;
      const n = Number(String(s).replace(",", "."));
      return Number.isFinite(n) ? n : null;
    };
    const timeStr = m[1] || "";
    const name = (m[2] || "").trim();
    const amount = toN(m[3]);
    const unit = (m[4] || "г").toLowerCase();
    const kcal = toN(m[5]);
    const p = toN(m[6]) ?? 0;
    const f = toN(m[7]) ?? 0;
    const c = toN(m[8]) ?? 0;
    const tail = line.slice(m[0].length);
    const tailVal = (re) => {
      if (!tail) return null;
      const tm = tail.match(re);
      return tm ? toN(tm[1]) : null;
    };
    const waterMl = tailVal(MEAL_TAIL_WATER_RE);
    const sodiumMg = tailVal(MEAL_TAIL_NA_RE);
    const potassiumMg = tailVal(MEAL_TAIL_K_RE);
    const sugarG = tailVal(MEAL_TAIL_SUGAR_RE);
    const hasFluidOrMicro =
      (waterMl != null && waterMl > 0) ||
      (sodiumMg != null && sodiumMg > 0) ||
      (potassiumMg != null && potassiumMg > 0) ||
      (sugarG != null && sugarG > 0);
    if (!name || kcal == null || kcal < 0 || (kcal === 0 && !hasFluidOrMicro)) continue;
    const minutes = parseClockMinutes(timeStr);
    const hour = minutes !== null ? Math.floor(minutes / 60) : null;
    meals.push({
      timeStr,
      minutes,
      hour,
      name,
      amount: amount ?? 0,
      unit,
      kcal,
      p,
      f,
      c,
      waterMl: waterMl != null && waterMl > 0 ? Math.round(waterMl) : null,
      sodiumMg: sodiumMg != null && sodiumMg >= 0 ? Math.round(sodiumMg) : null,
      potassiumMg: potassiumMg != null && potassiumMg >= 0 ? Math.round(potassiumMg) : null,
      sugarG: sugarG != null && sugarG >= 0 ? Math.round(sugarG * 10) / 10 : null
    });
  }
  return meals;
}

function parseFluidsFromDiaryContent(content) {
  const fluids = [];
  if (!content) return fluids;
  const lines = content.split(/\r?\n/);
  let inWater = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^#{1,6}\s+/.test(line)) {
      inWater = /^#{1,6}\s+Вода(?:\s|$)/i.test(line);
      continue;
    }
    if (!inWater || !line) continue;
    const m = line.match(FLUID_LINE_REGEX);
    if (!m) continue;
    const timeStr = m[1] || "";
    const name = (m[2] || "").trim();
    const volumeMl = Number(String(m[3] || "0").replace(",", "."));
    const rawWaterMl = m[4] ? Number(String(m[4]).replace(",", ".")) : volumeMl;
    if (!name || !Number.isFinite(volumeMl) || volumeMl <= 0) continue;
    const waterMl = Number.isFinite(rawWaterMl) && rawWaterMl > 0 ? rawWaterMl : volumeMl;
    const minutes = parseClockMinutes(timeStr);
    const hour = minutes !== null ? Math.floor(minutes / 60) : null;
    const isPureWater = /^вода\b/i.test(name) || waterMl >= volumeMl * 0.99;
    fluids.push({
      timeStr,
      minutes,
      hour,
      name,
      volumeMl: Math.round(volumeMl),
      waterMl: Math.round(waterMl),
      isPureWater
    });
  }
  return fluids;
}

function computeActualTdee(today, weightMap, caloriesMap, fallbackCalorieGoal) {
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const median = (arr) => {
    if (!arr.length) return null;
    const s = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  };

  // Берём завершённые дни за последние 56 дней (без сегодняшнего незавершённого дня)
  const MAX_DAYS = 56;
  const wPts = [];
  const rawCals = [];
  for (let offset = MAX_DAYS; offset >= 1; offset--) {
    const iso = today.minus({ days: offset }).toISODate();
    const dayIdx = MAX_DAYS - offset; // 0 .. 55
    if (weightMap.has(iso)) wPts.push({ x: dayIdx, y: weightMap.get(iso) });
    if (caloriesMap.has(iso)) rawCals.push({ x: dayIdx, y: caloriesMap.get(iso) });
  }

  // Сужаем окно калорий до фактического интервала взвешиваний (чтобы сравнивать один и тот же период)
  if (wPts.length >= 8) {
    const firstX = wPts[0].x;
    const lastX = wPts[wPts.length - 1].x;
    const spanDays = lastX - firstX + 1;
    const alignedCals = rawCals
      .filter(c => c.x >= firstX && c.x <= lastX)
      .map(c => c.y);

    if (spanDays >= 14 && alignedCals.length >= 10) {
      // Отсекаем явно неполные дни по калориям (ниже 65% от медианы)
      const calMedian = median(alignedCals);
      const minCleanCal = Math.max(1000, calMedian * 0.65);
      const cleanCals = alignedCals.filter(v => v >= minCleanCal);
      const usedCals = cleanCals.length >= 8 ? cleanCals : alignedCals;
      const avgCal = avg(usedCals);

      // Медианный наклон веса (Тейл–Сен) по парам с шагом >= 7 дней — устойчив к пикам воды
      const slopes = [];
      const minGap = spanDays >= 21 ? 7 : 3;
      for (let i = 0; i < wPts.length; i++) {
        for (let j = i + 1; j < wPts.length; j++) {
          const dx = wPts[j].x - wPts[i].x;
          if (dx >= minGap) {
            slopes.push(((wPts[j].y - wPts[i].y) / dx) * 7);
          }
        }
      }

      const weeklyDeltaKg = median(slopes);
      if (weeklyDeltaKg !== null && Number.isFinite(weeklyDeltaKg)) {
        const rawTdee = avgCal - (weeklyDeltaKg * 7700) / 7;
        if (Number.isFinite(rawTdee) && rawTdee >= 1200 && rawTdee <= 5500 && Math.abs(weeklyDeltaKg) <= 1.8) {
          return {
            tdee: Math.round(rawTdee / 10) * 10,
            source: "actual",
            windowDays: spanDays,
            avgCal: Math.round(avgCal),
            weeklyDeltaKg: Math.round(weeklyDeltaKg * 100) / 100
          };
        }
      }
    }
  }

  const recentCals = rawCals.slice(-14).map(c => c.y);
  const cAvg = avg(recentCals);
  const base = fallbackCalorieGoal || (cAvg ? Math.round(cAvg / 10) * 10 : null);
  return {
    tdee: base,
    source: fallbackCalorieGoal ? "goal" : cAvg ? "avg" : "none",
    windowDays: recentCals.length || 14,
    avgCal: cAvg ? Math.round(cAvg) : null,
    weeklyDeltaKg: null
  };
}

function resolveGoalTargets(mode, tdeeInfo, lastWeightKg, goalConfig) {
  const meta = HEALTH_GOAL_META[mode] || HEALTH_GOAL_META.maintain;
  const delta =
    mode === "cut"
      ? (typeof goalConfig?.cutDeltaKcal === "number" ? goalConfig.cutDeltaKcal : meta.kcalDelta)
      : mode === "bulk"
        ? (typeof goalConfig?.bulkDeltaKcal === "number" ? goalConfig.bulkDeltaKcal : meta.kcalDelta)
        : 0;
  const targetKcal = tdeeInfo?.tdee ? Math.max(1400, Math.round((tdeeInfo.tdee + delta) / 10) * 10) : null;
  const targetProteinG = lastWeightKg ? Math.round(lastWeightKg * meta.proteinPerKg) : null;
  const targetFatMinG = lastWeightKg ? Math.round(lastWeightKg * 0.7) : null;
  const targetFatMaxG = lastWeightKg ? Math.round(lastWeightKg * meta.fatMaxPerKg) : null;
  const targetCarbsG =
    targetKcal && targetProteinG && targetFatMaxG
      ? Math.max(50, Math.round((targetKcal - targetProteinG * 4 - targetFatMaxG * 9) / 4))
      : null;
  const targetWaterMl = lastWeightKg
    ? Math.round((lastWeightKg * 35) / 50) * 50
    : 2500;

  return {
    mode,
    label: meta.label,
    accent: meta.accent,
    deltaKcal: delta,
    proteinPerKg: meta.proteinPerKg,
    fatMaxPerKg: meta.fatMaxPerKg,
    carbsPrefix: meta.carbsPrefix,
    targetKcal,
    targetProteinG,
    targetFatMinG,
    targetFatMaxG,
    targetCarbsG,
    targetWaterMl
  };
}

function createHealthSvgNode(parent, tagName, attributes = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tagName);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, String(value));
  }
  parent.appendChild(node);
  return node;
}

function renderHealthIcon(parent, iconName, cls = "dh-icon") {
  const el = parent.createSpan({ cls, attr: { "aria-hidden": "true" } });
  try {
    if (typeof setIcon === "function") setIcon(el, iconName);
    else if (typeof window.setIcon === "function") window.setIcon(el, iconName);
    else if (typeof require === "function") require("obsidian").setIcon(el, iconName);
  } catch {}
  return el;
}

function ensureHealthStyles() {
  const styleEl = document.getElementById("dh-health-dynamic-style") || document.createElement("style");
  styleEl.id = "dh-health-dynamic-style";
  styleEl.textContent = `
    .dashboard-home .dh-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: currentColor;
      vertical-align: middle;
    }
    .dashboard-home .dh-icon svg {
      width: 15px;
      height: 15px;
      stroke-width: 1.9;
    }
    .dashboard-home .dh-icon.dh-icon-sm svg {
      width: 13px;
      height: 13px;
    }
    .dashboard-home .dh-icon.dh-icon-title {
      color: var(--icon-color, var(--text-muted));
    }

    /* === Сетка графиков === */
    .dashboard-home .dh-health-analytics-layout {
      --dh-c-weight: var(--color-orange, #e5a158);
      --dh-c-calories: var(--color-purple, #8b8dff);
      --dh-c-proteins: var(--color-green, #4aab80);
      --dh-c-fats: var(--color-yellow, #d78f60);
      --dh-c-carbs: var(--color-blue, #599ed6);
      --dh-c-water: var(--color-cyan, #46b5d1);
      --dh-c-up: var(--color-green, #4aab80);
      --dh-c-down: var(--color-red, #d85b57);
      --dh-c-flat: var(--color-blue, #7e9ad9);
      --dh-ease-out: var(--vl-ease-out, cubic-bezier(0.3, 0.75, 0, 1));
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
      gap: 14px;
      margin-top: 14px;
    }
    .dashboard-home .dh-health-analytics-layout > * {
      min-width: 0;
      margin-top: 0 !important;
    }
    .dashboard-home .dh-dyn-panel,
    .dashboard-home .dh-ex-panel {
      border-radius: calc(var(--radius-ml, 14px) + 2px);
      border: none;
      background: var(--trans-faint-05, var(--background-secondary));
      box-shadow:
        var(--glass-base-m, none),
        0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)),
        var(--shadow-setting-items, none);
      overflow: hidden;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
      transition: box-shadow var(--anim-duration-moderate, 200ms) var(--dh-ease-out);
    }
    .dashboard-home .dh-dyn-panel[open],
    .dashboard-home .dh-ex-panel[open] {
      box-shadow:
        var(--glass-base-m, none),
        0 0 0 1px color-mix(in oklab, var(--dh-block-accent, var(--interactive-accent)) 32%, transparent),
        var(--shadow-setting-items, none);
    }
    .dashboard-home .dh-dyn-summary,
    .dashboard-home .dh-ex-summary {
      list-style: none;
      cursor: pointer;
      user-select: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-height: 46px;
      padding: 10px 15px;
      color: var(--text-normal);
      transition: background-color var(--anim-super-smooth, 75ms ease-out);
    }
    .dashboard-home .dh-dyn-summary::-webkit-details-marker,
    .dashboard-home .dh-ex-summary::-webkit-details-marker { display: none; }
    .dashboard-home .dh-dyn-summary:hover,
    .dashboard-home .dh-ex-summary:hover { background: var(--background-modifier-hover); }
    .dashboard-home .dh-dyn-summary-title,
    .dashboard-home .dh-ex-summary-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 0.95rem;
      font-weight: var(--font-semibold, 600);
      font-variation-settings: "opsz" 24;
      color: var(--color-base-100, var(--text-normal));
    }
    .dashboard-home .dh-dyn-chevron,
    .dashboard-home .dh-ex-chevron {
      display: inline-block;
      font-size: 0.7rem;
      color: var(--icon-color, var(--text-muted));
      transition: transform var(--anim-duration-fast, 150ms) var(--dh-ease-out);
    }
    .dashboard-home .dh-dyn-panel[open] .dh-dyn-chevron,
    .dashboard-home .dh-ex-panel[open] .dh-ex-chevron { transform: rotate(90deg); }
    .dashboard-home .dh-dyn-summary-meta,
    .dashboard-home .dh-ex-summary-meta {
      font-size: 0.73rem;
      font-weight: var(--font-semi-medium, 500);
      color: var(--icon-color, var(--text-muted));
      font-variant-numeric: tabular-nums;
      padding: 3px 9px;
      border: none;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      background: var(--pill-background, var(--code-background));
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 55%;
    }
    .dashboard-home .dh-dyn-body,
    .dashboard-home .dh-ex-body {
      padding: 12px 15px 15px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      border-top: 1px solid var(--trans-faint-20, var(--background-modifier-border));
    }
    .dashboard-home .dh-dyn-hero,
    .dashboard-home .dh-ex-hero {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .dashboard-home .dh-dyn-hero-left,
    .dashboard-home .dh-ex-hero-left {
      display: flex;
      align-items: baseline;
      gap: 8px;
      flex-wrap: wrap;
      min-width: 0;
    }
    .dashboard-home .dh-dyn-hero-val,
    .dashboard-home .dh-ex-hero-val {
      font-size: 1.65rem;
      font-weight: var(--font-bold, 700);
      line-height: 1.05;
      letter-spacing: -0.02em;
      color: var(--color-base-100, var(--text-normal));
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-dyn-hero-unit,
    .dashboard-home .dh-ex-hero-unit {
      font-size: 0.84rem;
      font-weight: var(--font-semi-medium, 500);
      color: var(--icon-color, var(--text-muted));
    }
    .dashboard-home .dh-dyn-hero-delta,
    .dashboard-home .dh-ex-hero-delta {
      display: inline-flex;
      align-items: center;
      padding: 2px 9px;
      border: none;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      font-size: 0.74rem;
      font-weight: var(--font-semi-medium, 500);
      font-variant-numeric: tabular-nums;
      background: var(--pill-background, var(--code-background));
      color: var(--text-muted);
      white-space: nowrap;
    }
    .dashboard-home .dh-dyn-hero-delta.is-up,
    .dashboard-home .dh-ex-hero-delta.is-up {
      color: var(--dh-c-up);
      background: color-mix(in oklab, var(--dh-c-up) 15%, transparent);
    }
    .dashboard-home .dh-dyn-hero-delta.is-down,
    .dashboard-home .dh-ex-hero-delta.is-down {
      color: var(--dh-c-down);
      background: color-mix(in oklab, var(--dh-c-down) 15%, transparent);
    }
    .dashboard-home .dh-dyn-pills {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .dashboard-home button.dh-dyn-pill {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 30px !important;
      min-height: 30px !important;
      padding: 0 11px !important;
      border: none !important;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      background: var(--background-primary) !important;
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-30, var(--background-modifier-border))) !important;
      color: var(--text-muted);
      font-size: 0.76rem;
      font-weight: var(--font-semi-medium, 500);
      cursor: pointer;
      touch-action: manipulation;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
      transition:
        box-shadow var(--anim-duration-fast, 150ms) var(--dh-ease-out),
        color var(--anim-duration-fast, 150ms) var(--dh-ease-out),
        background-color var(--anim-duration-fast, 150ms) var(--dh-ease-out);
    }
    .dashboard-home button.dh-dyn-pill i {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--pill-color, var(--text-muted));
      opacity: 0.65;
    }
    .dashboard-home button.dh-dyn-pill:hover {
      color: var(--text-normal);
      box-shadow: 0 0 0 1px color-mix(in oklab, var(--pill-color, var(--interactive-accent)) 55%, transparent) !important;
    }
    .dashboard-home button.dh-dyn-pill.is-active {
      color: var(--color-base-100, var(--text-normal));
      font-weight: var(--font-semibold, 600);
      background: color-mix(in oklab, var(--pill-color, var(--interactive-accent)) 18%, var(--background-primary)) !important;
      box-shadow:
        var(--glass-base, none),
        0 0 0 1px color-mix(in oklab, var(--pill-color, var(--interactive-accent)) 55%, transparent) !important;
    }
    .dashboard-home button.dh-dyn-pill.is-active i { opacity: 1; }
    .dashboard-home .dh-seg-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .dashboard-home .dh-seg-group {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      border: none;
      border-radius: 20px;
      background: var(--tab-sidebar-container-bg, var(--background-primary));
      box-shadow: inset 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border));
      max-width: 100%;
      overflow-x: auto;
      scrollbar-width: none;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home .dh-seg-group::-webkit-scrollbar { display: none; }
    .dashboard-home button.dh-seg-item {
      appearance: none;
      height: 26px !important;
      min-height: 26px !important;
      padding: 0 10px !important;
      border: none !important;
      border-radius: var(--radius-xxl, 22px);
      background: transparent !important;
      box-shadow: none !important;
      color: var(--icon-color, var(--text-muted));
      font-size: 0.74rem;
      font-weight: var(--font-semi-medium, 500);
      white-space: nowrap;
      cursor: pointer;
      touch-action: manipulation;
      transition:
        color var(--anim-duration-fast, 150ms) var(--dh-ease-out),
        background-color var(--anim-duration-fast, 150ms) var(--dh-ease-out),
        box-shadow var(--anim-duration-fast, 150ms) var(--dh-ease-out);
    }
    .dashboard-home button.dh-seg-item:hover { color: var(--text-normal); }
    .dashboard-home button.dh-seg-item.is-active {
      color: var(--color-base-100, var(--text-normal));
      font-weight: var(--font-semibold, 600);
      background: var(--tab-sidebar-bg, var(--background-secondary)) !important;
      box-shadow: var(--shadow-tab, var(--shadow-s)) !important;
    }
    .dashboard-home .dh-ex-selects-row {
      display: grid;
      grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
      gap: 8px;
    }
    .dashboard-home select.dh-ex-select {
      width: 100%;
      min-width: 0;
      height: 34px !important;
      min-height: 34px !important;
      padding: 0 26px 0 10px;
      border: none !important;
      outline: none !important;
      border-radius: var(--input-radius, var(--radius-s, 8px));
      background-color: var(--background-primary);
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-30, var(--background-modifier-border)));
      color: var(--text-normal);
      font-size: 0.78rem;
      font-weight: var(--font-semi-medium, 500);
      cursor: pointer;
      touch-action: manipulation;
      transition: box-shadow var(--anim-duration-fast, 150ms) var(--dh-ease-out);
    }
    .dashboard-home select.dh-ex-select:focus {
      box-shadow: var(--shadow-input-active, 0 0 0 2.5px var(--interactive-accent)) !important;
    }
    .dashboard-home .dh-chart-box {
      position: relative;
      width: 100%;
      border-radius: var(--radius-sm, 10px);
      background: var(--background-primary);
      border: none;
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
      overflow: visible;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home .dh-chart-svg {
      display: block;
      width: 100%;
      height: 220px;
      overflow: visible;
      touch-action: pan-y;
      user-select: none;
      cursor: crosshair;
    }
    .dashboard-home .dh-chart-guide {
      stroke: color-mix(in srgb, var(--text-muted) 65%, transparent);
      stroke-width: 1;
      stroke-dasharray: 3 3;
      pointer-events: none;
      opacity: 0;
    }
    .dashboard-home .dh-chart-active-dot {
      pointer-events: none;
      opacity: 0;
    }
    .dashboard-home .dh-chart-tooltip {
      position: absolute;
      z-index: 20;
      padding: 7px 11px;
      border-radius: var(--radius-m, 12px);
      background: var(--modal-small-background, var(--background-primary-alt, var(--background-secondary)));
      backdrop-filter: var(--blur-s, blur(8px));
      -webkit-backdrop-filter: var(--blur-s, blur(8px));
      border: 1px solid var(--menu-border-color, var(--trans-faint-30, var(--background-modifier-border)));
      box-shadow: var(--glass-base, none), var(--menu-shadow, 0 6px 18px rgba(0, 0, 0, 0.32));
      pointer-events: none;
      white-space: nowrap;
      opacity: 0;
      visibility: hidden;
      transform: translate(-50%, calc(-100% - 10px));
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
      transition: opacity 110ms var(--dh-ease-out), visibility 110ms;
    }
    .dashboard-home .dh-chart-tooltip.is-visible {
      opacity: 1;
      visibility: visible;
    }
    .dashboard-home .dh-chart-tooltip-date {
      display: block;
      font-size: 0.68rem;
      color: var(--icon-color, var(--text-muted));
      line-height: 1.2;
    }
    .dashboard-home .dh-chart-tooltip-val {
      display: block;
      font-size: 0.88rem;
      font-weight: var(--font-bold, 700);
      color: var(--color-base-100, var(--text-normal));
      font-variant-numeric: tabular-nums;
      line-height: 1.25;
    }
    .dashboard-home .dh-chart-footer {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .dashboard-home .dh-chart-stat {
      padding: 7px 10px;
      border: none;
      border-radius: var(--radius-s, 8px);
      background: var(--background-primary);
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 6px;
      min-width: 0;
    }
    .dashboard-home .dh-chart-stat-k {
      font-size: 0.7rem;
      color: var(--icon-color, var(--text-muted));
      white-space: nowrap;
    }
    .dashboard-home .dh-chart-stat-v {
      font-size: 0.78rem;
      font-weight: var(--font-semibold, 600);
      color: var(--color-base-100, var(--text-normal));
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .dashboard-home .dh-chart-empty {
      min-height: 180px;
      padding: 20px 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 5px;
      text-align: center;
      color: var(--text-muted);
      font-size: 0.8rem;
    }

    /* === Модуль тренировок, рекордов и истории (Velocity 2.1.0 Island UI) === */
    .dashboard-home .dh-trainings-hub {
      margin: 36px 0 24px !important;
    }
    .dashboard-home .dh-trainings-hub .dh-panel {
      border: none !important;
      border-radius: calc(var(--radius-ml, 14px) + 2px) !important;
      background: var(--trans-faint-05, var(--background-secondary)) !important;
      box-shadow:
        var(--glass-base-m, none),
        0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)),
        var(--shadow-setting-items, none) !important;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home .dh-trainings-hub .dh-wh-launcher {
      padding: 14px 16px;
      margin-bottom: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow:
        inset 0 2px 0 0 color-mix(in oklab, var(--color-orange, #d69852) 72%, transparent),
        var(--glass-base-m, none),
        0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)),
        var(--shadow-setting-items, none) !important;
    }
    .dashboard-home .dh-wh-launcher-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .dashboard-home .dh-wh-title-col {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .dashboard-home .dh-wh-heading-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .dashboard-home .dh-wh-heading-title {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 0.98rem;
      font-weight: var(--font-semibold, 600);
      font-variation-settings: "opsz" 24;
      color: var(--color-base-100, var(--text-normal));
    }
    .dashboard-home .dh-wh-status-badge {
      font-size: 0.72rem;
      font-weight: var(--font-semibold, 600);
      padding: 2px 9px;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      text-decoration: none;
      color: var(--color-green, #4aab80);
      background: color-mix(in oklab, var(--color-green, #4aab80) 14%, transparent);
      box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--color-green, #4aab80) 35%, transparent);
    }
    .dashboard-home .dh-wh-subtitle {
      font-size: 0.78rem;
      color: var(--text-muted);
    }
    .dashboard-home .dh-wh-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .dashboard-home button.dh-wh-timer-chip {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 32px;
      padding: 0 11px;
      border: none;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      font-size: 0.76rem;
      font-weight: var(--font-semibold, 600);
      font-variant-numeric: tabular-nums;
      color: var(--color-orange, #e5a158);
      background: color-mix(in oklab, var(--color-orange, #e5a158) 14%, transparent);
      box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--color-orange, #e5a158) 40%, transparent);
      cursor: pointer;
    }
    .dashboard-home button.dh-wh-cta-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 32px;
      padding: 0 14px;
      border: none;
      border-radius: var(--radius-s, 8px);
      font-size: 0.8rem;
      font-weight: var(--font-semibold, 600);
      cursor: pointer;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home .dh-wh-sets-row {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      padding-top: 9px;
      border-top: 1px solid var(--trans-faint-20, var(--background-modifier-border));
    }
    .dashboard-home .dh-wh-set-chip {
      font-size: 0.73rem;
      padding: 3px 8px;
      border: none;
      border-radius: var(--radius-xs, 6px);
      background: var(--background-primary);
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
      font-variant-numeric: tabular-nums;
      color: var(--text-normal);
    }
    .dashboard-home .dh-wh-summary-section {
      margin-bottom: 16px;
    }
    .dashboard-home .dh-wh-summary-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 8px;
    }
    .dashboard-home .dh-wh-summary-title {
      font-size: 0.92rem;
      font-weight: var(--font-semibold, 600);
      font-variation-settings: "opsz" 24;
      color: var(--color-base-100, var(--text-normal));
    }
    .dashboard-home .dh-wh-summary-period {
      font-size: 0.74rem;
      color: var(--icon-color, var(--text-muted));
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-wh-stats-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .dashboard-home .dh-trainings-hub .dh-card.dh-wh-stat-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 12px 14px;
      border: none !important;
      border-radius: var(--radius-ml, 14px) !important;
      background: var(--trans-faint-05, var(--background-secondary)) !important;
      box-shadow:
        var(--glass-base-m, none),
        0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)),
        var(--shadow-setting-items, none) !important;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home .dh-wh-stat-valrow {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      margin-top: 4px;
      flex-wrap: wrap;
    }
    .dashboard-home .dh-wh-num {
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-wh-stat-badge {
      font-size: 0.73rem;
      font-weight: var(--font-semi-medium, 500);
      padding: 2px 8px;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      color: var(--icon-color, var(--text-muted));
      background: var(--pill-background, var(--code-background));
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-wh-load-badge {
      display: inline-flex;
      align-items: center;
      font-size: 0.72rem;
      font-weight: var(--font-semi-medium, 500);
      padding: 2px 8px;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-wh-load-badge.is-bw {
      background: var(--pill-background, var(--trans-faint-10, var(--background-primary)));
      color: var(--text-muted);
    }
    .dashboard-home .dh-wh-load-badge.is-weighted {
      background: color-mix(in oklab, var(--color-orange, #e5a158) 16%, transparent);
      color: var(--color-orange, #e5a158);
      font-weight: var(--font-semibold, 600);
      box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--color-orange, #e5a158) 38%, transparent);
    }
    .dashboard-home .dh-wh-load-badge.is-unspec {
      background: var(--background-primary);
      color: var(--text-faint);
      box-shadow: inset 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border));
    }
    .dashboard-home .dh-wh-records-panel {
      margin-top: 15px;
      padding: 15px 16px;
    }
    .dashboard-home .dh-wh-records-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: 12px;
    }
    .dashboard-home .dh-wh-records-head-main {
      min-width: 0;
    }
    .dashboard-home button.dh-wh-records-edit-btn {
      appearance: none;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 30px;
      padding: 0 10px;
      border: none;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      background: var(--background-primary);
      color: var(--icon-color, var(--text-muted));
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)));
      font-size: 0.74rem;
      font-weight: var(--font-semi-medium, 500);
      cursor: pointer;
      touch-action: manipulation;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home button.dh-wh-records-edit-btn:hover {
      color: var(--text-normal);
    }
    .dashboard-home button.dh-wh-records-edit-btn.is-active {
      background: var(--interactive-accent);
      color: var(--text-on-accent);
      font-weight: var(--font-semibold, 600);
      box-shadow: none;
    }
    .dashboard-home .dh-wh-records-editor {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 10px 12px;
      margin-bottom: 12px;
      border-radius: var(--radius-sm, 10px);
      background: var(--background-primary);
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)));
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home .dh-wh-records-editor select.dh-ex-select {
      flex: 1 1 240px;
    }
    .dashboard-home button.dh-wh-rec-add-btn,
    .dashboard-home button.dh-wh-rec-reset-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 34px;
      padding: 0 12px;
      border: none;
      border-radius: var(--radius-s, 8px);
      font-size: 0.76rem;
      font-weight: var(--font-semibold, 600);
      cursor: pointer;
      touch-action: manipulation;
      white-space: nowrap;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home button.dh-wh-rec-add-btn {
      background: var(--interactive-accent);
      color: var(--text-on-accent);
    }
    .dashboard-home button.dh-wh-rec-add-btn:disabled {
      opacity: 0.4;
      pointer-events: none;
    }
    .dashboard-home button.dh-wh-rec-reset-btn {
      background: transparent;
      color: var(--icon-color, var(--text-muted));
      box-shadow: inset 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border));
    }
    .dashboard-home button.dh-wh-rec-reset-btn:hover {
      color: var(--text-normal);
      background: var(--background-modifier-hover);
    }
    .dashboard-home .dh-wh-rec-empty-hint {
      font-size: 0.76rem;
      color: var(--text-muted);
      flex: 1 1 auto;
    }
    .dashboard-home .dh-wh-records-table th.is-act,
    .dashboard-home .dh-wh-records-table td.is-act {
      width: 40px;
      padding-left: 4px;
      padding-right: 2px;
      text-align: right;
      border-left: none !important;
    }
    .dashboard-home button.dh-wh-rec-del-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px !important;
      min-width: 28px !important;
      height: 28px !important;
      min-height: 28px !important;
      padding: 0 !important;
      border: none !important;
      box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--color-red, #d85b57) 35%, transparent) !important;
      border-radius: var(--radius-xxl, 22px);
      background: color-mix(in oklab, var(--color-red, #d85b57) 10%, transparent) !important;
      color: var(--color-red, #d85b57) !important;
      cursor: pointer;
      touch-action: manipulation;
    }
    .dashboard-home button.dh-wh-rec-del-btn:hover {
      background: color-mix(in oklab, var(--color-red, #d85b57) 22%, transparent) !important;
    }
    .dashboard-home button.dh-wh-rec-del-btn svg {
      width: 14px;
      height: 14px;
      stroke: currentColor;
      stroke-width: 2.2;
      stroke-linecap: round;
      fill: none;
      display: block;
    }
    .dashboard-home .dh-wh-records-empty {
      padding: 14px 4px 6px;
      font-size: 0.8rem;
      color: var(--text-muted);
    }
    .dashboard-home .dh-wh-records-title {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 1rem;
      font-weight: var(--font-semibold, 600);
      font-variation-settings: "opsz" 24;
      color: var(--color-base-100, var(--text-normal));
    }
    .dashboard-home .dh-wh-records-sub {
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-top: 3px;
    }
    .dashboard-home .dh-wh-records-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.84rem;
    }
    .dashboard-home .dh-wh-records-table th,
    .dashboard-home .dh-wh-records-table td {
      padding: 8px 6px;
      text-align: left;
    }
    .dashboard-home .dh-wh-records-table th.is-right,
    .dashboard-home .dh-wh-records-table td.is-right {
      text-align: right;
    }
    .dashboard-home .dh-wh-variant-tag {
      font-size: 0.74rem;
      color: var(--text-muted);
      margin-left: 4px;
    }
    .dashboard-home .dh-wh-best-wrap {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-wh-best-icon {
      color: var(--color-orange, #e5a158);
    }
    .dashboard-home .dh-wh-best-val {
      font-weight: var(--font-bold, 700);
      color: var(--color-base-100, var(--text-normal));
    }
    .dashboard-home .dh-wh-best-unit {
      font-size: 0.74rem;
      color: var(--text-muted);
    }
    .dashboard-home .dh-wh-date-link {
      font-size: 0.78rem;
      color: var(--color-accent-1, var(--text-accent));
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-wh-history-section {
      margin-top: 16px;
    }
    .dashboard-home .dh-wh-history-title {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 0.94rem;
      font-weight: var(--font-semibold, 600);
      margin-bottom: 8px;
      color: var(--icon-color, var(--text-muted));
    }
    .dashboard-home .dh-trainings-hub details.dh-details {
      border: none !important;
      border-radius: var(--radius-sm, 10px) !important;
      background: var(--trans-faint-05, var(--background-secondary)) !important;
      box-shadow: 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)) !important;
      padding: 8px 12px !important;
      margin-bottom: 8px !important;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home .dh-wh-history-summary {
      font-size: 0.82rem;
      cursor: pointer;
      color: var(--text-normal);
      font-weight: var(--font-semi-medium, 500);
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-wh-history-table {
      width: 100%;
      margin-top: 8px;
      border-collapse: collapse;
      font-size: 0.8rem;
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-wh-history-table th,
    .dashboard-home .dh-wh-history-table td {
      padding: 5px 6px;
      text-align: left;
    }
    .dashboard-home .dh-wh-td-strong { font-weight: var(--font-semibold, 600); }
    .dashboard-home .dh-wh-td-muted { color: var(--text-muted); }
    .dashboard-home .dh-trainings-hub table.dh-table thead tr {
      border-bottom: 2px solid var(--table-header-border-color, var(--hr-color, var(--background-modifier-border))) !important;
    }
    .dashboard-home .dh-trainings-hub table.dh-table thead th {
      color: var(--table-header-color, var(--icon-color)) !important;
      font-weight: var(--table-header-weight, var(--font-medium)) !important;
      font-size: 0.74rem;
      text-transform: none !important;
    }
    .dashboard-home .dh-trainings-hub table.dh-table tbody tr {
      border-bottom: none !important;
    }
    .dashboard-home .dh-trainings-hub table.dh-table tbody tr:nth-child(even) {
      background: var(--table-row-bg, var(--trans-faint-00, transparent));
    }
    .dashboard-home .dh-trainings-hub table.dh-table tbody td {
      border-left: 1px solid var(--table-border-color, var(--trans-faint-20, var(--background-modifier-border)));
    }
    .dashboard-home .dh-trainings-hub table.dh-table tbody td:first-child {
      border-left: none;
    }

    /* === Панель режима цели и аналитические острова === */
    .dashboard-home .dh-goal-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px 14px;
      padding: 11px 14px;
      margin-bottom: 0;
      border-radius: calc(var(--radius-ml, 14px) + 2px);
      background: var(--trans-faint-05, var(--background-secondary));
      box-shadow:
        inset 0 2px 0 0 color-mix(in oklab, var(--goal-accent, var(--interactive-accent)) 65%, transparent),
        var(--glass-base-m, none),
        0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)),
        var(--shadow-setting-items, none);
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home .dh-goal-left {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .dashboard-home .dh-goal-title {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.84rem;
      font-weight: var(--font-semibold, 600);
      color: var(--color-base-100, var(--text-normal));
    }
    .dashboard-home .dh-goal-metrics {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .dashboard-home .dh-goal-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 10px;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      background: var(--background-primary);
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
      font-size: 0.74rem;
      font-weight: var(--font-semi-medium, 500);
      font-variant-numeric: tabular-nums;
      color: var(--text-muted);
    }
    .dashboard-home .dh-goal-pill strong {
      color: var(--color-base-100, var(--text-normal));
      font-weight: var(--font-semibold, 600);
    }
    .dashboard-home .dh-goal-pill.is-accent {
      background: color-mix(in oklab, var(--goal-accent, var(--interactive-accent)) 14%, var(--background-primary));
      box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--goal-accent, var(--interactive-accent)) 45%, transparent);
      color: var(--goal-accent, var(--interactive-accent));
    }
    .dashboard-home .dh-goal-pill.is-accent strong {
      color: var(--goal-accent, var(--interactive-accent));
    }

    .dashboard-home .dh-health-insights-layout {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
      gap: 14px;
      margin-top: 14px;
    }
    .dashboard-home .dh-health-insights-layout > * {
      min-width: 0;
    }
    .dashboard-home .dh-ins-callout {
      padding: 10px 12px;
      border-radius: var(--radius-sm, 10px);
      background: color-mix(in oklab, var(--callout-color, var(--interactive-accent)) 10%, var(--background-primary));
      box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--callout-color, var(--interactive-accent)) 35%, transparent);
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 0.78rem;
      line-height: 1.4;
      color: var(--text-normal);
    }
    .dashboard-home .dh-ins-callout-title {
      font-weight: var(--font-semibold, 600);
      color: var(--callout-color, var(--text-normal));
    }
    .dashboard-home .dh-ins-section {
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding-top: 8px;
      border-top: 1px solid var(--trans-faint-20, var(--background-modifier-border));
    }
    .dashboard-home .dh-ins-section-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
    }
    .dashboard-home .dh-ins-section-title {
      font-size: 0.76rem;
      font-weight: var(--font-semibold, 600);
      color: var(--icon-color, var(--text-muted));
    }
    .dashboard-home .dh-ins-section-meta {
      font-size: 0.72rem;
      color: var(--text-faint);
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-ins-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .dashboard-home .dh-ins-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 10px;
      border-radius: var(--radius-s, 8px);
      background: var(--background-primary);
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
      font-size: 0.78rem;
    }
    .dashboard-home .dh-ins-row-main {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .dashboard-home .dh-ins-row-name {
      font-weight: var(--font-semibold, 600);
      color: var(--color-base-100, var(--text-normal));
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .dashboard-home .dh-ins-row-sub {
      font-size: 0.71rem;
      color: var(--icon-color, var(--text-muted));
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-ins-badge {
      flex-shrink: 0;
      padding: 2px 8px;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      font-size: 0.72rem;
      font-weight: var(--font-semibold, 600);
      font-variant-numeric: tabular-nums;
      background: var(--pill-background, var(--code-background));
      color: var(--text-muted);
      white-space: nowrap;
    }
    .dashboard-home .dh-ins-badge.is-good {
      color: var(--color-green, #4aab80);
      background: color-mix(in oklab, var(--color-green, #4aab80) 14%, transparent);
    }
    .dashboard-home .dh-ins-badge.is-warn {
      color: var(--color-orange, #e5a158);
      background: color-mix(in oklab, var(--color-orange, #e5a158) 14%, transparent);
    }
    .dashboard-home .dh-ins-badge.is-bad {
      color: var(--color-red, #d85b57);
      background: color-mix(in oklab, var(--color-red, #d85b57) 14%, transparent);
    }
    .dashboard-home .dh-muscle-grid {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .dashboard-home .dh-muscle-row {
      display: grid;
      grid-template-columns: 102px minmax(0, 1fr) 40px;
      align-items: center;
      gap: 8px;
      font-size: 0.76rem;
    }
    .dashboard-home .dh-muscle-name {
      display: inline-flex;
      align-items: baseline;
      gap: 4px;
      color: var(--text-normal);
      font-weight: var(--font-semi-medium, 500);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .dashboard-home .dh-muscle-indirect-tag {
      font-size: 0.64rem;
      font-weight: var(--font-normal, 400);
      color: var(--text-faint);
    }
    .dashboard-home .dh-muscle-track {
      height: 7px;
      border-radius: var(--radius-l, 18px);
      background: var(--background-primary);
      box-shadow: inset 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border));
      overflow: hidden;
    }
    .dashboard-home .dh-muscle-fill {
      height: 100%;
      border-radius: var(--radius-l, 18px);
      background: var(--color-blue, #599ed6);
      transition: width 220ms var(--vl-ease-out, ease-out);
    }
    .dashboard-home .dh-muscle-fill.is-low {
      background: var(--color-orange, #e5a158);
    }
    .dashboard-home .dh-muscle-fill.is-over {
      background: color-mix(in oklab, var(--color-red, #d85b57) 65%, var(--color-orange, #e5a158));
    }
    .dashboard-home .dh-muscle-fill.is-zero {
      background: var(--color-red, #d85b57);
    }
    .dashboard-home .dh-adv-hist {
      font-size: 0.69rem;
      color: var(--text-faint);
      font-variant-numeric: tabular-nums;
      line-height: 1.3;
    }
    .dashboard-home .dh-muscle-val {
      text-align: right;
      font-variant-numeric: tabular-nums;
      color: var(--icon-color, var(--text-muted));
      font-size: 0.72rem;
    }
    .dashboard-home .dh-ins-kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .dashboard-home .dh-qbar-card {
      padding: 10px 12px;
      border-radius: var(--radius-sm, 10px);
      background: var(--background-primary);
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .dashboard-home .dh-qbar-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      font-size: 0.76rem;
    }
    .dashboard-home .dh-qbar-title {
      font-weight: var(--font-semibold, 600);
      color: var(--color-base-100, var(--text-normal));
    }
    .dashboard-home .dh-qbar-meta {
      font-size: 0.73rem;
      font-variant-numeric: tabular-nums;
      color: var(--icon-color, var(--text-muted));
    }
    .dashboard-home .dh-qbar-meta.is-warn {
      color: var(--color-orange, #e5a158);
      font-weight: var(--font-semibold, 600);
    }
    .dashboard-home .dh-qbar-track {
      height: 8px;
      border-radius: var(--radius-l, 18px);
      background: var(--trans-faint-10, var(--background-secondary));
      overflow: hidden;
      display: flex;
    }
    .dashboard-home .dh-qbar-base {
      height: 100%;
      background: var(--color-green, #4aab80);
      transition: width 220ms var(--vl-ease-out, ease-out);
    }
    .dashboard-home .dh-qbar-treat {
      height: 100%;
      background: var(--color-orange, #e5a158);
      transition: width 220ms var(--vl-ease-out, ease-out);
    }
    .dashboard-home .dh-qbar-legend {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 0.71rem;
      color: var(--icon-color, var(--text-muted));
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-macro-bars {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .dashboard-home .dh-micro-bars {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .dashboard-home .dh-ins-section-meta.is-good {
      color: var(--color-green, #4aab80);
      font-weight: var(--font-semibold, 600);
    }
    .dashboard-home .dh-ins-section-meta.is-warn {
      color: var(--color-orange, #e5a158);
      font-weight: var(--font-semibold, 600);
    }
    .dashboard-home .dh-ins-section-meta.is-bad {
      color: var(--color-red, #d85b57);
      font-weight: var(--font-semibold, 600);
    }
    .dashboard-home .dh-macro-tile {
      padding: 8px 10px;
      border-radius: var(--radius-s, 8px);
      background: var(--background-primary);
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
      display: flex;
      flex-direction: column;
      gap: 5px;
      min-width: 0;
    }
    .dashboard-home .dh-macro-tile.is-wide {
      grid-column: 1 / -1;
    }
    .dashboard-home .dh-macro-tile-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 6px;
      font-size: 0.73rem;
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-macro-tile-name {
      color: var(--icon-color, var(--text-muted));
      font-weight: var(--font-semi-medium, 500);
    }
    .dashboard-home .dh-macro-tile-val {
      color: var(--color-base-100, var(--text-normal));
      font-weight: var(--font-semibold, 600);
      white-space: nowrap;
    }
    .dashboard-home .dh-macro-tile-target {
      color: var(--text-faint);
      font-weight: var(--font-normal, 400);
      font-size: 0.69rem;
    }
    .dashboard-home .dh-macro-track {
      height: 5px;
      border-radius: var(--radius-l, 18px);
      background: var(--trans-faint-10, var(--background-secondary));
      overflow: hidden;
    }
    .dashboard-home .dh-macro-fill {
      height: 100%;
      border-radius: var(--radius-l, 18px);
      background: var(--color-blue, #599ed6);
      transition: width 220ms var(--vl-ease-out, ease-out);
    }
    .dashboard-home .dh-macro-fill.is-good {
      background: var(--color-green, #4aab80);
    }
    .dashboard-home .dh-macro-fill.is-warn {
      background: var(--color-orange, #e5a158);
    }
    .dashboard-home .dh-macro-fill.is-bad {
      background: var(--color-red, #d85b57);
    }
    .dashboard-home .dh-sig-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .dashboard-home .dh-sig-row {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 6px 9px;
      border-radius: var(--radius-s, 8px);
      background: var(--background-primary);
      box-shadow:
        inset 2.5px 0 0 0 var(--p-accent, var(--color-blue, #599ed6)),
        var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
      font-size: 0.74rem;
      color: var(--text-normal);
      font-variant-numeric: tabular-nums;
      line-height: 1.25;
    }
    .dashboard-home .dh-sig-row.is-warn {
      --p-accent: var(--color-orange, #e5a158);
    }
    .dashboard-home .dh-sig-row.is-good {
      --p-accent: var(--color-green, #4aab80);
    }
    .dashboard-home .dh-sig-row .dh-icon {
      color: var(--p-accent, var(--text-muted));
    }
    .dashboard-home .dh-rules-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 7px;
    }
    .dashboard-home .dh-rule-card {
      padding: 8px 10px;
      border-radius: var(--radius-s, 8px);
      background: var(--background-primary);
      box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .dashboard-home .dh-rule-head {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 0.7rem;
      color: var(--icon-color, var(--text-muted));
      font-weight: var(--font-semi-medium, 500);
    }
    .dashboard-home .dh-rule-val {
      font-size: 0.8rem;
      font-weight: var(--font-semibold, 600);
      color: var(--color-base-100, var(--text-normal));
      font-variant-numeric: tabular-nums;
      line-height: 1.2;
    }
    .dashboard-home .dh-rule-sub {
      font-size: 0.69rem;
      color: var(--text-faint);
      line-height: 1.2;
    }
    .dashboard-home .dh-pattern-cards {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .dashboard-home .dh-pattern-card {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      padding: 8px 10px;
      border-radius: var(--radius-s, 8px);
      background: var(--background-primary);
      box-shadow:
        inset 2.5px 0 0 0 var(--p-accent, var(--interactive-accent)),
        var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
    }
    .dashboard-home .dh-pattern-card.is-warn {
      --p-accent: var(--color-orange, #e5a158);
    }
    .dashboard-home .dh-pattern-card.is-good {
      --p-accent: var(--color-green, #4aab80);
    }
    .dashboard-home .dh-pattern-card.is-info {
      --p-accent: var(--color-blue, #599ed6);
    }
    .dashboard-home .dh-pattern-icon {
      color: var(--p-accent, var(--text-muted));
      margin-top: 1px;
    }
    .dashboard-home .dh-pattern-body {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .dashboard-home .dh-pattern-title {
      font-size: 0.77rem;
      font-weight: var(--font-semibold, 600);
      color: var(--color-base-100, var(--text-normal));
      line-height: 1.25;
    }
    .dashboard-home .dh-pattern-desc {
      font-size: 0.72rem;
      color: var(--icon-color, var(--text-muted));
      line-height: 1.35;
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-ins-name-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .dashboard-home .dh-qtag {
      flex-shrink: 0;
      padding: 1px 6px;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      font-size: 0.66rem;
      font-weight: var(--font-semibold, 600);
    }
    .dashboard-home .dh-qtag.is-base {
      background: color-mix(in oklab, var(--color-green, #4aab80) 13%, transparent);
      color: var(--color-green, #4aab80);
    }
    .dashboard-home .dh-qtag.is-treat {
      background: color-mix(in oklab, var(--color-orange, #e5a158) 16%, transparent);
      color: var(--color-orange, #e5a158);
    }
    .dashboard-home .dh-wi-top-meta {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .dashboard-home .dh-adv-card {
      padding: 12px 13px;
      border-radius: var(--radius-sm, 10px);
      background: var(--background-primary);
      box-shadow:
        inset 0 2px 0 0 color-mix(in oklab, var(--adv-accent, var(--interactive-accent)) 65%, transparent),
        var(--shadow-input, 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)));
      display: flex;
      flex-direction: column;
      gap: 10px;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home .dh-adv-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: nowrap;
    }
    .dashboard-home .dh-adv-head .dh-seg-group {
      flex-shrink: 0;
    }
    .dashboard-home .dh-adv-title-col {
      flex: 1 1 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .dashboard-home .dh-adv-title {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      font-size: 0.88rem;
      font-weight: var(--font-semibold, 600);
      color: var(--color-base-100, var(--text-normal));
    }
    .dashboard-home .dh-adv-title .dh-icon {
      color: var(--adv-accent, var(--interactive-accent));
    }
    .dashboard-home .dh-adv-reason {
      font-size: 0.74rem;
      color: var(--icon-color, var(--text-muted));
      line-height: 1.35;
    }
    .dashboard-home .dh-adv-items {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .dashboard-home .dh-adv-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border-radius: var(--radius-s, 8px);
      background: var(--trans-faint-05, var(--background-secondary));
      box-shadow: inset 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border));
    }
    .dashboard-home .dh-adv-item-main {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .dashboard-home .dh-adv-item-name {
      font-size: 0.8rem;
      font-weight: var(--font-semibold, 600);
      color: var(--color-base-100, var(--text-normal));
    }
    .dashboard-home .dh-adv-item-sub {
      font-size: 0.71rem;
      color: var(--icon-color, var(--text-muted));
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-adv-item-load {
      flex-shrink: 0;
      padding: 2px 8px;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      font-size: 0.72rem;
      font-weight: var(--font-semibold, 600);
      font-variant-numeric: tabular-nums;
      background: var(--background-primary);
      color: var(--text-normal);
      box-shadow: inset 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border));
    }
    .dashboard-home button.dh-adv-import-btn {
      appearance: none;
      width: 100%;
      height: 36px;
      min-height: 36px;
      padding: 0 14px;
      border: none;
      border-radius: var(--radius-s, 8px);
      background: var(--interactive-accent);
      color: var(--text-on-accent);
      font-size: 0.8rem;
      font-weight: var(--font-semibold, 600);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      touch-action: manipulation;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
      transition: filter var(--anim-super-smooth, 75ms ease-out);
    }
    .dashboard-home button.dh-adv-import-btn:hover {
      filter: brightness(1.06);
    }
    .dashboard-home .dh-adv-ai-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .dashboard-home button.dh-adv-ai-btn {
      appearance: none;
      flex: 1 1 0;
      height: 30px;
      min-height: 30px;
      padding: 0 10px;
      border: none;
      border-radius: var(--radius-s, 8px);
      background: color-mix(in oklab, var(--color-purple, #8b8dff) 7%, var(--trans-faint-10, var(--background-secondary)));
      box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--color-purple, #8b8dff) 26%, var(--trans-faint-25, var(--background-modifier-border)));
      color: var(--text-normal);
      font-size: 0.74rem;
      font-weight: var(--font-semi-medium, 500);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      white-space: nowrap;
      cursor: pointer;
      touch-action: manipulation;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
      transition: background-color var(--anim-super-smooth, 75ms ease-out), opacity var(--anim-super-smooth, 75ms ease-out);
    }
    .dashboard-home button.dh-adv-ai-btn .dh-icon {
      color: var(--color-purple, #8b8dff);
    }
    .dashboard-home button.dh-adv-ai-btn:hover {
      background: color-mix(in oklab, var(--color-purple, #8b8dff) 14%, var(--background-secondary));
    }
    .dashboard-home button.dh-adv-ai-btn.is-active {
      color: var(--color-base-100, var(--text-normal));
      font-weight: var(--font-semibold, 600);
      background: color-mix(in oklab, var(--color-purple, #8b8dff) 20%, var(--background-primary));
      box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-purple, #8b8dff) 58%, transparent);
    }
    .dashboard-home button.dh-adv-ai-btn.is-reset {
      flex: 0 0 auto;
      background: transparent;
      box-shadow: inset 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border));
      color: var(--icon-color, var(--text-muted));
    }
    .dashboard-home button.dh-adv-ai-btn.is-reset .dh-icon {
      color: currentColor;
    }
    .dashboard-home button.dh-adv-ai-btn:disabled {
      opacity: 0.55;
      cursor: default;
    }
    .dashboard-home .dh-ai-pill-tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 1px 7px;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      font-size: 0.67rem;
      font-weight: var(--font-semibold, 600);
      color: var(--color-purple, #8b8dff);
      background: color-mix(in oklab, var(--color-purple, #8b8dff) 15%, transparent);
      box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--color-purple, #8b8dff) 38%, transparent);
      white-space: nowrap;
    }
    .dashboard-home .dh-adv-ai-note {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 9px;
      border-radius: var(--radius-s, 8px);
      background: color-mix(in oklab, var(--color-purple, #8b8dff) 8%, var(--trans-faint-05, var(--background-secondary)));
      box-shadow: inset 2px 0 0 0 var(--color-purple, #8b8dff);
      font-size: 0.73rem;
      color: var(--text-normal);
      line-height: 1.3;
    }
    .dashboard-home .dh-adv-ai-note .dh-icon {
      color: var(--color-purple, #8b8dff);
    }
    .dashboard-home .dh-adv-ai-box {
      padding: 9px 11px;
      border-radius: var(--radius-s, 8px);
      background: var(--trans-faint-05, var(--background-secondary));
      box-shadow:
        inset 2.5px 0 0 0 var(--ai-accent, var(--color-blue, #599ed6)),
        inset 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border));
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .dashboard-home .dh-adv-ai-box.is-ok {
      --ai-accent: var(--color-green, #4aab80);
    }
    .dashboard-home .dh-adv-ai-box.is-warn {
      --ai-accent: var(--color-orange, #e5a158);
    }
    .dashboard-home .dh-adv-ai-box.is-err {
      --ai-accent: var(--color-red, #d85b57);
    }
    .dashboard-home .dh-adv-ai-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .dashboard-home .dh-adv-ai-status {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 0.75rem;
      font-weight: var(--font-semibold, 600);
      color: var(--ai-accent, var(--text-normal));
    }
    .dashboard-home .dh-adv-ai-tools {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .dashboard-home button.dh-adv-ai-mini-btn {
      appearance: none;
      width: 24px !important;
      min-width: 24px !important;
      height: 24px !important;
      min-height: 24px !important;
      padding: 0 !important;
      border: none !important;
      box-shadow: none !important;
      border-radius: var(--radius-xs, 6px);
      background: transparent !important;
      color: var(--icon-color, var(--text-muted));
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      touch-action: manipulation;
    }
    .dashboard-home button.dh-adv-ai-mini-btn:hover {
      background: var(--background-modifier-hover) !important;
      color: var(--text-normal);
    }
    .dashboard-home .dh-adv-ai-lines {
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 0.75rem;
      line-height: 1.38;
      color: var(--text-normal);
    }

    /* === Отдельный остров «Разбор недели (ИИ)» === */
    .dashboard-home .dh-ai-review-panel {
      grid-column: 1 / -1;
      background: color-mix(in oklab, var(--color-purple, #8b8dff) 5%, var(--trans-faint-05, var(--background-secondary)));
      box-shadow:
        var(--glass-base-m, none),
        0 0 0 0.5px color-mix(in oklab, var(--color-purple, #8b8dff) 36%, var(--trans-faint-25, var(--background-modifier-border))),
        var(--shadow-setting-items, none);
    }
    .dashboard-home .dh-ai-review-panel .dh-dyn-summary-title .dh-icon-title {
      color: var(--color-purple, #8b8dff);
    }
    .dashboard-home .dh-ai-review-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .dashboard-home .dh-ai-review-sub {
      font-size: 0.74rem;
      color: var(--icon-color, var(--text-muted));
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home button.dh-ai-review-run-btn {
      appearance: none;
      height: 30px;
      min-height: 30px;
      padding: 0 12px;
      border: none;
      border-radius: var(--radius-s, 8px);
      background: color-mix(in oklab, var(--color-purple, #8b8dff) 18%, var(--background-primary));
      box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--color-purple, #8b8dff) 48%, transparent);
      color: var(--color-base-100, var(--text-normal));
      font-size: 0.75rem;
      font-weight: var(--font-semibold, 600);
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      touch-action: manipulation;
      -electron-corner-smoothing: var(--corner-smoothing, 60%);
    }
    .dashboard-home button.dh-ai-review-run-btn .dh-icon {
      color: var(--color-purple, #8b8dff);
    }
    .dashboard-home button.dh-ai-review-run-btn:hover {
      background: color-mix(in oklab, var(--color-purple, #8b8dff) 26%, var(--background-primary));
    }
    .dashboard-home button.dh-ai-review-run-btn:disabled {
      opacity: 0.55;
      cursor: default;
    }
    .dashboard-home .dh-ai-review-list {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 7px;
    }
    .dashboard-home .dh-ai-review-row {
      padding: 8px 10px;
      border-radius: var(--radius-s, 8px);
      background: var(--background-primary);
      box-shadow:
        inset 2.5px 0 0 0 var(--rev-accent, var(--color-purple, #8b8dff)),
        var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)));
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .dashboard-home .dh-ai-review-row.is-warn {
      --rev-accent: var(--color-orange, #e5a158);
    }
    .dashboard-home .dh-ai-review-row.is-good {
      --rev-accent: var(--color-green, #4aab80);
    }
    .dashboard-home .dh-ai-review-row.is-step {
      --rev-accent: var(--color-blue, #599ed6);
    }
    .dashboard-home .dh-ai-review-tag {
      font-size: 0.68rem;
      font-weight: var(--font-semibold, 600);
      color: var(--rev-accent, var(--color-purple, #8b8dff));
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .dashboard-home .dh-ai-review-text {
      font-size: 0.76rem;
      line-height: 1.36;
      color: var(--text-normal);
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-ai-review-foot {
      font-size: 0.69rem;
      color: var(--text-faint);
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-ai-review-empty {
      font-size: 0.76rem;
      color: var(--text-muted);
      padding: 4px 0;
    }
    @media (max-width: 720px) {
      .dashboard-home .dh-ai-review-list {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    body.is-mobile .dashboard-home button.dh-adv-import-btn,
    body.is-tablet .dashboard-home button.dh-adv-import-btn {
      height: 40px;
      min-height: 40px;
    }
    body.is-mobile .dashboard-home button.dh-adv-ai-btn,
    body.is-tablet .dashboard-home button.dh-adv-ai-btn,
    body.is-mobile .dashboard-home button.dh-ai-review-run-btn,
    body.is-tablet .dashboard-home button.dh-ai-review-run-btn {
      height: 36px;
      min-height: 36px;
    }
    .dashboard-home .dh-adv-item.is-stack {
      flex-direction: column;
      align-items: stretch;
      gap: 6px;
    }
    .dashboard-home .dh-adv-item-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .dashboard-home .dh-adv-item-title-wrap {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      min-width: 0;
    }
    .dashboard-home .dh-adv-tag {
      padding: 1px 7px;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      font-size: 0.67rem;
      font-weight: var(--font-semibold, 600);
      background: color-mix(in oklab, var(--adv-accent, var(--interactive-accent)) 14%, transparent);
      color: var(--adv-accent, var(--interactive-accent));
      white-space: nowrap;
    }
    .dashboard-home .dh-adv-why {
      font-size: 0.72rem;
      color: var(--text-normal);
      line-height: 1.32;
    }
    .dashboard-home .dh-adv-dur-pill {
      padding: 1px 8px;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      font-size: 0.7rem;
      font-weight: var(--font-semibold, 600);
      font-variant-numeric: tabular-nums;
      background: var(--trans-faint-10, var(--background-secondary));
      color: var(--icon-color, var(--text-muted));
      box-shadow: inset 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border));
    }
    .dashboard-home .dh-adv-blocks {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .dashboard-home .dh-adv-block-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 5px 8px;
      border-radius: var(--radius-xs, 6px);
      background: var(--background-primary);
      box-shadow: inset 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border));
      font-size: 0.74rem;
      font-variant-numeric: tabular-nums;
    }
    .dashboard-home .dh-adv-block-left {
      color: var(--color-base-100, var(--text-normal));
      font-weight: var(--font-semi-medium, 500);
    }
    .dashboard-home .dh-adv-block-right {
      color: var(--icon-color, var(--text-muted));
      font-size: 0.71rem;
      white-space: nowrap;
    }
    .dashboard-home .dh-adv-tiers {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-wrap: wrap;
      padding-top: 4px;
      border-top: 1px solid var(--trans-faint-15, var(--background-modifier-border));
    }
    .dashboard-home button.dh-adv-tier-btn {
      appearance: none;
      height: 24px !important;
      min-height: 24px !important;
      padding: 0 9px !important;
      border: none !important;
      border-radius: var(--pill-radius, var(--radius-l, 18px));
      background: var(--background-primary) !important;
      box-shadow: inset 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)) !important;
      color: var(--icon-color, var(--text-muted));
      font-size: 0.7rem;
      font-weight: var(--font-semi-medium, 500);
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      touch-action: manipulation;
    }
    .dashboard-home button.dh-adv-tier-btn:hover {
      color: var(--text-normal);
    }
    .dashboard-home button.dh-adv-tier-btn.is-active {
      color: var(--color-base-100, var(--text-normal));
      font-weight: var(--font-semibold, 600);
      background: color-mix(in oklab, var(--adv-accent, var(--interactive-accent)) 16%, var(--background-primary)) !important;
      box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--adv-accent, var(--interactive-accent)) 55%, transparent) !important;
    }
    .dashboard-home button.dh-adv-tier-btn.is-virtual:not(.is-active) {
      color: var(--adv-accent, var(--interactive-accent));
      box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--adv-accent, var(--interactive-accent)) 45%, transparent) !important;
    }
    body.is-mobile .dashboard-home button.dh-adv-tier-btn,
    body.is-tablet .dashboard-home button.dh-adv-tier-btn {
      height: 32px !important;
      min-height: 32px !important;
      padding: 0 11px !important;
    }
    @media (max-width: 920px) {
      .dashboard-home .dh-health-insights-layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    /* === Адаптивность и iPadOS / Touch === */
    body.is-mobile .dashboard-home button.dh-dyn-pill,
    body.is-tablet .dashboard-home button.dh-dyn-pill {
      height: 36px !important;
      min-height: 36px !important;
      padding: 0 13px !important;
    }
    body.is-mobile .dashboard-home button.dh-seg-item,
    body.is-tablet .dashboard-home button.dh-seg-item {
      height: 32px !important;
      min-height: 32px !important;
      padding: 0 12px !important;
    }
    body.is-mobile .dashboard-home select.dh-ex-select,
    body.is-tablet .dashboard-home select.dh-ex-select {
      height: 38px !important;
      min-height: 38px !important;
    }
    body.is-mobile .dashboard-home button.dh-wh-cta-btn,
    body.is-tablet .dashboard-home button.dh-wh-cta-btn,
    body.is-mobile .dashboard-home button.dh-wh-timer-chip,
    body.is-tablet .dashboard-home button.dh-wh-timer-chip {
      min-height: 36px;
      height: 36px;
    }
    body.is-mobile .dashboard-home .dh-wh-history-summary,
    body.is-tablet .dashboard-home .dh-wh-history-summary {
      min-height: 36px;
      display: flex;
      align-items: center;
    }
    body.is-mobile .dashboard-home button.dh-wh-records-edit-btn,
    body.is-tablet .dashboard-home button.dh-wh-records-edit-btn,
    body.is-mobile .dashboard-home button.dh-wh-rec-add-btn,
    body.is-tablet .dashboard-home button.dh-wh-rec-add-btn,
    body.is-mobile .dashboard-home button.dh-wh-rec-reset-btn,
    body.is-tablet .dashboard-home button.dh-wh-rec-reset-btn {
      height: 36px;
      min-height: 36px;
    }
    body.is-mobile .dashboard-home button.dh-wh-rec-del-btn,
    body.is-tablet .dashboard-home button.dh-wh-rec-del-btn {
      width: 34px !important;
      min-width: 34px !important;
      height: 34px !important;
      min-height: 34px !important;
    }
    @media (max-width: 920px) {
      .dashboard-home .dh-health-analytics-layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    @media (max-width: 560px) {
      .dashboard-home .dh-ex-selects-row,
      .dashboard-home .dh-wh-stats-grid {
        grid-template-columns: minmax(0, 1fr);
      }
      .dashboard-home .dh-chart-footer {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
      }
      .dashboard-home .dh-chart-stat {
        flex-direction: column;
        align-items: flex-start;
        gap: 1px;
        padding: 6px 8px;
      }
      .dashboard-home .dh-dyn-hero-val,
      .dashboard-home .dh-ex-hero-val {
        font-size: 1.45rem;
      }
    }

    /* === Phone only (iPhone / узкий экран; ПК и iPad не затронуты) === */
    body.is-phone .dashboard-home .dh-health-analytics-layout,
    body.is-phone .dashboard-home .dh-health-insights-layout {
      grid-template-columns: minmax(0, 1fr);
      gap: 10px;
      margin-top: 10px;
    }

    /* Панель режима цели */
    body.is-phone .dashboard-home .dh-goal-bar {
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
      padding: 10px 12px;
    }
    body.is-phone .dashboard-home .dh-goal-left {
      flex-direction: column;
      align-items: stretch;
      gap: 6px;
    }
    body.is-phone .dashboard-home .dh-goal-left .dh-seg-group {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      width: 100%;
    }
    body.is-phone .dashboard-home .dh-goal-left button.dh-seg-item {
      width: 100%;
      padding: 0 4px !important;
      font-size: 0.74rem;
    }
    body.is-phone .dashboard-home .dh-goal-metrics {
      gap: 5px;
    }
    body.is-phone .dashboard-home .dh-goal-pill {
      font-size: 0.72rem;
      padding: 3px 8px;
    }

    /* Острова и сворачиваемые шапки */
    body.is-phone .dashboard-home .dh-dyn-summary,
    body.is-phone .dashboard-home .dh-ex-summary {
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
      padding: 10px 12px;
    }
    body.is-phone .dashboard-home .dh-dyn-summary-title,
    body.is-phone .dashboard-home .dh-ex-summary-title {
      font-size: 0.92rem;
    }
    body.is-phone .dashboard-home .dh-dyn-summary-meta,
    body.is-phone .dashboard-home .dh-ex-summary-meta {
      max-width: 100%;
      margin-left: 16px;
      white-space: normal;
      line-height: 1.25;
    }
    body.is-phone .dashboard-home .dh-dyn-body,
    body.is-phone .dashboard-home .dh-ex-body {
      padding: 10px 12px 12px;
      gap: 10px;
    }

    /* Графики и переключатели */
    body.is-phone .dashboard-home .dh-dyn-pills {
      gap: 5px;
    }
    body.is-phone .dashboard-home button.dh-dyn-pill {
      height: 34px !important;
      min-height: 34px !important;
      padding: 0 10px !important;
      font-size: 0.75rem;
    }
    body.is-phone .dashboard-home .dh-seg-row {
      flex-direction: column;
      align-items: stretch;
      gap: 6px;
    }
    body.is-phone .dashboard-home .dh-seg-row > .dh-seg-group {
      display: flex;
      width: 100%;
    }
    body.is-phone .dashboard-home .dh-seg-row > .dh-seg-group > button.dh-seg-item {
      flex: 1 1 0;
      padding: 0 6px !important;
      font-size: 0.74rem;
    }
    body.is-phone .dashboard-home .dh-ex-selects-row {
      grid-template-columns: minmax(0, 1fr);
      gap: 6px;
    }
    body.is-phone .dashboard-home select.dh-ex-select {
      height: 40px !important;
      min-height: 40px !important;
      font-size: 16px !important;
    }
    body.is-phone .dashboard-home .dh-chart-svg {
      height: 190px;
    }
    body.is-phone .dashboard-home .dh-chart-stat-v {
      font-size: 0.75rem;
    }

    /* Паттерны питания */
    body.is-phone .dashboard-home .dh-macro-bars,
    body.is-phone .dashboard-home .dh-micro-bars {
      gap: 6px;
    }
    body.is-phone .dashboard-home .dh-macro-tile {
      padding: 8px 9px;
    }
    body.is-phone .dashboard-home .dh-macro-tile-head {
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
    }
    body.is-phone .dashboard-home .dh-macro-tile.is-wide .dh-macro-tile-head {
      flex-direction: row;
      align-items: baseline;
      flex-wrap: wrap;
    }
    body.is-phone .dashboard-home .dh-qbar-head {
      flex-wrap: wrap;
      gap: 2px 8px;
    }
    body.is-phone .dashboard-home .dh-sig-row {
      align-items: flex-start;
      padding: 7px 9px;
      line-height: 1.35;
    }
    body.is-phone .dashboard-home .dh-sig-row .dh-icon {
      margin-top: 2px;
    }
    body.is-phone .dashboard-home .dh-ins-row {
      padding: 8px 9px;
      gap: 6px;
    }
    body.is-phone .dashboard-home .dh-ins-row-name {
      white-space: normal;
      line-height: 1.25;
    }
    body.is-phone .dashboard-home .dh-ins-name-wrap {
      flex-wrap: wrap;
      gap: 4px 6px;
    }

    /* Советник тренировок и баланс мышц */
    body.is-phone .dashboard-home .dh-adv-card {
      padding: 11px;
    }
    body.is-phone .dashboard-home .dh-adv-head {
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
    }
    body.is-phone .dashboard-home .dh-adv-head .dh-seg-group {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      width: 100%;
    }
    body.is-phone .dashboard-home .dh-adv-head button.dh-seg-item {
      width: 100%;
      padding: 0 4px !important;
    }
    body.is-phone .dashboard-home .dh-adv-block-line {
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      padding: 6px 8px;
    }
    body.is-phone .dashboard-home .dh-adv-block-right {
      white-space: normal;
    }
    body.is-phone .dashboard-home button.dh-adv-import-btn {
      height: 44px;
      min-height: 44px;
    }
    body.is-phone .dashboard-home button.dh-adv-ai-btn,
    body.is-phone .dashboard-home button.dh-ai-review-run-btn {
      height: 38px;
      min-height: 38px;
      padding: 0 8px;
    }
    body.is-phone .dashboard-home .dh-ai-review-top {
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
    }
    body.is-phone .dashboard-home button.dh-ai-review-run-btn {
      width: 100%;
      justify-content: center;
    }
    body.is-phone .dashboard-home .dh-muscle-row {
      grid-template-columns: 88px minmax(0, 1fr) 34px;
      gap: 6px;
    }

    /* Витрина тренировок: лаунчер и сводка */
    body.is-phone .dashboard-home .dh-trainings-hub {
      margin: 18px 0 16px !important;
    }
    body.is-phone .dashboard-home .dh-trainings-hub .dh-wh-launcher {
      padding: 12px 13px;
      margin-bottom: 12px;
    }
    body.is-phone .dashboard-home .dh-wh-launcher-top {
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }
    body.is-phone .dashboard-home .dh-wh-actions {
      width: 100%;
      gap: 8px;
    }
    body.is-phone .dashboard-home button.dh-wh-cta-btn {
      flex: 1 1 auto;
      justify-content: center;
      height: 42px;
      min-height: 42px;
    }
    body.is-phone .dashboard-home button.dh-wh-timer-chip {
      height: 42px;
      min-height: 42px;
    }
    body.is-phone .dashboard-home .dh-wh-set-chip {
      white-space: normal;
      line-height: 1.3;
    }
    body.is-phone .dashboard-home .dh-wh-stats-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    body.is-phone .dashboard-home .dh-trainings-hub .dh-card.dh-wh-stat-card {
      padding: 10px 11px;
    }
    body.is-phone .dashboard-home .dh-wh-stat-valrow {
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
    }

    /* Таблица «Рекорды упражнений» -> компактные 2-строчные карточки */
    body.is-phone .dashboard-home .dh-wh-records-panel {
      margin-top: 12px;
      padding: 12px 13px;
    }
    body.is-phone .dashboard-home .dh-wh-records-table,
    body.is-phone .dashboard-home .dh-wh-records-table tbody {
      display: block;
      width: 100%;
    }
    body.is-phone .dashboard-home .dh-wh-records-table thead {
      display: none;
    }
    body.is-phone .dashboard-home .dh-trainings-hub table.dh-wh-records-table tbody tr {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-rows: auto auto;
      align-items: center;
      gap: 4px 10px;
      padding: 9px 0;
      background: transparent !important;
      border-bottom: 1px solid var(--trans-faint-20, var(--background-modifier-border)) !important;
    }
    body.is-phone .dashboard-home .dh-trainings-hub table.dh-wh-records-table tbody tr:last-child {
      border-bottom: none !important;
      padding-bottom: 2px;
    }
    body.is-phone .dashboard-home .dh-trainings-hub table.dh-wh-records-table tbody td {
      display: block;
      padding: 0 !important;
      border-left: none !important;
      text-align: left;
    }
    body.is-phone .dashboard-home .dh-wh-records-table tbody td:nth-child(1) {
      grid-column: 1;
      grid-row: 1;
      line-height: 1.25;
    }
    body.is-phone .dashboard-home .dh-wh-records-table tbody td:nth-child(2) {
      grid-column: 1;
      grid-row: 2;
    }
    body.is-phone .dashboard-home .dh-wh-records-table tbody td:nth-child(3) {
      grid-column: 2;
      grid-row: 1;
      justify-self: end;
    }
    body.is-phone .dashboard-home .dh-wh-records-table tbody td:nth-child(4) {
      grid-column: 2;
      grid-row: 2;
      justify-self: end;
    }
    body.is-phone .dashboard-home .dh-trainings-hub table.dh-wh-records-table.is-editing tbody tr {
      grid-template-columns: minmax(0, 1fr) auto auto;
    }
    body.is-phone .dashboard-home .dh-wh-records-table.is-editing tbody td:nth-child(5) {
      grid-column: 3;
      grid-row: 1 / 3;
      align-self: center;
      justify-self: end;
      width: auto;
      padding-left: 2px !important;
    }
    body.is-phone .dashboard-home .dh-wh-records-editor {
      flex-direction: column;
      align-items: stretch;
    }
    body.is-phone .dashboard-home .dh-wh-records-editor select.dh-ex-select {
      flex: 0 0 auto;
      width: 100%;
    }
    body.is-phone .dashboard-home button.dh-wh-rec-add-btn,
    body.is-phone .dashboard-home button.dh-wh-rec-reset-btn {
      justify-content: center;
      height: 40px;
      min-height: 40px;
    }

    /* «История подходов» -> читаемые многострочные записи */
    body.is-phone .dashboard-home .dh-wh-history-summary {
      display: block;
      min-height: 0;
      padding: 4px 0;
      line-height: 1.35;
    }
    body.is-phone .dashboard-home .dh-wh-history-table,
    body.is-phone .dashboard-home .dh-wh-history-table tbody {
      display: block;
      width: 100%;
    }
    body.is-phone .dashboard-home .dh-wh-history-table thead {
      display: none;
    }
    body.is-phone .dashboard-home .dh-trainings-hub table.dh-wh-history-table tbody tr {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 3px 8px;
      padding: 8px 0;
      background: transparent !important;
      border-bottom: 1px solid var(--trans-faint-20, var(--background-modifier-border)) !important;
    }
    body.is-phone .dashboard-home .dh-trainings-hub table.dh-wh-history-table tbody tr:last-child {
      border-bottom: none !important;
      padding-bottom: 2px;
    }
    body.is-phone .dashboard-home .dh-trainings-hub table.dh-wh-history-table tbody td {
      display: inline-block;
      padding: 0 !important;
      border-left: none !important;
    }
    body.is-phone .dashboard-home .dh-wh-history-table tbody td:nth-child(1) {
      order: 1;
    }
    body.is-phone .dashboard-home .dh-wh-history-table tbody td:nth-child(3) {
      order: 2;
    }
    body.is-phone .dashboard-home .dh-wh-history-table tbody td:nth-child(4) {
      order: 3;
      color: var(--text-muted);
    }
    body.is-phone .dashboard-home .dh-wh-history-table tbody td:nth-child(4)::before {
      content: "Σ ";
      color: var(--text-faint);
    }
    body.is-phone .dashboard-home .dh-wh-history-table tbody td:nth-child(5) {
      order: 4;
      margin-left: auto;
    }
    body.is-phone .dashboard-home .dh-wh-history-table tbody td:nth-child(2) {
      order: 5;
      flex: 1 0 100%;
      font-size: 0.78rem;
      color: var(--text-muted);
      line-height: 1.35;
    }
  `;
  if (!document.head.contains(styleEl)) {
    document.head.appendChild(styleEl);
  }
}

// ========================================================
// МОДУЛЬ 1: ВЕС, КАЛОРИИ, БЖУ И ПАНЕЛЬ СЕГОДНЯШНЕГО ДНЯ
// ========================================================
async function renderHealthStats(sharedCtx) {
  const SOURCE = '"' + DIARY_FOLDER_NAME + '"';

  const empty = v => v == null || v === "";
  function asDate(v) {
    if (empty(v)) return null;
    try { const d = dv.date(v); return d && d.isValid ? d.startOf("day") : null; } catch { return null; }
  }
  const mtime = p => { try { return p.file.mtime?.toMillis?.() ?? 0; } catch { return 0; } };
  const average = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const fmt = (v, minDigits = 0, maxDigits = 1) => v == null ? "—" : v.toLocaleString("ru-RU", {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits
  });
  const notify = msg => { try { new Notice(msg); } catch { console.log(msg); } };

function parseNum(v) {
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v !== "string") return null;
    const s = v.trim().replace(",", ".");
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  // Читаем дневные цели и лимиты из настроек плагина питания
  const nutPlugin = getNutritionPlugin();
  const nutSettings = nutPlugin?.settings || {};
  const rawPluginGoal = nutSettings.dailyCalorieGoal ?? null;
  const calorieGoal = typeof rawPluginGoal === "number" && rawPluginGoal > 0 ? Math.round(rawPluginGoal) : null;
  const rawWaterGoal = nutSettings.dailyWaterGoalMl ?? null;
  const waterGoal = typeof rawWaterGoal === "number" && rawWaterGoal > 0 ? Math.round(rawWaterGoal) : null;
  const sodiumLimitMg = typeof nutSettings.dailySodiumLimitMg === "number" && nutSettings.dailySodiumLimitMg > 0
    ? Math.round(nutSettings.dailySodiumLimitMg)
    : 2300;
  const potassiumGoalMg = typeof nutSettings.dailyPotassiumGoalMg === "number" && nutSettings.dailyPotassiumGoalMg > 0
    ? Math.round(nutSettings.dailyPotassiumGoalMg)
    : 3500;
  const sugarLimitG = typeof nutSettings.dailySugarLimitG === "number" && nutSettings.dailySugarLimitG > 0
    ? Math.round(nutSettings.dailySugarLimitG)
    : 35;
  const eveningCutoffHour = typeof nutSettings.eveningCutoffHour === "number" && nutSettings.eveningCutoffHour >= 12 && nutSettings.eveningCutoffHour <= 23
    ? Math.round(nutSettings.eveningCutoffHour)
    : 19;

  const today = dv.date("today").startOf("day");
  const todayISO = today.toISODate();

  const byDate = new Map();
  for (const p of dv.pages(SOURCE)) {
    const d = asDate(p.дата) || asDate(p.file.name);
    if (!d || d > today) continue;
    const iso = d.toISODate();
    const old = byDate.get(iso);
    if (!old || mtime(p) > mtime(old)) byDate.set(iso, p);
  }

  const problems = [];
  const weight = new Map();
  const calories = new Map();
  const proteins = new Map();
  const fats = new Map();
  const carbs = new Map();
  const water = new Map();
  const sodium = new Map();
  const potassium = new Map();
  const sugar = new Map();
  const workoutDays = new Set();
  const bedtimes = new Map();

  for (const [iso, p] of byDate) {
    if (p.тренировка === true) workoutDays.add(iso);
    if (!empty(p.отбой)) {
      const bm = parseClockMinutes(p.отбой);
      if (bm !== null) bedtimes.set(iso, bm);
    }
    if (!empty(p.вес_кг)) {
      const val = parseNum(p.вес_кг);
      if (val !== null && val >= 20 && val <= 300) weight.set(iso, val);
      else problems.push([p.file.link, "вес_кг: нужно число от 20 до 300."]);
    }
    if (!empty(p.калории_ккал)) {
      const cal = parseNum(p.калории_ккал);
      if (cal !== null && cal > 0 && cal <= 10000) calories.set(iso, cal);
      else if (cal !== 0) problems.push([p.file.link, "калории_ккал: нужно число от 1 до 10000."]);
    }
    if (!empty(p.белки_г)) {
      const pr = parseNum(p.белки_г);
      if (pr !== null && pr >= 0 && pr <= 1000) proteins.set(iso, pr);
    }
    if (!empty(p.жиры_г)) {
      const ft = parseNum(p.жиры_г);
      if (ft !== null && ft >= 0 && ft <= 1000) fats.set(iso, ft);
    }
    if (!empty(p.углеводы_г)) {
      const cb = parseNum(p.углеводы_г);
      if (cb !== null && cb >= 0 && cb <= 2000) carbs.set(iso, cb);
    }
    if (!empty(p.вода_мл)) {
      const wt = parseNum(p.вода_мл);
      if (wt !== null && wt > 0 && wt <= 15000) water.set(iso, wt);
      else if (wt !== 0) problems.push([p.file.link, "вода_мл: нужно число от 1 до 15000."]);
    }
    if (!empty(p.натрий_мг)) {
      const na = parseNum(p.натрий_мг);
      if (na !== null && na >= 0 && na <= 30000) sodium.set(iso, Math.round(na));
    }
    if (!empty(p.калий_мг)) {
      const k = parseNum(p.калий_мг);
      if (k !== null && k >= 0 && k <= 30000) potassium.set(iso, Math.round(k));
    }
    if (!empty(p.сахар_г)) {
      const sg = parseNum(p.сахар_г);
      if (sg !== null && sg >= 0 && sg <= 1000) sugar.set(iso, Math.round(sg * 10) / 10);
    }
  }

  const weightDates = [...weight.keys()].sort();
  const lastISO = weightDates.length >= 1 ? weightDates[weightDates.length - 1] : null;

  const tdeeInfo = computeActualTdee(today, weight, calories, calorieGoal);
  const lastWeightForCtx = lastISO ? weight.get(lastISO) : null;
  if (sharedCtx) {
    sharedCtx.weightByDate = weight;
    sharedCtx.lastWeightKg = lastWeightForCtx;
    sharedCtx.tdeeInfo = tdeeInfo;
    sharedCtx.calorieGoal = calorieGoal;
  }

  if (window.__dhHealthDocCleanup) {
    try { window.__dhHealthDocCleanup(); } catch (_) {}
    delete window.__dhHealthDocCleanup;
  }

  ensureHealthStyles();

  const root = dv.container.createDiv({ cls: "dh" });

  // Автосинхронизация актуального TDEE и ориентиров БЖУ в _system/health-goal.json и плагин питания
  const syncGoalSnapshotToVault = async (modeKey) => {
    if (!sharedCtx) return;
    const nextTargets = resolveGoalTargets(modeKey, tdeeInfo, lastWeightForCtx, sharedCtx.goalConfig);
    const prev = sharedCtx.goalConfig || {};
    const changed =
      prev.mode !== modeKey ||
      prev.estimatedTdee !== tdeeInfo.tdee ||
      prev.targetCalories !== nextTargets.targetKcal ||
      prev.targetProteinG !== nextTargets.targetProteinG ||
      prev.targetFatMaxG !== nextTargets.targetFatMaxG ||
      prev.targetCarbsG !== nextTargets.targetCarbsG ||
      prev.targetWaterMl !== nextTargets.targetWaterMl;

    sharedCtx.goalConfig = {
      ...prev,
      version: 1,
      mode: modeKey,
      estimatedTdee: tdeeInfo.tdee,
      targetCalories: nextTargets.targetKcal,
      targetProteinG: nextTargets.targetProteinG,
      targetFatMaxG: nextTargets.targetFatMaxG,
      targetCarbsG: nextTargets.targetCarbsG,
      targetWaterMl: nextTargets.targetWaterMl,
      updatedAt: todayISO
    };
    if (changed) {
      await saveHealthGoalConfig(sharedCtx.goalConfig);
    }
    try {
      await getNutritionPlugin()?.syncFromHealthGoal?.();
    } catch {}
  };

  await syncGoalSnapshotToVault(sharedCtx?.goalConfig?.mode || "maintain");

  // Панель выбора цели (Сушка / Поддержание / Набор) + расчётный TDEE и ориентиры БЖУ
  const goalBar = root.createDiv({ cls: "dh-goal-bar" });
  const renderGoalBar = () => {
    const mode = sharedCtx?.goalConfig?.mode || "maintain";
    const targets = resolveGoalTargets(mode, tdeeInfo, lastWeightForCtx, sharedCtx?.goalConfig);
    goalBar.style.setProperty("--goal-accent", targets.accent);
    goalBar.replaceChildren();

    const left = goalBar.createDiv({ cls: "dh-goal-left" });
    const titleEl = left.createSpan({ cls: "dh-goal-title" });
    renderHealthIcon(titleEl, "target", "dh-icon dh-icon-title");
    titleEl.createSpan({ text: "Режим" });

    const seg = left.createDiv({ cls: "dh-seg-group" });
    ["cut", "maintain", "bulk"].forEach(mKey => {
      const btn = seg.createEl("button", {
        cls: "dh-seg-item" + (mode === mKey ? " is-active" : ""),
        text: HEALTH_GOAL_META[mKey].label,
        attr: { type: "button" }
      });
      btn.onclick = async () => {
        if (!sharedCtx || sharedCtx.goalConfig.mode === mKey) return;
        await syncGoalSnapshotToVault(mKey);
        renderGoalBar();
        sharedCtx.notifyGoalChange();
      };
    });

    const right = goalBar.createDiv({ cls: "dh-goal-metrics" });
    if (tdeeInfo.tdee) {
      const tdeeTooltip = tdeeInfo.source === "actual" && tdeeInfo.avgCal != null && tdeeInfo.weeklyDeltaKg != null
        ? `Окно ${tdeeInfo.windowDays} дн.: ср. ${fmt(tdeeInfo.avgCal, 0, 0)} ккал, тренд веса ${tdeeInfo.weeklyDeltaKg > 0 ? "+" : ""}${fmt(tdeeInfo.weeklyDeltaKg, 2, 2)} кг/нед`
        : "Оценка по средним калориям или текущей цели";
      const tdeePill = right.createSpan({
        cls: "dh-goal-pill",
        attr: { title: tdeeTooltip }
      });
      const tdeeLbl = tdeeInfo.source === "actual"
        ? `TDEE (${tdeeInfo.windowDays}д): `
        : "Расход: ";
      tdeePill.createSpan({ text: tdeeLbl });
      tdeePill.createEl("strong", { text: fmt(tdeeInfo.tdee, 0, 0) + " ккал" });
    }
    if (targets.targetKcal) {
      const targetPill = right.createSpan({ cls: "dh-goal-pill is-accent" });
      targetPill.createSpan({ text: "Цель: " });
      targetPill.createEl("strong", { text: fmt(targets.targetKcal, 0, 0) + " ккал" });
    }
    if (targets.targetProteinG) {
      const protPill = right.createSpan({
        cls: "dh-goal-pill",
        attr: { title: `Минимум белка: ${targets.proteinPerKg} г/кг` }
      });
      protPill.createSpan({ text: "Б " });
      protPill.createEl("strong", { text: `≥ ${targets.targetProteinG} г` });
    }
    if (targets.targetFatMaxG) {
      const fatTooltip = `Потолок жиров (${targets.fatMaxPerKg} г/кг), минимум для гормонов ~${targets.targetFatMinG} г`;
      const fatPill = right.createSpan({
        cls: "dh-goal-pill",
        attr: { title: fatTooltip }
      });
      fatPill.createSpan({ text: "Ж " });
      fatPill.createEl("strong", { text: `≤ ${targets.targetFatMaxG} г` });
    }
    if (targets.targetCarbsG) {
      const carbsTooltip = mode === "bulk"
        ? "Минимум углеводов — остаток калорий для энергии на тренировках"
        : mode === "cut"
          ? "Ориентир потолка углеводов (если жиров меньше — можно чуть больше углеводов)"
          : "Остаток калорий после белка и жиров";
      const carbsPill = right.createSpan({
        cls: "dh-goal-pill",
        attr: { title: carbsTooltip }
      });
      carbsPill.createSpan({ text: "У " });
      carbsPill.createEl("strong", { text: `${targets.carbsPrefix}${targets.targetCarbsG} г` });
    }
    if (tdeeInfo.weeklyDeltaKg != null) {
      const d = tdeeInfo.weeklyDeltaKg;
      const sign = d > 0 ? "+" : d < 0 ? "−" : "";
      const trendPill = right.createSpan({ cls: "dh-goal-pill" });
      trendPill.createSpan({ text: "Темп: " });
      trendPill.createEl("strong", { text: `${sign}${fmt(Math.abs(d), 2, 2)} кг/нед` });
    }
  };
  renderGoalBar();

  // Очистка анимации счётчика при перерисовке блока динамики
  if (window.__dhDynCountRaf) {
    window.cancelAnimationFrame(window.__dhDynCountRaf);
    delete window.__dhDynCountRaf;
  }

  const dynamicState = (() => {
    try {
      const raw = localStorage.getItem("dh-health-dynamics-v1");
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  })();

const metricKeys = ["weight", "calories", "proteins", "fats", "carbs", "water"];
  const metricMeta = {
    weight: { label: "Вес", unit: "кг", color: "#e5a158", digits: 1 },
    calories: { label: "Ккал", unit: "ккал", color: "#8b8dff", digits: 0 },
    proteins: { label: "Белки", unit: "г", color: "#4aab80", digits: 0 },
    fats: { label: "Жиры", unit: "г", color: "#d78f60", digits: 0 },
    carbs: { label: "Углеводы", unit: "г", color: "#599ed6", digits: 0 },
    water: { label: "Вода", unit: "мл", color: "#46b5d1", digits: 0 }
  };

  const getMetricMap = key => {
    if (key === "weight") return weight;
    if (key === "calories") return calories;
    if (key === "proteins") return proteins;
    if (key === "fats") return fats;
    if (key === "water") return water;
    return carbs;
  };

  const getPeriodDates = (period) => {
    const end = today;
    const start = period === null ? null : end.minus({ days: period - 1 });
    if (!start) {
      return [...new Set([...weight.keys(), ...calories.keys(), ...proteins.keys(), ...fats.keys(), ...carbs.keys(), ...water.keys()])].sort();
    }
    const dates = [];
    const cursor = start.startOf("day");
    for (let i = 0; i < period; i++) {
      dates.push(cursor.plus({ days: i }).toISODate());
    }
    return dates;
  };

  const buildMetricPoints = (key, period) => {
    const map = getMetricMap(key);
    const dates = getPeriodDates(period);
    const pts = [];
    for (const iso of dates) {
      if (map.has(iso)) pts.push({ iso, value: map.get(iso) });
    }
    return pts;
  };

  function computeDynNiceScale(minVal, maxVal, isWeight, tickCount = 4) {
    let lo = Number.isFinite(minVal) ? minVal : 0;
    let hi = Number.isFinite(maxVal) ? maxVal : 10;
    if (lo === hi) {
      const pad = isWeight ? 1 : Math.max(Math.abs(hi) * 0.15, 10);
      lo = isWeight ? lo - pad : Math.max(0, lo - pad);
      hi = hi + pad;
    } else {
      const span = hi - lo;
      lo = isWeight ? lo - span * 0.12 : Math.max(0, lo - span * 0.1);
      hi = hi + span * 0.12;
    }
    const rawStep = (hi - lo) / Math.max(1, tickCount - 1) || 1;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const res = rawStep / mag;
    let step;
    if (res <= 1) step = 1 * mag;
    else if (res <= 2) step = 2 * mag;
    else if (res <= 2.5) step = 2.5 * mag;
    else if (res <= 5) step = 5 * mag;
    else step = 10 * mag;

    if (!isWeight && step < 1) step = 1;
    if (isWeight && step < 0.2) step = 0.2;

    const niceMin = isWeight ? Math.floor(lo / step) * step : Math.max(0, Math.floor(lo / step) * step);
    const niceMax = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let v = niceMin; v <= niceMax + step * 0.001; v += step) {
      ticks.push(Math.round(v * 100) / 100);
    }
    return { yMin: ticks[0], yMax: ticks[ticks.length - 1] || ticks[0] + 1, ticks };
  }

  function buildDynMonotoneCubicPath(pts) {
    if (!pts.length) return "";
    if (pts.length === 1) return `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    if (pts.length === 2) {
      return `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)},${pts[1].y.toFixed(1)}`;
    }
    const n = pts.length;
    const dx = [];
    const dy = [];
    const m = [];
    for (let i = 0; i < n - 1; i++) {
      dx[i] = pts[i + 1].x - pts[i].x;
      dy[i] = pts[i + 1].y - pts[i].y;
      m[i] = dx[i] !== 0 ? dy[i] / dx[i] : 0;
    }
    const t = new Array(n).fill(0);
    t[0] = m[0];
    t[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (m[i - 1] * m[i] <= 0) {
        t[i] = 0;
      } else {
        const w1 = 2 * dx[i] + dx[i - 1];
        const w2 = dx[i] + 2 * dx[i - 1];
        t[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]);
      }
    }
    let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) {
      const h = dx[i] / 3;
      const cp1x = pts[i].x + h;
      const cp1y = pts[i].y + t[i] * h;
      const cp2x = pts[i + 1].x - h;
      const cp2y = pts[i + 1].y - t[i + 1] * h;
      d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${pts[i + 1].x.toFixed(1)},${pts[i + 1].y.toFixed(1)}`;
    }
    return d;
  }

  function formatDynAxisDate(iso, periodDays, spanDays) {
    const d = dv.date(iso);
    if (!d) return iso.slice(5).replace("-", ".");
    if (periodDays !== null && periodDays <= 90) return d.toFormat("dd.MM");
    if (spanDays > 500) return d.toFormat("MM.yy");
    return d.setLocale("ru").toFormat("LLL yy").replace(".", "");
  }

  const analyticsLayout = root.createDiv({ cls: "dh-health-analytics-layout" });
  const chartPanel = analyticsLayout.createEl("details", {
    cls: "dh-dyn-panel",
    attr: { style: "--dh-block-accent: #e5a158;" }
  });
  chartPanel.open = dynamicState.open === true;

  let selectedMetric = metricKeys.includes(dynamicState.metric) ? dynamicState.metric : "weight";
  let selectedPeriod = [7, 30, 90, 365, null].includes(dynamicState.period) ? dynamicState.period : 90;

  const persistDynState = () => {
    try {
      localStorage.setItem("dh-health-dynamics-v1", JSON.stringify({
        metric: selectedMetric,
        period: selectedPeriod,
        open: chartPanel.open
      }));
    } catch {}
  };

  const chartSummary = chartPanel.createEl("summary", { cls: "dh-dyn-summary" });
  const sumTitleWrap = chartSummary.createDiv({ cls: "dh-dyn-summary-title" });
  sumTitleWrap.createSpan({ cls: "dh-dyn-chevron", text: "▶" });
  renderHealthIcon(sumTitleWrap, "scale", "dh-icon dh-icon-title");
  sumTitleWrap.createSpan({ text: "Вес, БЖУ и вода" });
  const chartSummaryMeta = chartSummary.createSpan({ cls: "dh-dyn-summary-meta" });

  const chartBody = chartPanel.createDiv({ cls: "dh-dyn-body" });

  // 1. Главное число + изменение за период
  const dynHero = chartBody.createDiv({ cls: "dh-dyn-hero" });
  const dynHeroLeft = dynHero.createDiv({ cls: "dh-dyn-hero-left" });
  const dynHeroValEl = dynHeroLeft.createSpan({ cls: "dh-dyn-hero-val", text: "—" });
  const dynHeroUnitEl = dynHeroLeft.createSpan({ cls: "dh-dyn-hero-unit", text: "" });
  const dynHeroDeltaEl = dynHeroLeft.createSpan({ cls: "dh-dyn-hero-delta", attr: { style: "display: none;" } });

  // 2. Пилюли выбора показателя (Вес, Ккал, Белки, Жиры, Углеводы)
  const pillsRow = chartBody.createDiv({ cls: "dh-dyn-pills" });
  const metricBtnEls = [];
  metricKeys.forEach(k => {
    const m = metricMeta[k];
    const btn = pillsRow.createEl("button", {
      cls: "dh-dyn-pill" + (k === selectedMetric ? " is-active" : ""),
      attr: { type: "button", style: `--pill-color: ${m.color};` }
    });
    btn.createEl("i");
    btn.createSpan({ text: m.label });
    metricBtnEls.push({ btn, key: k });
    btn.onclick = () => {
      if (selectedMetric === k) return;
      selectedMetric = k;
      metricBtnEls.forEach(item => item.btn.classList.toggle("is-active", item.key === selectedMetric));
      persistDynState();
      renderDynamicPanel();
    };
  });

  // 3. Переключатель периода
  const dynPeriodRow = chartBody.createDiv({ cls: "dh-seg-row" });
  const periodBar = dynPeriodRow.createDiv({ cls: "dh-seg-group" });
  const periodOptions = [
    { val: 7, label: "7д" },
    { val: 30, label: "30д" },
    { val: 90, label: "90д" },
    { val: 365, label: "Год" },
    { val: null, label: "Всё" }
  ];
  const periodBtnEls = [];
  periodOptions.forEach(p => {
    const btn = periodBar.createEl("button", {
      cls: "dh-seg-item" + (p.val === selectedPeriod ? " is-active" : ""),
      text: p.label,
      attr: { type: "button" }
    });
    periodBtnEls.push({ btn, val: p.val });
    btn.onclick = () => {
      if (selectedPeriod === p.val) return;
      selectedPeriod = p.val;
      periodBtnEls.forEach(item => item.btn.classList.toggle("is-active", item.val === selectedPeriod));
      persistDynState();
      renderDynamicPanel();
    };
  });

  // 4. График SVG
  const dynChartWrap = chartBody.createDiv({ cls: "dh-chart-box" });

  // 5. Компактная строка сводки под графиком
  const dynFooter = chartBody.createDiv({ cls: "dh-chart-footer" });

  const renderDynamicPanel = () => {
    const meta = metricMeta[selectedMetric];
    chartPanel.style.setProperty("--dh-block-accent", meta.color);
    chartSummaryMeta.textContent = `${meta.label} · ${selectedPeriod === null ? "всё" : selectedPeriod + " дн."}`;

    const points = buildMetricPoints(selectedMetric, selectedPeriod);
    const values = points.map(p => p.value);
    const avgVal = average(values);
    const minVal = values.length ? Math.min(...values) : null;
    const maxVal = values.length ? Math.max(...values) : null;
    const firstVal = values.length > 1 ? values[0] : null;
    const lastVal = values.length ? values[values.length - 1] : null;
    const delta = lastVal != null && firstVal != null ? lastVal - firstVal : null;

    if (lastVal !== null) {
      dynHeroValEl.textContent = fmt(lastVal, meta.digits, meta.digits);
      dynHeroUnitEl.textContent = meta.unit;
    } else {
      dynHeroValEl.textContent = "—";
      dynHeroUnitEl.textContent = "";
    }

    if (delta !== null) {
      const roundedD = meta.digits > 0 ? Math.round(delta * 10) / 10 : Math.round(delta);
      const sign = roundedD > 0 ? "+" : roundedD < 0 ? "−" : "";
      dynHeroDeltaEl.textContent = `${sign}${fmt(Math.abs(roundedD), 0, meta.digits)} ${meta.unit}`;
      dynHeroDeltaEl.className = "dh-dyn-hero-delta" + (roundedD > 0 ? " is-up" : roundedD < 0 ? " is-down" : "");
      dynHeroDeltaEl.style.display = "inline-flex";
    } else {
      dynHeroDeltaEl.style.display = "none";
    }

    dynFooter.replaceChildren();
    [
      ["Среднее", avgVal == null ? "—" : `${fmt(avgVal, 0, meta.digits)} ${meta.unit}`],
      ["Мин.", minVal == null ? "—" : `${fmt(minVal, 0, meta.digits)} ${meta.unit}`],
      ["Макс.", maxVal == null ? "—" : `${fmt(maxVal, 0, meta.digits)} ${meta.unit}`]
    ].forEach(([k, v]) => {
      const item = dynFooter.createDiv({ cls: "dh-chart-stat" });
      item.createSpan({ cls: "dh-chart-stat-k", text: k });
      item.createSpan({ cls: "dh-chart-stat-v", text: v });
    });

    dynChartWrap.replaceChildren();

    if (points.length < 2) {
      const emptyEl = dynChartWrap.createDiv({ cls: "dh-chart-empty" });
      if (points.length === 1) {
        const only = points[0];
        emptyEl.createSpan({
          text: `Записано 1 значение (${dv.date(only.iso).toFormat("dd.MM.yyyy")}: ${fmt(only.value, 0, meta.digits)} ${meta.unit}).`,
          attr: { style: "font-weight: 600; color: var(--text-normal);" }
        });
        emptyEl.createSpan({
          text: "Выбери более широкий период, чтобы увидеть график.",
          attr: { style: "font-size: 0.74rem; color: var(--text-faint);" }
        });
      } else {
        emptyEl.createSpan({ text: "За выбранный период записей нет." });
      }
      return;
    }

    const boxRect = dynChartWrap.getBoundingClientRect();
    const svgW = Math.max(320, Math.round(boxRect.width || 560));
    const svgH = 220;
    const pad = { left: 46, right: 16, top: 16, bottom: 26 };
    const plotW = svgW - pad.left - pad.right;
    const plotH = svgH - pad.top - pad.bottom;

    const activeCalorieGoal = sharedCtx?.goalConfig?.targetCalories || calorieGoal;
    const activeWaterGoal = sharedCtx?.goalConfig?.targetWaterMl || waterGoal;
    const scaleValues = [...values];
    if (selectedMetric === "calories" && activeCalorieGoal !== null) scaleValues.push(activeCalorieGoal);
    if (selectedMetric === "water" && activeWaterGoal !== null) scaleValues.push(activeWaterGoal);

    const { yMin, yMax, ticks } = computeDynNiceScale(
      Math.min(...scaleValues),
      Math.max(...scaleValues),
      selectedMetric === "weight",
      4
    );
    const yRange = yMax - yMin || 1;

    const xPos = idx => pad.left + (idx * plotW) / (points.length - 1);
    const yPos = val => pad.top + plotH - ((val - yMin) / yRange) * plotH;

    const svg = createHealthSvgNode(dynChartWrap, "svg", {
      class: "dh-chart-svg",
      viewBox: `0 0 ${svgW} ${svgH}`,
      preserveAspectRatio: "none"
    });

    ticks.forEach(tickVal => {
      const y = yPos(tickVal);
      createHealthSvgNode(svg, "line", {
        x1: pad.left, x2: svgW - pad.right, y1: y, y2: y,
        stroke: "var(--background-modifier-border)", "stroke-width": "1"
      });
      const lbl = createHealthSvgNode(svg, "text", {
        x: pad.left - 8, y: y + 4, "text-anchor": "end",
        fill: "var(--text-muted)", "font-size": "11"
      });
      lbl.textContent = fmt(tickVal, 0, meta.digits);
    });

    if (selectedMetric === "calories" && activeCalorieGoal !== null && activeCalorieGoal >= yMin && activeCalorieGoal <= yMax) {
      const goalY = yPos(activeCalorieGoal);
      createHealthSvgNode(svg, "line", {
        x1: pad.left, x2: svgW - pad.right, y1: goalY, y2: goalY,
        stroke: "#e5a158", "stroke-width": "1.3", "stroke-dasharray": "4 4", opacity: "0.8"
      });
    }
    if (selectedMetric === "water" && activeWaterGoal !== null && activeWaterGoal >= yMin && activeWaterGoal <= yMax) {
      const goalY = yPos(activeWaterGoal);
      createHealthSvgNode(svg, "line", {
        x1: pad.left, x2: svgW - pad.right, y1: goalY, y2: goalY,
        stroke: "#46b5d1", "stroke-width": "1.3", "stroke-dasharray": "4 4", opacity: "0.8"
      });
    }

    const spanDays = Math.max(
      1,
      Math.round(dv.date(points[points.length - 1].iso).diff(dv.date(points[0].iso), "days").days)
    );
    const labelCount = Math.min(points.length, 5);
    for (let t = 0; t < labelCount; t++) {
      const idx = labelCount === 1 ? 0 : Math.round((t * (points.length - 1)) / (labelCount - 1));
      const anchor = t === 0 ? "start" : t === labelCount - 1 ? "end" : "middle";
      const lbl = createHealthSvgNode(svg, "text", {
        x: xPos(idx), y: svgH - 6, "text-anchor": anchor,
        fill: "var(--text-muted)", "font-size": "11"
      });
      lbl.textContent = formatDynAxisDate(points[idx].iso, selectedPeriod, spanDays);
    }

    const mainCoords = points.map((p, i) => ({ x: xPos(i), y: yPos(p.value) }));
    const mainPathData = buildDynMonotoneCubicPath(mainCoords);
    const areaPathData = `${mainPathData} L ${mainCoords[mainCoords.length - 1].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} L ${mainCoords[0].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;

    const gradId = "dhDynGrad-" + Math.random().toString(36).slice(2, 7);
    const defs = createHealthSvgNode(svg, "defs");
    const grad = createHealthSvgNode(defs, "linearGradient", { id: gradId, x1: "0", y1: "0", x2: "0", y2: "1" });
    createHealthSvgNode(grad, "stop", { offset: "0%", "stop-color": meta.color, "stop-opacity": "0.22" });
    createHealthSvgNode(grad, "stop", { offset: "100%", "stop-color": meta.color, "stop-opacity": "0.0" });

    createHealthSvgNode(svg, "path", { d: areaPathData, fill: `url(#${gradId})` });
    createHealthSvgNode(svg, "path", {
      d: mainPathData, fill: "none", stroke: meta.color,
      "stroke-width": "2.6", "stroke-linecap": "round", "stroke-linejoin": "round"
    });

    mainCoords.forEach((pt, idx) => {
      const isLast = idx === mainCoords.length - 1;
      if (isLast) {
        createHealthSvgNode(svg, "circle", {
          cx: pt.x, cy: pt.y, r: "7.5",
          fill: meta.color, opacity: "0.22", "pointer-events": "none"
        });
      }
      if (points.length <= 45 || isLast) {
        createHealthSvgNode(svg, "circle", {
          cx: pt.x, cy: pt.y, r: isLast ? "4.5" : "2.8",
          fill: isLast ? meta.color : "var(--background-primary)",
          stroke: meta.color,
          "stroke-width": isLast ? "2" : "1.6",
          "pointer-events": "none"
        });
      }
    });

    const guideLine = createHealthSvgNode(svg, "line", {
      x1: pad.left, x2: pad.left, y1: pad.top, y2: pad.top + plotH,
      class: "dh-chart-guide"
    });
    const activeDot = createHealthSvgNode(svg, "circle", {
      cx: mainCoords[0].x, cy: mainCoords[0].y, r: "6",
      fill: "var(--background-secondary)", stroke: meta.color, "stroke-width": "2.6",
      class: "dh-chart-active-dot"
    });

    const tooltip = dynChartWrap.createDiv({ cls: "dh-chart-tooltip" });
    const ttDate = tooltip.createSpan({ cls: "dh-chart-tooltip-date" });
    const ttVal = tooltip.createSpan({ cls: "dh-chart-tooltip-val" });

    const showDynPoint = (idx) => {
      const pt = points[idx];
      const c = mainCoords[idx];
      if (!pt || !c) return;
      guideLine.setAttribute("x1", String(c.x));
      guideLine.setAttribute("x2", String(c.x));
      guideLine.style.opacity = "1";

      activeDot.setAttribute("cx", String(c.x));
      activeDot.setAttribute("cy", String(c.y));
      activeDot.style.opacity = "1";

      ttDate.textContent = dv.date(pt.iso).toFormat("dd.MM.yyyy");
      ttVal.textContent = `${fmt(pt.value, 0, meta.digits)} ${meta.unit}`;

      const clampedX = Math.max(54, Math.min(svgW - 54, c.x));
      tooltip.style.left = `${clampedX}px`;
      tooltip.style.top = `${Math.max(36, c.y)}px`;
      tooltip.classList.add("is-visible");
    };

    const hideDynPoint = () => {
      guideLine.style.opacity = "0";
      activeDot.style.opacity = "0";
      tooltip.classList.remove("is-visible");
    };

    const handlePointer = (e) => {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const relX = ((e.clientX - rect.left) / rect.width) * svgW;
      let bestIdx = 0;
      let minDist = Infinity;
      for (let i = 0; i < mainCoords.length; i++) {
        const dist = Math.abs(mainCoords[i].x - relX);
        if (dist < minDist) {
          minDist = dist;
          bestIdx = i;
        }
      }
      showDynPoint(bestIdx);
    };

    svg.addEventListener("pointermove", handlePointer);
    svg.addEventListener("pointerdown", handlePointer);
    svg.addEventListener("pointerleave", hideDynPoint);
  };

  chartPanel.ontoggle = () => {
    persistDynState();
    if (chartPanel.open) renderDynamicPanel();
  };

  if (typeof ResizeObserver !== "undefined") {
    const dynRo = new ResizeObserver(() => {
      if (chartPanel.open && dynChartWrap.isConnected) renderDynamicPanel();
    });
    dynRo.observe(dynChartWrap);
  }

  renderDynamicPanel();

  // ========================================================
  // ОСТРОВ: ПАТТЕРНЫ ПИТАНИЯ (ИЗ СЕКЦИИ ## Питание И FRONTMATTER)
  // ========================================================
  const insightsLayout = root.createDiv({ cls: "dh-health-insights-layout" });
  const nutUiState = (() => {
    try {
      const raw = localStorage.getItem("dh-health-nut-patterns-v1");
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  })();

  let nutPeriod = [14, 30].includes(nutUiState.period) ? nutUiState.period : 14;
  const nutPanel = insightsLayout.createEl("details", {
    cls: "dh-dyn-panel dh-nut-patterns-panel",
    attr: { style: "--dh-block-accent: #69b5aa;" }
  });
  nutPanel.open = nutUiState.open === true;

  const persistNutState = () => {
    try {
      localStorage.setItem("dh-health-nut-patterns-v1", JSON.stringify({
        period: nutPeriod,
        open: nutPanel.open
      }));
    } catch {}
  };

  const nutSummary = nutPanel.createEl("summary", { cls: "dh-dyn-summary" });
  const nutTitleWrap = nutSummary.createDiv({ cls: "dh-dyn-summary-title" });
  nutTitleWrap.createSpan({ cls: "dh-dyn-chevron", text: "▶" });
  renderHealthIcon(nutTitleWrap, "utensils", "dh-icon dh-icon-title");
  nutTitleWrap.createSpan({ text: "Паттерны питания" });
  const nutSummaryMeta = nutSummary.createSpan({ cls: "dh-dyn-summary-meta" });

  const nutBody = nutPanel.createDiv({ cls: "dh-dyn-body" });

  // Загружаем базу качества продуктов и записи секций ## Питание и ## Вода за последние 30 дней
  const foodQualityMap = await loadFoodQualityMap();
  const mealsByDate = new Map();
  const fluidsByDate = new Map();
  for (let i = 0; i < 30; i++) {
    const iso = today.minus({ days: i }).toISODate();
    const page = byDate.get(iso);
    if (!page) continue;
    const tFile = app.vault.getAbstractFileByPath(page.file.path);
    if (!tFile) continue;
    try {
      const content = await app.vault.cachedRead(tFile);
      const parsedMeals = parseMealsFromDiaryContent(content);
      if (parsedMeals.length) mealsByDate.set(iso, parsedMeals);
      const parsedFluids = parseFluidsFromDiaryContent(content);
      if (parsedFluids.length) fluidsByDate.set(iso, parsedFluids);
    } catch {}
  }

  const resolveMealQuality = (m) => {
    const key = m.name.toLowerCase().replace(/\s+/g, " ").trim();
    if (foodQualityMap.has(key)) return foodQualityMap.get(key);
    const hasGrams = (m.unit === "г" || m.unit === "мл") && m.amount >= 10;
    const k100 = hasGrams ? (m.kcal / m.amount) * 100 : null;
    const p100 = hasGrams ? (m.p / m.amount) * 100 : null;
    const f100 = hasGrams ? (m.f / m.amount) * 100 : null;
    const c100 = hasGrams ? (m.c / m.amount) * 100 : null;
    return inferHealthFoodQuality(m.name, k100, p100, f100, c100);
  };

  const renderNutritionPatterns = () => {
    const mode = sharedCtx?.goalConfig?.mode || "maintain";
    const targets = resolveGoalTargets(mode, tdeeInfo, lastWeightForCtx, sharedCtx?.goalConfig);
    nutPanel.style.setProperty("--dh-block-accent", targets.accent);
    nutBody.replaceChildren();

    const topRow = nutBody.createDiv({ cls: "dh-seg-row" });
    const pGroup = topRow.createDiv({ cls: "dh-seg-group" });
    [14, 30].forEach(days => {
      const b = pGroup.createEl("button", {
        cls: "dh-seg-item" + (nutPeriod === days ? " is-active" : ""),
        text: `${days} дн.`,
        attr: { type: "button" }
      });
      b.onclick = () => {
        if (nutPeriod === days) return;
        nutPeriod = days;
        persistNutState();
        renderNutritionPatterns();
      };
    });

    const periodISOs = [];
    for (let i = 1; i <= nutPeriod; i++) {
      periodISOs.push(today.minus({ days: i }).toISODate());
    }

    const recentBedMins = [];
    for (let i = 1; i <= 30; i++) {
      const iso = today.minus({ days: i }).toISODate();
      if (bedtimes.has(iso)) {
        const bm = bedtimes.get(iso);
        recentBedMins.push(bm < 720 ? bm + 1440 : bm);
      }
    }
    const avgBedRaw = recentBedMins.length >= 3 ? average(recentBedMins) : null;
    const avgBedRounded = avgBedRaw !== null ? Math.round(avgBedRaw / 15) * 15 : null;
    const lateWaterCutoffMin = avgBedRounded !== null ? avgBedRounded - 90 : 22 * 60;

    const dayCals = [];
    const dayProts = [];
    const dayFats = [];
    const dayCarbs = [];
    const dayWaters = [];
    const daySodiums = [];
    const dayPotassiums = [];
    const daySugars = [];
    const wdCals = [], weCals = [];
    const wdProts = [], weProts = [];
    let wdMealKcal = 0, wdTreatKcal = 0, weMealKcal = 0, weTreatKcal = 0;

    const trainCals = [], restCals = [];
    const trainCarbs = [], restCarbs = [];
    const trainProts = [], restProts = [];
    const trainWaters = [], restWaters = [];

    let totalFluidVol = 0;
    let totalFluidWaterEq = 0;
    let pureWaterVol = 0;
    let timedWaterTotal = 0;
    let morningWater = 0;
    let lateWater = 0;
    let timedWaterDays = 0;

    const byFood = new Map();
    let totalMealKcal = 0;
    let totalMealProt = 0;
    let totalMealFat = 0;
    let totalMealNa = 0;
    let baseKcal = 0;
    let treatKcal = 0;
    let timedKcal = 0;
    let timedProt = 0;
    let timedNa = 0;
    let morningProt = 0;
    let eveningKcal = 0;
    let eveningTreatKcal = 0;
    let eveningNa = 0;
    let loggedMealDays = 0;
    let timedDays = 0;
    let timedNaDays = 0;
    let trackedMicroDays = 0;

    const getDayMicroTotals = (iso) => {
      const mList = mealsByDate.get(iso) || [];
      let mNa = 0, mK = 0, mSg = 0, hasMealMicro = false;
      for (const m of mList) {
        if (m.sodiumMg != null || m.potassiumMg != null || m.sugarG != null) {
          hasMealMicro = true;
          if (m.sodiumMg != null) mNa += m.sodiumMg;
          if (m.potassiumMg != null) mK += m.potassiumMg;
          if (m.sugarG != null) mSg += m.sugarG;
        }
      }
      const naVal = sodium.has(iso) ? sodium.get(iso) : (hasMealMicro ? Math.round(mNa) : null);
      const kVal = potassium.has(iso) ? potassium.get(iso) : (hasMealMicro ? Math.round(mK) : null);
      const sgVal = sugar.has(iso) ? sugar.get(iso) : (hasMealMicro ? Math.round(mSg * 10) / 10 : null);
      const hasAny = naVal != null || kVal != null || sgVal != null;
      return { naVal, kVal, sgVal, hasAny };
    };

    for (const iso of periodISOs) {
      const wd = dv.date(iso)?.weekday ?? 1;
      const isWeekend = wd >= 6;
      const isWorkout = workoutDays.has(iso);

      if (calories.has(iso)) {
        const v = calories.get(iso);
        dayCals.push({ iso, val: v });
        (isWeekend ? weCals : wdCals).push(v);
        (isWorkout ? trainCals : restCals).push(v);
      }
      if (proteins.has(iso)) {
        const v = proteins.get(iso);
        dayProts.push({ iso, val: v });
        (isWeekend ? weProts : wdProts).push(v);
        (isWorkout ? trainProts : restProts).push(v);
      }
      if (fats.has(iso)) dayFats.push({ iso, val: fats.get(iso) });
      if (carbs.has(iso)) {
        const v = carbs.get(iso);
        dayCarbs.push({ iso, val: v });
        (isWorkout ? trainCarbs : restCarbs).push(v);
      }
      if (water.has(iso)) {
        const v = water.get(iso);
        dayWaters.push({ iso, val: v });
        (isWorkout ? trainWaters : restWaters).push(v);
      }

      const dayMicro = getDayMicroTotals(iso);
      if (dayMicro.hasAny) {
        trackedMicroDays += 1;
        if (dayMicro.naVal != null && dayMicro.naVal > 0) daySodiums.push(dayMicro.naVal);
        if (dayMicro.kVal != null && dayMicro.kVal > 0) dayPotassiums.push(dayMicro.kVal);
        daySugars.push(dayMicro.sgVal ?? 0);
      }

      const fList = fluidsByDate.get(iso) || [];
      const list = mealsByDate.get(iso) || [];
      let dayFluidHasTime = false;
      const trackFluid = (volumeMl, waterMl, isPureWater, minutes, hour) => {
        totalFluidVol += volumeMl;
        totalFluidWaterEq += waterMl;
        if (isPureWater) pureWaterVol += volumeMl;
        if (minutes !== null) {
          dayFluidHasTime = true;
          timedWaterTotal += waterMl;
          if (hour !== null && hour < 14) morningWater += waterMl;
          const normMin = minutes < 240 ? minutes + 1440 : minutes;
          if (normMin >= lateWaterCutoffMin) lateWater += waterMl;
        }
      };

      for (const fl of fList) {
        trackFluid(fl.volumeMl, fl.waterMl, fl.isPureWater, fl.minutes, fl.hour);
      }
      for (const m of list) {
        if (m.waterMl && m.waterMl > 0) {
          const vol = m.unit === "мл" && m.amount > 0 ? Math.round(m.amount) : m.waterMl;
          const isPure = /^вода\b/i.test(m.name) || m.waterMl >= vol * 0.99;
          trackFluid(vol, m.waterMl, isPure, m.minutes, m.hour);
        }
      }
      if (dayFluidHasTime) timedWaterDays += 1;

      if (!list.length) continue;
      let dayHasCaloricMeal = false;
      let dayHasTime = false;
      let dayHasTimedNa = false;
      const seenToday = new Set();

      for (const m of list) {
        if (m.sodiumMg != null && m.sodiumMg > 0) {
          totalMealNa += m.sodiumMg;
          if (m.hour !== null) {
            dayHasTimedNa = true;
            timedNa += m.sodiumMg;
            if (m.hour >= eveningCutoffHour) eveningNa += m.sodiumMg;
          }
        }

        const isPureFluidOnly =
          m.kcal === 0 &&
          m.waterMl != null &&
          m.waterMl > 0 &&
          !(m.sodiumMg > 0) &&
          !(m.sugarG > 0);
        if (isPureFluidOnly) continue;

        if (m.kcal > 0) dayHasCaloricMeal = true;
        const quality = resolveMealQuality(m);
        totalMealKcal += m.kcal;
        totalMealProt += m.p;
        totalMealFat += m.f;
        if (quality === "treat") {
          treatKcal += m.kcal;
          if (isWeekend) weTreatKcal += m.kcal;
          else wdTreatKcal += m.kcal;
        } else {
          baseKcal += m.kcal;
        }
        if (isWeekend) weMealKcal += m.kcal;
        else wdMealKcal += m.kcal;

        if (m.hour !== null && m.kcal > 0) {
          dayHasTime = true;
          timedKcal += m.kcal;
          timedProt += m.p;
          if (m.hour < 14) morningProt += m.p;
          if (m.hour >= 20) {
            eveningKcal += m.kcal;
            if (quality === "treat") eveningTreatKcal += m.kcal;
          }
        }

        const normKey = m.name.toLowerCase().replace(/\s+/g, " ").trim();
        let agg = byFood.get(normKey);
        if (!agg) {
          agg = {
            name: m.name,
            quality,
            kcal: 0,
            p: 0,
            f: 0,
            c: 0,
            na: 0,
            k: 0,
            sugar: 0,
            grams: 0,
            gramKcal: 0,
            count: 0,
            days: 0
          };
          byFood.set(normKey, agg);
        }
        agg.kcal += m.kcal;
        agg.p += m.p;
        agg.f += m.f;
        agg.c += m.c;
        if (m.sodiumMg != null) agg.na += m.sodiumMg;
        if (m.potassiumMg != null) agg.k += m.potassiumMg;
        if (m.sugarG != null) agg.sugar += m.sugarG;
        agg.count += 1;
        if ((m.unit === "г" || m.unit === "мл") && m.amount > 0) {
          agg.grams += m.amount;
          agg.gramKcal += m.kcal;
        }
        if (!seenToday.has(normKey)) {
          seenToday.add(normKey);
          agg.days += 1;
        }
      }
      if (dayHasCaloricMeal) loggedMealDays += 1;
      if (dayHasTime) timedDays += 1;
      if (dayHasTimedNa) timedNaDays += 1;
    }

    // Если за прошлые дни электролитов ещё не было, но сегодня уже есть — показываем срез за сегодня
    let microScopeLabel = trackedMicroDays > 0 ? `${trackedMicroDays} дн.` : "";
    if (trackedMicroDays === 0) {
      const todayMicro = getDayMicroTotals(todayISO);
      if (todayMicro.hasAny) {
        trackedMicroDays = 1;
        microScopeLabel = "сегодня";
        if (todayMicro.naVal != null && todayMicro.naVal > 0) daySodiums.push(todayMicro.naVal);
        if (todayMicro.kVal != null && todayMicro.kVal > 0) dayPotassiums.push(todayMicro.kVal);
        daySugars.push(todayMicro.sgVal ?? 0);
      }
    }

    const avgCalP = average(dayCals.map(d => d.val));
    const avgProtP = average(dayProts.map(d => d.val));
    const avgFatP = average(dayFats.map(d => d.val));
    const avgCarbP = average(dayCarbs.map(d => d.val));
    const avgWaterP = average(dayWaters.map(d => d.val));
    const avgNaP = average(daySodiums);
    const avgKP = average(dayPotassiums);
    const avgSugarP = trackedMicroDays > 0 ? average(daySugars) : null;
    const kToNaRatio = avgNaP != null && avgNaP >= 300 && avgKP != null
      ? Math.round((avgKP / avgNaP) * 10) / 10
      : null;
    const eveningNaShare = timedNa > 0 ? Math.round((eveningNa / timedNa) * 100) : null;
    const waterGoalMl = targets.targetWaterMl || waterGoal || 2650;
    const pureWaterShare = totalFluidVol > 0 ? Math.round((pureWaterVol / totalFluidVol) * 100) : null;
    const lateWaterShare = timedWaterTotal > 0 ? Math.round((lateWater / timedWaterTotal) * 100) : null;
    const morningWaterShare = timedWaterTotal > 0 ? Math.round((morningWater / timedWaterTotal) * 100) : null;

    const protGoalG = targets.targetProteinG || 130;
    const baseShare = totalMealKcal > 0 ? Math.round((baseKcal / totalMealKcal) * 100) : null;
    const treatShare = baseShare !== null ? 100 - baseShare : null;
    const treatKcalPerDay = loggedMealDays > 0 ? Math.round(treatKcal / loggedMealDays) : 0;
    const eveningShare = timedKcal > 0 ? Math.round((eveningKcal / timedKcal) * 100) : null;
    const eveningTreatShare = eveningKcal > 0 ? Math.round((eveningTreatKcal / eveningKcal) * 100) : 0;
    const morningProtShare = timedProt > 0 ? Math.round((morningProt / timedProt) * 100) : null;

    const waterMetaPart = avgWaterP !== null ? ` · ${fmt(Math.round(avgWaterP / 100) / 10, 1, 1)} л` : "";
    nutSummaryMeta.textContent = baseShare !== null
      ? `${nutPeriod} дн. · база ${baseShare}%${waterMetaPart}`
      : avgCalP !== null
        ? `${nutPeriod} дн. · ${fmt(avgCalP, 0, 0)} ккал${waterMetaPart}`
        : avgWaterP !== null
          ? `${nutPeriod} дн. · вода ${fmt(avgWaterP, 0, 0)} мл`
          : `${nutPeriod} дн. · нет записей`;

    if (dayCals.length === 0 && loggedMealDays === 0 && dayWaters.length === 0) {
      nutBody.createDiv({
        cls: "dh-chart-empty",
        text: "За выбранный период нет записей питания и воды."
      });
      return;
    }

    // 1. Визуальные шкалы КБЖУ и воды (факт против цели режима)
    const macroGrid = nutBody.createDiv({ cls: "dh-macro-bars" });
    const addMacroBar = (name, val, target, targetLbl, cls, isWide = false) => {
      const tile = macroGrid.createDiv({ cls: "dh-macro-tile" + (isWide ? " is-wide" : "") });
      const head = tile.createDiv({ cls: "dh-macro-tile-head" });
      head.createSpan({ cls: "dh-macro-tile-name", text: name });
      const valSpan = head.createSpan({ cls: "dh-macro-tile-val" });
      valSpan.createSpan({ text: val != null ? fmt(val, 0, 0) : "—" });
      if (targetLbl) {
        valSpan.createSpan({ cls: "dh-macro-tile-target", text: ` / ${targetLbl}` });
      }
      const track = tile.createDiv({ cls: "dh-macro-track" });
      const pct = val != null && target ? Math.min(100, Math.max(4, Math.round((val / target) * 100))) : 0;
      const fill = track.createDiv({ cls: "dh-macro-fill" + (cls ? " " + cls : "") });
      fill.style.width = `${pct}%`;
    };

    const calCls = avgCalP && targets.targetKcal
      ? (mode === "cut" && avgCalP > targets.targetKcal + 90) || (mode === "bulk" && avgCalP < targets.targetKcal - 110)
        ? "is-warn"
        : Math.abs(avgCalP - targets.targetKcal) <= targets.targetKcal * 0.08
          ? "is-good"
          : ""
      : "";
    const protCls = avgProtP
      ? avgProtP >= protGoalG * 0.94 ? "is-good" : "is-warn"
      : "";
    const isFatOver = Boolean(targets.targetFatMaxG && avgFatP && avgFatP > targets.targetFatMaxG + 4);
    const fatCls = avgFatP && targets.targetFatMaxG
      ? avgFatP > targets.targetFatMaxG * 1.25 ? "is-bad" : isFatOver ? "is-warn" : "is-good"
      : "";
    const carbCls = avgCarbP && targets.targetCarbsG
      ? (mode === "cut" && avgCarbP > targets.targetCarbsG * 1.12) || (mode === "bulk" && avgCarbP < targets.targetCarbsG * 0.85)
        ? "is-warn"
        : "is-good"
      : "";

    addMacroBar("Калории", avgCalP, targets.targetKcal, targets.targetKcal ? fmt(targets.targetKcal, 0, 0) : "", calCls);
    addMacroBar("Белки", avgProtP, protGoalG, `≥${protGoalG} г`, protCls);
    addMacroBar("Жиры", avgFatP, targets.targetFatMaxG, targets.targetFatMaxG ? `≤${targets.targetFatMaxG} г` : "", fatCls);
    addMacroBar("Углеводы", avgCarbP, targets.targetCarbsG, targets.targetCarbsG ? `${targets.carbsPrefix}${targets.targetCarbsG} г` : "", carbCls);

    const waterCls = avgWaterP != null
      ? avgWaterP >= waterGoalMl * 0.9
        ? "is-good"
        : avgWaterP < waterGoalMl * 0.72
          ? "is-bad"
          : "is-warn"
      : "";
    const waterTileLabel = pureWaterShare !== null ? `Вода · чистая ${pureWaterShare}%` : "Вода";
    addMacroBar(waterTileLabel, avgWaterP, waterGoalMl, `≥${fmt(waterGoalMl, 0, 0)} мл`, waterCls, true);

    // 2. Полоска качества 80/20 (База против снеков)
    if (baseShare !== null) {
      const treatWarnLimit = mode === "cut" ? 15 : 20;
      const isTreatHigh = treatShare > treatWarnLimit;
      const qCard = nutBody.createDiv({ cls: "dh-qbar-card" });
      const qHead = qCard.createDiv({ cls: "dh-qbar-head" });
      qHead.createSpan({ cls: "dh-qbar-title", text: `База ${baseShare}%` });
      qHead.createSpan({
        cls: "dh-qbar-meta" + (isTreatHigh ? " is-warn" : ""),
        text: treatShare > 0
          ? `Снеки ${treatShare}% (~${treatKcalPerDay} ккал/д)`
          : "Без снеков"
      });
      const qTrack = qCard.createDiv({ cls: "dh-qbar-track" });
      const bFill = qTrack.createDiv({ cls: "dh-qbar-base" });
      bFill.style.width = `${baseShare}%`;
      const tFill = qTrack.createDiv({ cls: "dh-qbar-treat" });
      tFill.style.width = `${treatShare}%`;
    }

    // 2.5. Электролиты и добавленный сахар (из my-nutrition-tracker)
    if (trackedMicroDays > 0) {
      const microSection = nutBody.createDiv({ cls: "dh-ins-section" });
      const mh = microSection.createDiv({ cls: "dh-ins-section-head" });
      mh.createSpan({ cls: "dh-ins-section-title", text: "Электролиты и сахар" });

      const ratioCls = kToNaRatio == null
        ? ""
        : kToNaRatio >= 1.5
          ? " is-good"
          : kToNaRatio >= 1.0
            ? " is-warn"
            : " is-bad";
      const ratioPart = kToNaRatio != null ? `K/Na ${fmt(kToNaRatio, 1, 1)}` : "";
      const metaText = [ratioPart, microScopeLabel].filter(Boolean).join(" · ");
      mh.createSpan({
        cls: "dh-ins-section-meta" + ratioCls,
        text: metaText,
        attr: { title: "Соотношение калия к натрию (цель ≥ 1,5) · сахар — только добавленный" }
      });

      const microGrid = microSection.createDiv({ cls: "dh-micro-bars" });
      const addMicroTile = (name, val, target, targetLbl, cls, maxDigits = 0) => {
        const tile = microGrid.createDiv({ cls: "dh-macro-tile" });
        const head = tile.createDiv({ cls: "dh-macro-tile-head" });
        head.createSpan({ cls: "dh-macro-tile-name", text: name });
        const valSpan = head.createSpan({ cls: "dh-macro-tile-val" });
        valSpan.createSpan({ text: val != null ? fmt(val, 0, maxDigits) : "—" });
        valSpan.createSpan({ cls: "dh-macro-tile-target", text: ` / ${targetLbl}` });
        const track = tile.createDiv({ cls: "dh-macro-track" });
        const pct = val != null && target ? Math.min(100, val > 0 ? Math.max(4, Math.round((val / target) * 100)) : 0) : 0;
        const fill = track.createDiv({ cls: "dh-macro-fill" + (cls ? " " + cls : "") });
        fill.style.width = `${pct}%`;
      };

      const naCls = avgNaP == null
        ? ""
        : avgNaP > sodiumLimitMg
          ? "is-bad"
          : avgNaP >= sodiumLimitMg * 0.85
            ? "is-warn"
            : "is-good";
      const kCls = avgKP == null
        ? ""
        : avgKP >= potassiumGoalMg * 0.85
          ? "is-good"
          : avgKP >= potassiumGoalMg * 0.6
            ? "is-warn"
            : "is-bad";
      const sgCls = avgSugarP == null
        ? ""
        : avgSugarP > sugarLimitG
          ? "is-bad"
          : avgSugarP >= sugarLimitG * 0.8
            ? "is-warn"
            : "is-good";

      addMicroTile("Натрий", avgNaP, sodiumLimitMg, `≤${fmt(sodiumLimitMg, 0, 0)}`, naCls, 0);
      addMicroTile("Калий", avgKP, potassiumGoalMg, `≥${fmt(potassiumGoalMg, 0, 0)}`, kCls, 0);
      addMicroTile("Сахар", avgSugarP, sugarLimitG, `≤${sugarLimitG} г`, sgCls, 1);
    }

    // 3. Короткие однострочные сигналы (только скрытые паттерны, без дублирования шкал)
    const signals = [];

    if (morningProtShare !== null && morningProtShare < 25 && timedDays >= 4) {
      signals.push({
        kind: "warn",
        icon: "clock",
        text: `До 14:00 лишь ${morningProtShare}% белка (~${Math.round(morningProt / timedDays)} г)`
      });
    }

    if (eveningShare !== null && timedDays >= 4) {
      const avgEveKcal = Math.round(eveningKcal / timedDays);
      if (eveningTreatShare >= 30 && avgEveKcal >= 250) {
        signals.push({
          kind: "warn",
          icon: "moon",
          text: `После 20:00 — ${eveningShare}% ккал (${eveningTreatShare}% из снеков)`
        });
      } else if (eveningShare >= 38) {
        signals.push({
          kind: "info",
          icon: "moon",
          text: `После 20:00 — ${eveningShare}% ккал (~${avgEveKcal} ккал)`
        });
      }
    }

    if (wdCals.length >= 4 && weCals.length >= 2) {
      const wdCalAvg = average(wdCals), weCalAvg = average(weCals);
      const wdProtAvg = average(wdProts), weProtAvg = average(weProts);
      const wdTrPct = wdMealKcal > 0 ? Math.round((wdTreatKcal / wdMealKcal) * 100) : 0;
      const weTrPct = weMealKcal > 0 ? Math.round((weTreatKcal / weMealKcal) * 100) : 0;
      const calDiff = weCalAvg - wdCalAvg;

      if (Math.abs(calDiff) >= 220) {
        const sign = calDiff > 0 ? "+" : "−";
        signals.push({
          kind: "info",
          icon: "calendar",
          text: `Выходные ${sign}${fmt(Math.abs(calDiff), 0, 0)} ккал к будням` + (weTrPct > wdTrPct + 5 ? ` · снеки ${weTrPct}%` : "")
        });
      } else if (weTrPct - wdTrPct >= 10 && weMealKcal > 0) {
        signals.push({
          kind: "warn",
          icon: "calendar",
          text: `Снеки в выходные: ${weTrPct}% против ${wdTrPct}% в будни`
        });
      } else if (wdProtAvg && weProtAvg && wdProtAvg - weProtAvg >= 18) {
        signals.push({
          kind: "warn",
          icon: "calendar",
          text: `В выходные белок ниже на ${Math.round(wdProtAvg - weProtAvg)} г`
        });
      }
    }

    if (trainCals.length >= 2 && restCals.length >= 3) {
      const trCarbAvg = average(trainCarbs), reCarbAvg = average(restCarbs);
      const trProtAvg = average(trainProts), reProtAvg = average(restProts);
      if (trCarbAvg && reCarbAvg && reCarbAvg - trCarbAvg >= 25) {
        signals.push({
          kind: "info",
          icon: "dumbbell",
          text: `В дни тренировок −${Math.round(reCarbAvg - trCarbAvg)} г углеводов`
        });
      } else if (trProtAvg && reProtAvg && reProtAvg - trProtAvg >= 15) {
        signals.push({
          kind: "warn",
          icon: "dumbbell",
          text: `В дни тренировок белок ниже на ${Math.round(reProtAvg - trProtAvg)} г`
        });
      }
    }

    // Сигналы по воде (дефицит, тренировки, позднее питьё, доля чистой воды)
    const waterSignals = [];
    if (avgWaterP !== null && dayWaters.length >= 3 && avgWaterP < waterGoalMl * 0.88) {
      const gapMl = Math.round((waterGoalMl - avgWaterP) / 50) * 50;
      const glasses = Math.max(1, Math.round(gapMl / 250));
      waterSignals.push({
        kind: "warn",
        icon: "droplet",
        text: `Вода −${fmt(gapMl, 0, 0)} мл к цели · добавь ~${glasses} стак./д`
      });
    }
    if (lateWaterShare !== null && timedWaterDays >= 3 && lateWaterShare >= 28 && lateWater / timedWaterDays >= 350) {
      waterSignals.push({
        kind: "warn",
        icon: "moon",
        text: `После ${formatClockMinutes(lateWaterCutoffMin)} — ${lateWaterShare}% воды (~${Math.round(lateWater / timedWaterDays)} мл)`
      });
    }
    if (trainWaters.length >= 2 && restWaters.length >= 3) {
      const trW = average(trainWaters), reW = average(restWaters);
      if (trW !== null && reW !== null && trW < reW + 100 && trW < waterGoalMl + 250) {
        const diff = Math.round(reW - trW);
        waterSignals.push({
          kind: "info",
          icon: "dumbbell",
          text: diff >= 150
            ? `В дни тренировок воды −${fmt(diff, 0, 0)} мл — закладывай +500 мл`
            : `В дни тренировок воды без запаса (~${fmt(trW, 0, 0)} мл) — нужен +0,5 л`
        });
      }
    }
    if (pureWaterShare !== null && totalFluidVol >= 1500 && pureWaterShare < 50) {
      waterSignals.push({
        kind: "info",
        icon: "droplet",
        text: `Чистая вода лишь ${pureWaterShare}% жидкости (остальное напитки)`
      });
    } else if (morningWaterShare !== null && timedWaterDays >= 3 && morningWaterShare < 22) {
      waterSignals.push({
        kind: "info",
        icon: "clock",
        text: `До 14:00 лишь ${morningWaterShare}% воды — начинай со стакана утром`
      });
    }

    const microSignals = [];
    if (trackedMicroDays >= 2 || microScopeLabel === "сегодня") {
      if (avgNaP != null && avgNaP > sodiumLimitMg) {
        microSignals.push({
          kind: "warn",
          icon: "alert-triangle",
          text: `Натрий ~${fmt(avgNaP, 0, 0)} мг/д (лимит ${fmt(sodiumLimitMg, 0, 0)}) — усиливает задержку жидкости`
        });
      }
      if (kToNaRatio != null && kToNaRatio < 1.3 && avgNaP != null && avgNaP >= sodiumLimitMg * 0.55) {
        microSignals.push({
          kind: "warn",
          icon: "scale",
          text: `Баланс K/Na = ${fmt(kToNaRatio, 1, 1)} (цель ≥1,5) — добавляй калий (зелень, овощи, сухофрукты)`
        });
      }
      if (avgSugarP != null && avgSugarP > sugarLimitG) {
        microSignals.push({
          kind: "warn",
          icon: "flame",
          text: `Добавленный сахар ~${fmt(avgSugarP, 0, 1)} г/д (лимит ${sugarLimitG} г)`
        });
      }
      if (eveningNaShare != null && timedNaDays >= 2 && eveningNaShare >= 35 && eveningNa / timedNaDays >= 500) {
        microSignals.push({
          kind: "warn",
          icon: "moon",
          text: `После ${eveningCutoffHour}:00 — ${eveningNaShare}% натрия (~${Math.round(eveningNa / timedNaDays)} мг)`
        });
      }
    }

    const mergedSignals = [
      ...microSignals.slice(0, 2),
      ...signals.slice(0, 2),
      ...waterSignals.slice(0, 2)
    ].slice(0, 4);
    if (mergedSignals.length < 4) {
      const restPool = [...microSignals.slice(2), ...signals.slice(2), ...waterSignals.slice(2)];
      mergedSignals.push(...restPool.slice(0, 4 - mergedSignals.length));
    }

    if (mergedSignals.length > 0) {
      const sigWrap = nutBody.createDiv({ cls: "dh-sig-list" });
      mergedSignals.forEach(s => {
        const row = sigWrap.createDiv({ cls: `dh-sig-row is-${s.kind}` });
        renderHealthIcon(row, s.icon, "dh-icon dh-icon-sm");
        row.createSpan({ text: s.text });
      });
    }

    // 4. Виновники перекосов / снеки / опора белка
    const foods = [...byFood.values()].map(item => {
      const protPer100Kcal = item.kcal > 0 ? Math.round((item.p / item.kcal) * 1000) / 10 : 0;
      const protShare = totalMealProt > 0 ? Math.round((item.p / totalMealProt) * 100) : 0;
      const fatShare = totalMealFat > 0 ? Math.round((item.f / totalMealFat) * 100) : 0;
      const naShare = totalMealNa > 0 ? Math.round((item.na / totalMealNa) * 100) : 0;
      const avgKcalPerDay = loggedMealDays > 0 ? Math.round(item.kcal / loggedMealDays) : 0;
      const avgFatPerEatDay = item.days > 0 ? Math.round((item.f / item.days) * 10) / 10 : 0;
      const avgNaPerEatDay = item.days > 0 ? Math.round(item.na / item.days) : 0;
      return { ...item, protPer100Kcal, protShare, fatShare, naShare, avgKcalPerDay, avgFatPerEatDay, avgNaPerEatDay };
    });

    const renderFoodRow = (parent, item, subText, badgeText, badgeCls = "") => {
      const row = parent.createDiv({ cls: "dh-ins-row" });
      const main = row.createDiv({ cls: "dh-ins-row-main" });
      const nameWrap = main.createDiv({ cls: "dh-ins-name-wrap" });
      nameWrap.createSpan({ cls: "dh-ins-row-name", text: item.name });
      nameWrap.createSpan({
        cls: "dh-qtag " + (item.quality === "treat" ? "is-treat" : "is-base"),
        text: item.quality === "treat" ? "снек" : "база"
      });
      main.createDiv({ cls: "dh-ins-row-sub", text: subText });
      row.createSpan({ cls: "dh-ins-badge" + (badgeCls ? " " + badgeCls : ""), text: badgeText });
    };

    if (foods.length > 0) {
      const isNaHigh = avgNaP != null && avgNaP >= sodiumLimitMg * 0.9 && totalMealNa > 0;
      if (isNaHigh) {
        const naSection = nutBody.createDiv({ cls: "dh-ins-section" });
        const nh = naSection.createDiv({ cls: "dh-ins-section-head" });
        nh.createSpan({ cls: "dh-ins-section-title", text: "Откуда лишний натрий" });
        nh.createSpan({ cls: "dh-ins-section-meta", text: `топ-3 · ${fmt(avgNaP, 0, 0)} / ≤${fmt(sodiumLimitMg, 0, 0)} мг` });
        const nList = naSection.createDiv({ cls: "dh-ins-list" });
        [...foods].filter(f => f.na > 0).sort((a, b) => b.na - a.na).slice(0, 3).forEach(item => {
          renderFoodRow(
            nList,
            item,
            `${item.days} дн. · ~${fmt(item.avgNaPerEatDay, 0, 0)} мг/д`,
            `${item.naShare}%`,
            "is-warn"
          );
        });
      }

      if (isFatOver) {
        const fatSection = nutBody.createDiv({ cls: "dh-ins-section" });
        const fh = fatSection.createDiv({ cls: "dh-ins-section-head" });
        fh.createSpan({ cls: "dh-ins-section-title", text: "Откуда лишние жиры" });
        fh.createSpan({ cls: "dh-ins-section-meta", text: `топ-3 · ${fmt(avgFatP, 0, 0)} / ≤${targets.targetFatMaxG} г` });
        const fList = fatSection.createDiv({ cls: "dh-ins-list" });
        [...foods].filter(f => f.f > 0).sort((a, b) => b.f - a.f).slice(0, 3).forEach(item => {
          renderFoodRow(
            fList,
            item,
            `${item.days} дн. · ~${fmt(item.avgFatPerEatDay, 0, 1)} г/д`,
            `${item.fatShare}%`,
            item.quality === "treat" ? "is-warn" : ""
          );
        });
      }

      const treatFoods = foods.filter(f => f.quality === "treat").sort((a, b) => b.kcal - a.kcal);
      if (treatFoods.length > 0) {
        const trSection = nutBody.createDiv({ cls: "dh-ins-section" });
        const th = trSection.createDiv({ cls: "dh-ins-section-head" });
        th.createSpan({ cls: "dh-ins-section-title", text: "Снеки за период" });
        th.createSpan({ cls: "dh-ins-section-meta", text: `~${treatKcalPerDay} ккал/д` });
        const tList = trSection.createDiv({ cls: "dh-ins-list" });
        treatFoods.slice(0, 3).forEach(item => {
          renderFoodRow(
            tList,
            item,
            `${item.days} дн. · Ж ${Math.round(item.f)} г · У ${Math.round(item.c)} г`,
            `~${item.avgKcalPerDay} ккал/д`,
            "is-warn"
          );
        });
      } else if (!isFatOver) {
        const prSection = nutBody.createDiv({ cls: "dh-ins-section" });
        const ph = prSection.createDiv({ cls: "dh-ins-section-head" });
        ph.createSpan({ cls: "dh-ins-section-title", text: "Опора белка" });
        ph.createSpan({ cls: "dh-ins-section-meta", text: "топ-3" });
        const pList = prSection.createDiv({ cls: "dh-ins-list" });
        [...foods].filter(f => f.p > 0).sort((a, b) => b.p - a.p).slice(0, 3).forEach(item => {
          renderFoodRow(
            pList,
            item,
            `${item.days} дн. · ${item.protPer100Kcal} г / 100 ккал`,
            `${item.protShare}%`,
            item.protPer100Kcal >= 10 ? "is-good" : ""
          );
        });
      }
    }

    // 5. База дня (4 коротких правила с привязкой к среднему отбою, весу, воде и режиму)
    const waterLiters = Math.round((waterGoalMl / 1000) * 10) / 10;
    const avgWaterLiters = avgWaterP !== null ? Math.round((avgWaterP / 1000) * 10) / 10 : null;
    const waterCutoffStr = formatClockMinutes(lateWaterCutoffMin);
    const waterRuleVal = avgWaterLiters !== null && avgWaterP < waterGoalMl * 0.9
      ? `${fmt(avgWaterLiters, 1, 1)} → ${fmt(waterLiters, 1, 1)} л`
      : `~${fmt(waterLiters, 1, 1)} л/день`;
    const waterRuleSub = avgWaterP !== null && avgWaterP < waterGoalMl * 0.9
      ? `+${fmt(Math.round((waterGoalMl - avgWaterP) / 50) * 50, 0, 0)} мл · сбавить с ${waterCutoffStr}`
      : avgBedRounded !== null
        ? `сбавить с ${waterCutoffStr}`
        : "меньше за 1,5 ч до сна";
    const protPerMeal = Math.round(protGoalG / 4);

    const rulesSection = nutBody.createDiv({ cls: "dh-ins-section" });
    const rh = rulesSection.createDiv({ cls: "dh-ins-section-head" });
    rh.createSpan({ cls: "dh-ins-section-title", text: "База дня" });
    rh.createSpan({
      cls: "dh-ins-section-meta",
      text: avgBedRounded !== null ? `отбой ~${formatClockMinutes(avgBedRounded)}` : HEALTH_GOAL_META[mode]?.label || ""
    });

    const rulesGrid = rulesSection.createDiv({ cls: "dh-rules-grid" });
    const modeRule = mode === "cut"
      ? { icon: "salad", title: "Сытость", val: "Овощи + белок", sub: "в каждый основной приём" }
      : mode === "bulk"
        ? { icon: "zap", title: "Вокруг трен.", val: "Углеводы ±1,5 ч", sub: "до и после нагрузки" }
        : { icon: "clock", title: "Ритм", val: "Интервал 3–4 ч", sub: "без хаотичных перекусов" };

    [
      {
        icon: "moon",
        title: "Ужин",
        val: avgBedRounded !== null ? `до ${formatClockMinutes(avgBedRounded - 180)}` : "за 2–3 ч до сна",
        sub: "без тяжёлой еды на ночь"
      },
      {
        icon: "droplet",
        title: "Вода",
        val: waterRuleVal,
        sub: waterRuleSub
      },
      {
        icon: "beef",
        title: "Белок",
        val: `~${protPerMeal} г × 4`,
        sub: "ровно в течение дня"
      },
      modeRule
    ].forEach(r => {
      const card = rulesGrid.createDiv({ cls: "dh-rule-card" });
      const head = card.createDiv({ cls: "dh-rule-head" });
      renderHealthIcon(head, r.icon, "dh-icon dh-icon-sm");
      head.createSpan({ text: r.title });
      card.createDiv({ cls: "dh-rule-val", text: r.val });
      card.createDiv({ cls: "dh-rule-sub", text: r.sub });
    });
  };

  const updateNutritionDigest14 = () => {
    if (!sharedCtx) return;
    const mode = sharedCtx?.goalConfig?.mode || "maintain";
    const targets = resolveGoalTargets(mode, tdeeInfo, lastWeightForCtx, sharedCtx?.goalConfig);
    const cals14 = [], prots14 = [], fats14 = [], carbs14 = [], waters14 = [];
    const wdC = [], weC = [], trCarb = [], reCarb = [];
    let baseK = 0, treatK = 0, mealDays = 0;

    for (let i = 1; i <= 14; i++) {
      const iso = today.minus({ days: i }).toISODate();
      const isWe = (dv.date(iso)?.weekday ?? 1) >= 6;
      const isWo = workoutDays.has(iso);
      if (calories.has(iso)) {
        const v = calories.get(iso);
        cals14.push(v);
        (isWe ? weC : wdC).push(v);
      }
      if (proteins.has(iso)) prots14.push(proteins.get(iso));
      if (fats.has(iso)) fats14.push(fats.get(iso));
      if (carbs.has(iso)) {
        const v = carbs.get(iso);
        carbs14.push(v);
        (isWo ? trCarb : reCarb).push(v);
      }
      if (water.has(iso)) waters14.push(water.get(iso));
      const mList = mealsByDate.get(iso);
      if (mList && mList.length) {
        let hasCal = false;
        for (const m of mList) {
          if (m.kcal > 0) {
            hasCal = true;
            if (resolveMealQuality(m) === "treat") treatK += m.kcal;
            else baseK += m.kcal;
          }
        }
        if (hasCal) mealDays += 1;
      }
    }

    const totalK = baseK + treatK;
    sharedCtx.nutritionDigest14 = {
      mode,
      daysCals: cals14.length,
      avgKcal: cals14.length ? Math.round(average(cals14)) : null,
      targetKcal: targets.targetKcal,
      avgProt: prots14.length ? Math.round(average(prots14)) : null,
      targetProt: targets.targetProteinG,
      avgFat: fats14.length ? Math.round(average(fats14)) : null,
      targetFatMax: targets.targetFatMaxG,
      avgCarb: carbs14.length ? Math.round(average(carbs14)) : null,
      targetCarb: targets.targetCarbsG,
      avgWater: waters14.length ? Math.round(average(waters14)) : null,
      waterGoal: targets.targetWaterMl || waterGoal || 2650,
      baseShare: totalK > 0 ? Math.round((baseK / totalK) * 100) : null,
      treatKcalPerDay: mealDays > 0 ? Math.round(treatK / mealDays) : null,
      weekendCalDiff: wdC.length >= 3 && weC.length >= 2 ? Math.round(average(weC) - average(wdC)) : null,
      workoutCarbDiff: trCarb.length >= 2 && reCarb.length >= 3 ? Math.round(average(trCarb) - average(reCarb)) : null
    };
  };

  nutPanel.ontoggle = () => persistNutState();
  renderNutritionPatterns();
  updateNutritionDigest14();

  sharedCtx?.onGoalChange(() => {
    renderGoalBar();
    if (chartPanel.open && (selectedMetric === "calories" || selectedMetric === "water")) {
      renderDynamicPanel();
    }
    renderNutritionPatterns();
    updateNutritionDigest14();
  });

  if (problems.length) {
    const box = root.createEl("details", { cls: "dh-details", attr: { style: "margin-top: 10px;" } });
    box.createEl("summary", { text: "Ошибки в записях · " + problems.length });
    dv.api.table(["Заметка", "Проблема"], problems, box, dv.component, dv.currentFilePath);
  }
}

// ========================================================
// МОДУЛЬ 2: ВИТРИНА ТРЕНИРОВОК (MY-WORKOUT-COMPANION + РЕКОРДЫ И ИСТОРИЯ)
// ========================================================
async function renderWorkoutsHub(sharedCtx) {
  const KNOWLEDGE_FOLDER = "Знания";
  const SOURCE = '"' + KNOWLEDGE_FOLDER + '"';
  const HISTORY_LIMIT = 20;
  const MIN_VALID_DATE_ISO = "2000-01-01";

  const BASE_EXERCISES = [
    { name: "Выходы силой", unit: "повт.", field: "повторы" },
    { name: "Подтягивания", unit: "повт.", field: "повторы" },
    { name: "Высокие подтягивания", unit: "повт.", field: "повторы" },
    { name: "Брусья", unit: "повт.", field: "повторы" },
    { name: "Брусья на кольцах", unit: "повт.", field: "повторы" },
    { name: "Жим на брусьях", unit: "повт.", field: "повторы" },
    { name: "Жим на кольцах", unit: "повт.", field: "повторы" },
    { name: "Подтягивания на кольцах", unit: "повт.", field: "повторы" },
    { name: "Подводящие к выходу на кольцах", unit: "повт.", field: "повторы" },
    { name: "Отжимания на кольцах", unit: "повт.", field: "повторы" },
    { name: "Отжимания от пола", unit: "повт.", field: "повторы" },
    { name: "Приседания", unit: "повт.", field: "повторы" },
    { name: "Выпады", unit: "повт.", field: "повторы" },
    { name: "Подъёмы на носки", unit: "повт.", field: "повторы" },
    { name: "Вис на турнике", unit: "с", field: "секунды" },
    { name: "Передний вис", unit: "с", field: "секунды" },
    { name: "Уголок на турнике", unit: "с", field: "секунды" },
    { name: "Уголок на паралетсах", unit: "с", field: "секунды" }
  ];

  const SET_LINE_REGEX = /-\s*\(упражнение::\s*([^)]+)\)\s*\((повторы|секунды)::\s*(\d+(?:[.,]\d+)?)\)\s*(?:\(доп_вес_кг::\s*([^)]*)\)\s*)?(?:\(вариант::\s*([^)]*)\))?/;

  const notify = msg => { try { new Notice(msg); } catch { console.log(msg); } };
  const text = v => typeof v === "string" ? v.trim() : "";
  const empty = v => v == null || (typeof v === "string" && v.trim() === "");

  function openWorkoutCompanion(options = {}) {
    const plugin = getWorkoutPlugin();
    if (!plugin || typeof plugin.openWorkout !== "function") {
      notify("Включи плагин «Тренировки и таймер» (my-workout-companion) в настройках Obsidian.");
      return;
    }
    try {
      plugin.openWorkout(options);
    } catch (err) {
      notify("Не удалось открыть тренировку: " + (err instanceof Error ? err.message : String(err)));
    }
  }

  const catalogList = [...BASE_EXERCISES];
  const catalog = new Map(catalogList.map(e => [e.name, e]));
  const pluginCatalog = getWorkoutPlugin()?.programStore?.getCatalog?.() || [];
  for (const item of pluginCatalog) {
    if (item && item.name && !catalog.has(item.name)) {
      const entry = {
        name: item.name,
        unit: item.unit === "с" || item.field === "секунды" ? "с" : "повт.",
        field: item.field === "секунды" ? "секунды" : "повторы"
      };
      catalogList.push(entry);
      catalog.set(entry.name, entry);
    }
  }

  const order = name => {
    const idx = catalogList.findIndex(e => e.name === name);
    return idx === -1 ? 999 : idx;
  };

  function number(v) {
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v !== "string") return null;
    const s = v.trim().replace(/^\+/, "").replace(/\s*кг$/i, "").replace(",", ".");
    if (!s) return null;
    const num = Number(s);
    return Number.isFinite(num) ? num : null;
  }

  const sum = a => a.reduce((x, y) => x + y, 0);
  const average = values => values.length ? values.reduce((sumValue, item) => sumValue + item, 0) / values.length : null;
  const r2 = v => Math.round(v * 100) / 100;
  const fmt = v => v == null ? "—" : r2(v).toLocaleString("ru-RU");

  /**
   * Единая функция нормализации варианта упражнения и нагрузки для «Рекордов» и «Истории подходов».
   * Различает:
   * - loadType === "bw" (свой вес, доп_вес_кг === 0)
   * - loadType === "weighted" (доп. вес > 0, нормализован через r2)
   * - loadType === "unspec" (пустое значение / вес не указан, не приравнивается к 0)
   */
  function buildExerciseVariantSpec(rawName, rawVariant, rawWeight) {
    const cleanName = text(rawName);
    if (!cleanName) return null;
    const cleanVariant = text(rawVariant) || "Основной";

    let loadType = "unspec";
    let weightVal = null;

    if (!empty(rawWeight)) {
      const parsedW = number(rawWeight);
      if (parsedW === null || parsedW < 0) return null;
      const normW = r2(parsedW);
      if (normW === 0) {
        loadType = "bw";
        weightVal = 0;
      } else {
        loadType = "weighted";
        weightVal = normW;
      }
    }

    const weightToken = loadType === "weighted" ? String(weightVal) : loadType;
    const key = `${cleanName}|${cleanVariant}|${loadType}|${weightToken}`;
    const loadSortOrder = loadType === "bw" ? 0 : loadType === "weighted" ? 1 : 2;

    return {
      key,
      name: cleanName,
      variant: cleanVariant,
      loadType,
      weight: weightVal,
      loadSortOrder
    };
  }

  function asDate(v) {
    if (empty(v)) return null;
    try { const d = dv.date(v); return d && d.isValid ? d.startOf("day") : null; } catch { return null; }
  }

  function toISODateString(v) {
    if (empty(v)) return null;
    const d = asDate(v);
    if (d) return d.toISODate();
    const m = moment(String(v).trim(), ["YYYY-MM-DD", moment.ISO_8601], true);
    return m.isValid() ? m.format("YYYY-MM-DD") : null;
  }

  function isValidTimeStr(v) {
    if (typeof v !== "string" || v.length !== 5 || v[2] !== ":") return false;
    const hh = Number(v.slice(0, 2));
    const mm = Number(v.slice(3, 5));
    return Number.isInteger(hh) && hh >= 0 && hh <= 23 && Number.isInteger(mm) && mm >= 0 && mm <= 59;
  }

  function renderLoadBadge(container, loadType, w) {
    if (loadType === "bw") {
      container.createSpan({ cls: "dh-wh-load-badge is-bw", text: "Свой вес" });
    } else if (loadType === "weighted" && w != null) {
      container.createSpan({ cls: "dh-wh-load-badge is-weighted", text: "+" + fmt(w) + " кг" });
    } else {
      container.createSpan({ cls: "dh-wh-load-badge is-unspec", text: "Не указано" });
    }
  }

function formatLoadTextForSummary(loadType, w) {
    if (loadType === "bw") return "(свой вес)";
    if (loadType === "weighted" && w != null) return "(+" + fmt(w) + " кг)";
    return "(вес не указан)";
  }

  const UI_STORAGE_KEY = "dh_workout_hub_ui_v2";
  function readJsonStorage(key, fallback) {
    try {
      const raw = window.localStorage?.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
    } catch {
      return { ...fallback };
    }
  }
  function writeJsonStorage(key, value) {
    try { window.localStorage?.setItem(key, JSON.stringify(value)); } catch {}
  }

  if (!window.__dhWorkoutHubUi) {
    window.__dhWorkoutHubUi = readJsonStorage(UI_STORAGE_KEY, {
      openHistoryKeys: []
    });
  }
  const hubUi = window.__dhWorkoutHubUi;
  function saveHubUi(patch) {
    Object.assign(hubUi, patch);
    writeJsonStorage(UI_STORAGE_KEY, hubUi);
  }

  function parseSetsFromContent(content) {
    const sets = [];
    if (!content) return sets;
    content.split(/\r?\n/).forEach(line => {
      const m = line.match(SET_LINE_REGEX);
      if (!m) return;
      const name = text(m[1]);
      const field = text(m[2]) === "секунды" ? "секунды" : "повторы";
      const val = number(m[3]);
      if (!name || val === null || val <= 0) return;

      const spec = buildExerciseVariantSpec(name, m[5], m[4]);
      if (!spec) return;

      sets.push({
        key: spec.key,
        name: spec.name,
        variant: spec.variant,
        loadType: spec.loadType,
        weight: spec.weight,
        loadSortOrder: spec.loadSortOrder,
        field,
        reps: val
      });
    });
    return sets;
  }

  ensureHealthStyles();
  const today = dv.date("today").startOf("day");
  const todayISO = today.toISODate();
  const minValidDate = dv.date(MIN_VALID_DATE_ISO).startOf("day");
  const root = dv.container.createDiv({ cls: "dh dh-trainings-hub" });

  const todayDirectPath = KNOWLEDGE_FOLDER + "/Тренировка " + todayISO + ".md";
  let todayFile = app.vault.getAbstractFileByPath(todayDirectPath);
  if (!todayFile) {
    const foundPage = dv.pages(SOURCE).array().find(p => p.тип === "Тренировка" && toISODateString(p.дата) === todayISO);
    if (foundPage) todayFile = app.vault.getAbstractFileByPath(foundPage.file.path);
  }

  let todaySets = [];
  let todayTitle = "";
  let todayDurationMin = null;
  let todayDifficulty = null;
  if (todayFile) {
    const fm = app.metadataCache.getFileCache(todayFile)?.frontmatter || {};
    todayTitle = text(fm.название_тренировки) || todayFile.basename;
    todayDurationMin = number(fm.длительность_мин);
    todayDifficulty = number(fm.сложность_тренировки);
    try {
      const rawContent = await app.vault.read(todayFile);
      todaySets = parseSetsFromContent(rawContent);
    } catch {}
  }

  const launcherCard = root.createDiv({ cls: "dh-panel dh-wh-launcher" });
  const launcherTop = launcherCard.createDiv({ cls: "dh-wh-launcher-top" });
  const titleCol = launcherTop.createDiv({ cls: "dh-wh-title-col" });
  const headingRow = titleCol.createDiv({ cls: "dh-wh-heading-row" });

  const headingTitle = headingRow.createSpan({ cls: "dh-wh-heading-title" });
  renderHealthIcon(headingTitle, "dumbbell", "dh-icon dh-icon-title");
  headingTitle.createSpan({ text: "Тренировка сегодня" });

  if (todayFile) {
    const statusBadgeText = todayDurationMin
      ? "Завершена (" + todayDurationMin + " мин · " + todaySets.length + " подх.)"
      : "В процессе · подходов: " + todaySets.length;
    const noteLink = headingRow.createEl("a", {
      cls: "internal-link dh-wh-status-badge",
      text: statusBadgeText,
      attr: { href: todayFile.path }
    });
    noteLink.onclick = e => {
      e.preventDefault();
      app.workspace.openLinkText(todayFile.path, dv.currentFilePath, false);
    };
    titleCol.createDiv({ cls: "dh-wh-subtitle", text: todayTitle });
  } else {
    titleCol.createDiv({
      cls: "dh-wh-subtitle",
      text: "Сессия за сегодня (" + today.toFormat("dd.MM") + ") ещё не начата"
    });
  }

  const actionsCol = launcherTop.createDiv({ cls: "dh-wh-actions" });

  const activeTimer = getWorkoutPlugin()?.settings?.timer;
  if (activeTimer && activeTimer.endAt > Date.now()) {
    const remSec = Math.max(0, Math.ceil((activeTimer.endAt - Date.now()) / 1000));
    const mm = String(Math.floor(remSec / 60)).padStart(2, "0");
    const ss = String(remSec % 60).padStart(2, "0");
    const timerChip = actionsCol.createEl("button", {
      cls: "dh-wh-timer-chip",
      attr: { type: "button", title: "Открыть таймер отдыха в плагине" }
    });
    renderHealthIcon(timerChip, "timer", "dh-icon dh-icon-sm");
    timerChip.createSpan({ text: "Отдых " + mm + ":" + ss });
    timerChip.onclick = () => openWorkoutCompanion();
  }

  const openPluginBtn = actionsCol.createEl("button", {
    cls: "dh-btn mod-cta dh-wh-cta-btn",
    attr: { type: "button" }
  });
  if (!todayFile) renderHealthIcon(openPluginBtn, "plus", "dh-icon dh-icon-sm");
  openPluginBtn.createSpan({ text: todayFile ? "Открыть тренировку" : "Начать тренировку" });
  openPluginBtn.onclick = () => {
    openWorkoutCompanion(todayFile ? { sessionPath: todayFile.path } : {});
  };

  if (todaySets.length > 0) {
    const setsRow = launcherCard.createDiv({ cls: "dh-wh-sets-row" });
    todaySets.forEach((s, idx) => {
      const exMeta = catalog.get(s.name) || { unit: s.field === "секунды" ? "с" : "повт." };
      const loadSuffix = s.loadType === "weighted" && s.weight != null
        ? " (+" + fmt(s.weight) + " кг)"
        : s.loadType === "unspec"
          ? " (вес не указан)"
          : "";
      setsRow.createSpan({
        cls: "dh-wh-set-chip",
        text: (idx + 1) + ". " + s.name + ": " + fmt(s.reps) + " " + exMeta.unit + loadSuffix
      });
    });
  }

  const all = [];

  for (const p of dv.pages(SOURCE)) {
    if (p.тип !== "Тренировка") continue;
    const isTodayLoaded = Boolean(todayFile && p.file.path === todayFile.path);
    const d = asDate(p.дата) || asDate(p.file.name.replace(/^Тренировка\s+/i, ""));
    if (!d || d < minValidDate || d > today) continue;

    const start = text(p.начало);
    const durationVal = isTodayLoaded && todayDurationMin !== null ? todayDurationMin : number(p.длительность_мин);
    const difficultyVal = isTodayLoaded && todayDifficulty !== null ? todayDifficulty : number(p.сложность_тренировки);
    const groups = new Map();

    if (isTodayLoaded && todaySets.length > 0) {
      todaySets.forEach(s => {
        let e = catalog.get(s.name);
        if (!e) {
          e = { name: s.name, unit: s.field === "секунды" ? "с" : "повт.", field: s.field };
          catalogList.push(e);
          catalog.set(s.name, e);
        }
        if (!groups.has(s.key)) {
          groups.set(s.key, {
            key: s.key,
            name: s.name,
            variant: s.variant,
            loadType: s.loadType,
            weight: s.weight,
            loadSortOrder: s.loadSortOrder,
            unit: e.unit,
            values: [],
            path: p.file.path,
            link: p.file.link,
            date: d,
            start,
            title: todayTitle || text(p.название_тренировки) || p.file.name,
            duration: durationVal,
            difficulty: difficultyVal
          });
        }
        groups.get(s.key).values.push(s.reps);
      });
    } else {
      for (const s of Array.from(p.file.lists ?? []).sort((a, b) => a.line - b.line)) {
        if (empty(s.упражнение)) continue;
        if (empty(s.повторы) && empty(s.секунды)) continue;
        const name = text(s.упражнение);
        let e = catalog.get(name);
        if (!e) {
          const isSec = !empty(s.секунды);
          e = { name, unit: isSec ? "с" : "повт.", field: isSec ? "секунды" : "повторы" };
          catalogList.push(e);
          catalog.set(name, e);
        }
        const value = number(s[e.field]);
        if (value === null || value <= 0) continue;

        const spec = buildExerciseVariantSpec(name, s.вариант, s.доп_вес_кг);
        if (!spec) continue;

        if (!groups.has(spec.key)) {
          groups.set(spec.key, {
            key: spec.key,
            name: spec.name,
            variant: spec.variant,
            loadType: spec.loadType,
            weight: spec.weight,
            loadSortOrder: spec.loadSortOrder,
            unit: e.unit,
            values: [],
            path: p.file.path,
            link: p.file.link,
            date: d,
            start,
            title: text(p.название_тренировки) || p.file.name,
            duration: durationVal,
            difficulty: difficultyVal
          });
        }
        groups.get(spec.key).values.push(value);
      }
    }

    if (!groups.size) continue;

    for (const g of groups.values()) {
      g.best = Math.max(...g.values);
      g.total = r2(sum(g.values));
      g.timeKnown = isValidTimeStr(start);
      g.order = d ? d.toMillis() + (g.timeKnown ? (+start.slice(0, 2) * 60 + +start.slice(3)) * 60000 : 0) : -Infinity;
      all.push(g);
    }
  }

  if (todayFile && todaySets.length && !all.some(g => g.path === todayFile.path)) {
    const groups = new Map();
    todaySets.forEach(s => {
      let e = catalog.get(s.name);
      if (!e) {
        e = { name: s.name, unit: s.field === "секунды" ? "с" : "повт.", field: s.field };
        catalogList.push(e);
        catalog.set(s.name, e);
      }
      if (!groups.has(s.key)) {
        groups.set(s.key, {
          key: s.key,
          name: s.name,
          variant: s.variant,
          loadType: s.loadType,
          weight: s.weight,
          loadSortOrder: s.loadSortOrder,
          unit: e.unit,
          values: [],
          path: todayFile.path,
          date: today,
          start: "",
          title: todayTitle,
          duration: todayDurationMin,
          difficulty: todayDifficulty
        });
      }
      groups.get(s.key).values.push(s.reps);
    });
    for (const g of groups.values()) {
      g.best = Math.max(...g.values);
      g.total = r2(sum(g.values));
      g.timeKnown = false;
      g.order = today.toMillis() + 86399000;
      all.push(g);
    }
  }

const newest = (a, b) => b.order - a.order || a.path.localeCompare(b.path, "ru");

  const from = today.minus({ days: 29 });
  const recent = all.filter(g => g.date && g.date >= from && g.date <= today);
  const sessions = new Map(recent.map(g => [g.path, g]));
  const durations = [...sessions.values()].map(g => g.duration).filter(n => typeof n === "number" && n > 0);
  const periodRangeStr = from.toFormat("dd.MM") + "–" + today.toFormat("dd.MM");

const summarySection = root.createDiv({ cls: "dh-wh-summary-section" });
  const summaryHeader = summarySection.createDiv({ cls: "dh-wh-summary-head" });
  summaryHeader.createSpan({ cls: "dh-wh-summary-title", text: "Сводка тренировок" });
  summaryHeader.createSpan({
    cls: "dh-wh-summary-period",
    text: "Последние 30 дней (" + periodRangeStr + ")"
  });

  const stats = summarySection.createDiv({ cls: "dh-wh-stats-grid" });
  function card(label, value, badgeText) {
    const c = stats.createDiv({ cls: "dh-card dh-wh-stat-card" });
    c.createDiv({ cls: "dh-card-label", text: label });
    const valRow = c.createDiv({ cls: "dh-wh-stat-valrow" });
    valRow.createDiv({ cls: "dh-card-value dh-wh-num", text: value });
    if (badgeText) {
      valRow.createSpan({ cls: "dh-wh-stat-badge", text: badgeText });
    }
  }

  const weeklyFreq = sessions.size / (30 / 7);
  card(
    "Тренировки",
    String(sessions.size),
    sessions.size > 0 ? fmt(Math.round(weeklyFreq * 10) / 10) + " в неделю" : "нет сессий"
  );

  const avgDur = durations.length ? Math.round(sum(durations) / durations.length) : null;
  card(
    "Средняя тренировка",
    avgDur !== null ? avgDur + " мин" : "—",
    sessions.size > 0
      ? durations.length + " из " + sessions.size + " сессий"
      : "нет данных"
  );

  // Единая карта группировки по каноническому ключу `название|вариант|тип_нагрузки|вес_кг`
  const byVariant = new Map();
  for (const g of all) {
    if (!byVariant.has(g.key)) byVariant.set(g.key, []);
    byVariant.get(g.key).push(g);
  }

  const compareVariantGroups = (listA, listB) => {
    const a = listA[0];
    const b = listB[0];
    return (
      order(a.name) - order(b.name) ||
      a.name.localeCompare(b.name, "ru") ||
      a.variant.localeCompare(b.variant, "ru") ||
      a.loadSortOrder - b.loadSortOrder ||
      (a.weight ?? 0) - (b.weight ?? 0)
    );
  };

  const sortedVariantGroups = [...byVariant.values()].sort(compareVariantGroups);

function computeExNiceScale(minVal, maxVal, tickCount = 4) {
    let lo = Number.isFinite(minVal) ? minVal : 0;
    let hi = Number.isFinite(maxVal) ? maxVal : 10;
    if (lo === hi) {
      const pad = Math.max(Math.abs(hi) * 0.15, 2);
      lo = Math.max(0, lo - pad);
      hi = hi + pad;
    } else {
      const span = hi - lo;
      lo = Math.max(0, lo - span * 0.12);
      hi = hi + span * 0.12;
    }
    const rawStep = (hi - lo) / Math.max(1, tickCount - 1) || 1;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const residual = rawStep / mag;
    let step;
    if (residual <= 1) step = 1 * mag;
    else if (residual <= 2) step = 2 * mag;
    else if (residual <= 2.5) step = 2.5 * mag;
    else if (residual <= 5) step = 5 * mag;
    else step = 10 * mag;

    if (step < 1) step = 1;

    const niceMin = Math.max(0, Math.floor(lo / step) * step);
    const niceMax = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let v = niceMin; v <= niceMax + step * 0.001; v += step) {
      ticks.push(Math.round(v * 100) / 100);
    }
    return {
      yMin: ticks[0],
      yMax: ticks[ticks.length - 1] || ticks[0] + 1,
      ticks
    };
  }

  function buildExMonotoneCubicPath(pts) {
    if (!pts.length) return "";
    if (pts.length === 1) return `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    if (pts.length === 2) {
      return `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)},${pts[1].y.toFixed(1)}`;
    }
    const n = pts.length;
    const dx = [];
    const dy = [];
    const m = [];
    for (let i = 0; i < n - 1; i++) {
      dx[i] = pts[i + 1].x - pts[i].x;
      dy[i] = pts[i + 1].y - pts[i].y;
      m[i] = dx[i] !== 0 ? dy[i] / dx[i] : 0;
    }
    const t = new Array(n).fill(0);
    t[0] = m[0];
    t[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (m[i - 1] * m[i] <= 0) {
        t[i] = 0;
      } else {
        const w1 = 2 * dx[i] + dx[i - 1];
        const w2 = dx[i] + 2 * dx[i - 1];
        t[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]);
      }
    }
    let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) {
      const h = dx[i] / 3;
      const cp1x = pts[i].x + h;
      const cp1y = pts[i].y + t[i] * h;
      const cp2x = pts[i + 1].x - h;
      const cp2y = pts[i + 1].y - t[i + 1] * h;
      d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${pts[i + 1].x.toFixed(1)},${pts[i + 1].y.toFixed(1)}`;
    }
    return d;
  }

  function formatExAxisDate(d, periodDays, spanDays) {
    if (!d) return "";
    if (periodDays !== null && periodDays <= 90) return d.toFormat("dd.MM");
    if (spanDays > 500) return d.toFormat("MM.yy");
    return d.setLocale("ru").toFormat("LLL yy").replace(".", "");
  }

  function buildExerciseSeries(allItems) {
    const map = new Map();
    for (const item of allItems) {
      if (!item || !item.name || !item.date) continue;
      const key = `${item.name}|${item.variant || "Основной"}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: item.name,
          variant: item.variant || "Основной",
          unit: item.unit || "повт.",
          series: [],
          loadChoices: new Map()
        });
      }
      const bucket = map.get(key);
      const best = Number.isFinite(item.best) ? item.best : 0;
      const total = Number.isFinite(item.total) ? item.total : 0;
      const weightValue = Number.isFinite(item.weight) ? item.weight : null;
      const loadType = item.loadType || "unspec";

      let loadToken = "unspec";
      let loadLabel = "Вес не указан";
      let loadSort = 999;
      if (loadType === "bw") {
        loadToken = "bw";
        loadLabel = "Свой вес";
        loadSort = 0;
      } else if (loadType === "weighted" && weightValue != null) {
        loadToken = "w:" + String(weightValue);
        loadLabel = "+" + fmt(weightValue) + " кг";
        loadSort = 1 + weightValue;
      }

      if (!bucket.loadChoices.has(loadToken)) {
        bucket.loadChoices.set(loadToken, { token: loadToken, label: loadLabel, sort: loadSort });
      }

      bucket.series.push({
        date: item.date,
        dateISO: item.date.toISODate(),
        best,
        total,
        sets: Array.isArray(item.values) ? item.values.length : 0,
        loadType,
        weight: weightValue,
        loadToken,
        loadLabel,
        order: item.order
      });
    }

    return [...map.values()]
      .map(bucket => {
        const ordered = [...bucket.series].sort((a, b) => a.order - b.order);
        const loads = [...bucket.loadChoices.values()].sort((a, b) => a.sort - b.sort);
        return {
          ...bucket,
          ordered,
          loads,
          sessions: ordered.length
        };
      })
      .filter(bucket => bucket.ordered.length > 0)
      .sort((a, b) => (b.sessions - a.sessions) || a.name.localeCompare(b.name, "ru"));
  }

  const exerciseSeries = buildExerciseSeries(all);
  const analyticsLayout = dv.container.querySelector(".dh-health-analytics-layout") || root.createDiv({ cls: "dh-health-analytics-layout" });
  const progressState = (() => {
    try {
      const raw = localStorage.getItem("dh-health-exercise-progress-v1");
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  })();

  if (exerciseSeries.length) {
    const defaultKey = exerciseSeries[0].key;
    let selectedExerciseKey = exerciseSeries.some(item => item.key === progressState.exerciseKey) ? progressState.exerciseKey : defaultKey;
    let selectedMetric = ["best", "total", "average"].includes(progressState.metric) ? progressState.metric : "best";
    let selectedPeriod = [7, 30, 90, 365, null].includes(progressState.period) ? progressState.period : 90;
    let selectedLoad = typeof progressState.load === "string" ? progressState.load : "all";

    const progressPanel = analyticsLayout.createEl("details", {
      cls: "dh-ex-panel",
      attr: { style: "--dh-block-accent: #7e9ad9;" }
    });
    progressPanel.open = progressState.open === true;

    const persistProgressState = () => {
      try {
        localStorage.setItem("dh-health-exercise-progress-v1", JSON.stringify({
          exerciseKey: selectedExerciseKey,
          metric: selectedMetric,
          period: selectedPeriod,
          load: selectedLoad,
          open: progressPanel.open
        }));
      } catch {}
    };

    const progressSummary = progressPanel.createEl("summary", { cls: "dh-ex-summary" });
    const exSumTitle = progressSummary.createDiv({ cls: "dh-ex-summary-title" });
    exSumTitle.createSpan({ cls: "dh-ex-chevron", text: "▶" });
    renderHealthIcon(exSumTitle, "dumbbell", "dh-icon dh-icon-title");
    exSumTitle.createSpan({ text: "Упражнения" });
    const exSummaryMeta = progressSummary.createSpan({ cls: "dh-ex-summary-meta" });

    const progressBody = progressPanel.createDiv({ cls: "dh-ex-body" });

    // 1. Главное число + изменение за период
    const exHero = progressBody.createDiv({ cls: "dh-ex-hero" });
    const exHeroLeft = exHero.createDiv({ cls: "dh-ex-hero-left" });
    const exHeroValEl = exHeroLeft.createSpan({ cls: "dh-ex-hero-val", text: "—" });
    const exHeroUnitEl = exHeroLeft.createSpan({ cls: "dh-ex-hero-unit", text: "" });
    const exHeroDeltaEl = exHeroLeft.createSpan({ cls: "dh-ex-hero-delta", attr: { style: "display: none;" } });

    // 2. Упражнение и нагрузка в одну чистую строку
    const selectsRow = progressBody.createDiv({ cls: "dh-ex-selects-row" });
    const exerciseSelect = selectsRow.createEl("select", {
      cls: "dh-ex-select",
      attr: { "aria-label": "Упражнение" }
    });
    const loadSelect = selectsRow.createEl("select", {
      cls: "dh-ex-select",
      attr: { "aria-label": "Нагрузка" }
    });

    exerciseSeries.forEach(item => {
      const label = `${item.name}${item.variant !== "Основной" ? " · " + item.variant : ""}`;
      const option = exerciseSelect.createEl("option", { text: label, attr: { value: item.key } });
      option.selected = item.key === selectedExerciseKey;
    });

    const syncLoadOptions = (exercise) => {
      loadSelect.replaceChildren();
      const opts = [{ token: "all", label: "Все веса" }, ...exercise.loads];
      if (!opts.some(o => o.token === selectedLoad)) {
        selectedLoad = exercise.loads.length === 1 ? exercise.loads[0].token : "all";
      }
      opts.forEach(o => {
        const opt = loadSelect.createEl("option", { text: o.label, attr: { value: o.token } });
        opt.selected = o.token === selectedLoad;
      });
    };

    // 3. Метрика (Лучший / Сумма / Среднее) и период (7д / 30д / 90д / Год / Всё)
    const exSegRow = progressBody.createDiv({ cls: "dh-seg-row" });

    const exMetricBar = exSegRow.createDiv({ cls: "dh-seg-group" });
    const exMetricOptions = [
      { val: "best", label: "Лучший" },
      { val: "total", label: "Сумма" },
      { val: "average", label: "Среднее" }
    ];
    const exMetricBtns = [];
    exMetricOptions.forEach(m => {
      const btn = exMetricBar.createEl("button", {
        cls: "dh-seg-item" + (m.val === selectedMetric ? " is-active" : ""),
        text: m.label,
        attr: { type: "button" }
      });
      exMetricBtns.push({ btn, val: m.val });
      btn.onclick = () => {
        if (selectedMetric === m.val) return;
        selectedMetric = m.val;
        exMetricBtns.forEach(item => item.btn.classList.toggle("is-active", item.val === selectedMetric));
        persistProgressState();
        renderProgressBlock();
      };
    });

    const exPeriodBar = exSegRow.createDiv({ cls: "dh-seg-group" });
    const exPeriodOptions = [
      { val: 7, label: "7д" },
      { val: 30, label: "30д" },
      { val: 90, label: "90д" },
      { val: 365, label: "Год" },
      { val: null, label: "Всё" }
    ];
    const exPeriodBtns = [];
    exPeriodOptions.forEach(p => {
      const btn = exPeriodBar.createEl("button", {
        cls: "dh-seg-item" + (p.val === selectedPeriod ? " is-active" : ""),
        text: p.label,
        attr: { type: "button" }
      });
      exPeriodBtns.push({ btn, val: p.val });
      btn.onclick = () => {
        if (selectedPeriod === p.val) return;
        selectedPeriod = p.val;
        exPeriodBtns.forEach(item => item.btn.classList.toggle("is-active", item.val === selectedPeriod));
        persistProgressState();
        renderProgressBlock();
      };
    });

    // 4. Контейнер SVG-графика
    const exChartWrap = progressBody.createDiv({ cls: "dh-chart-box" });

    // 5. Компактная строка сводки под графиком
    const exFooter = progressBody.createDiv({ cls: "dh-chart-footer" });

    const renderProgressBlock = () => {
      const exercise = exerciseSeries.find(item => item.key === selectedExerciseKey) || exerciseSeries[0];
      syncLoadOptions(exercise);

      const filteredSeries = exercise.ordered.filter(item => {
        if (selectedLoad === "all") return true;
        return item.loadToken === selectedLoad;
      });

      const periodSeries = filteredSeries.filter(item => {
        if (selectedPeriod === null) return true;
        const endDate = today.startOf("day");
        const startDate = endDate.minus({ days: selectedPeriod - 1 });
        return item.date && item.date >= startDate && item.date <= endDate;
      });

      const metricValue = item => selectedMetric === "total"
        ? item.total
        : selectedMetric === "average"
          ? (item.sets ? r2(item.total / item.sets) : null)
          : item.best;

      // Если выбран режим «Все веса» и за один день было несколько весов, берём лучший результат дня, чтобы даты не дублировались
      const byDayMap = new Map();
      for (const item of periodSeries) {
        const val = metricValue(item);
        if (!Number.isFinite(val)) continue;
        const prev = byDayMap.get(item.dateISO);
        if (!prev || val > prev.value) {
          byDayMap.set(item.dateISO, { item, value: val });
        }
      }
      const dailyPoints = [...byDayMap.values()];

      const shortExName = exercise.name + (exercise.variant !== "Основной" ? ` (${exercise.variant})` : "");
      const periodText = selectedPeriod === null ? "всё" : `${selectedPeriod} дн.`;
      exSummaryMeta.textContent = `${shortExName} · ${periodText}`;

      const spanDays = dailyPoints.length >= 2
        ? Math.max(1, Math.round(dailyPoints[dailyPoints.length - 1].item.date.diff(dailyPoints[0].item.date, "days").days))
        : (selectedPeriod || 30);

      const chartData = dailyPoints.map(({ item, value }) => {
        const loadHint = item.loadType === "weighted" && item.weight != null
          ? ` · +${fmt(item.weight)} кг`
          : item.loadType === "bw"
            ? " · свой вес"
            : "";
        return {
          axisDate: formatExAxisDate(item.date, selectedPeriod, spanDays),
          value,
          tooltipDate: item.date.toFormat("dd.MM.yyyy") + loadHint,
          tooltipValue: `${fmt(value)} ${exercise.unit}`
        };
      });

      const currentVal = chartData.length ? chartData[chartData.length - 1].value : null;
      const firstVal = chartData.length > 1 ? chartData[0].value : null;
      const deltaVal = currentVal !== null && firstVal !== null ? r2(currentVal - firstVal) : null;

      const accentColor = deltaVal == null ? "#7e9ad9" : deltaVal > 0 ? "#4aab80" : deltaVal < 0 ? "#d85b57" : "#7e9ad9";
      progressPanel.style.setProperty("--dh-block-accent", accentColor);

      if (currentVal !== null) {
        exHeroValEl.textContent = fmt(currentVal);
        exHeroUnitEl.textContent = exercise.unit;
      } else {
        exHeroValEl.textContent = "—";
        exHeroUnitEl.textContent = "";
      }

      if (deltaVal !== null) {
        const sign = deltaVal > 0 ? "+" : deltaVal < 0 ? "−" : "";
        exHeroDeltaEl.textContent = `${sign}${fmt(Math.abs(deltaVal))} ${exercise.unit}`;
        exHeroDeltaEl.className = "dh-ex-hero-delta" + (deltaVal > 0 ? " is-up" : deltaVal < 0 ? " is-down" : "");
        exHeroDeltaEl.style.display = "inline-flex";
      } else {
        exHeroDeltaEl.style.display = "none";
      }

      exFooter.replaceChildren();
      const periodVals = chartData.map(d => d.value);
      const bestInPeriod = periodVals.length ? Math.max(...periodVals) : null;
      const avgInPeriod = periodVals.length ? average(periodVals) : null;

      [
        ["Макс.", bestInPeriod !== null ? `${fmt(bestInPeriod)} ${exercise.unit}` : "—"],
        ["Среднее", avgInPeriod !== null ? `${fmt(avgInPeriod)} ${exercise.unit}` : "—"],
        ["Тренировок", String(chartData.length)]
      ].forEach(([k, v]) => {
        const box = exFooter.createDiv({ cls: "dh-chart-stat" });
        box.createSpan({ cls: "dh-chart-stat-k", text: k });
        box.createSpan({ cls: "dh-chart-stat-v", text: v });
      });

      exChartWrap.replaceChildren();

      if (chartData.length < 2) {
        const emptyEl = exChartWrap.createDiv({ cls: "dh-chart-empty" });
        if (chartData.length === 1) {
          emptyEl.createSpan({
            text: `Записана 1 тренировка (${chartData[0].tooltipDate}: ${chartData[0].tooltipValue}).`,
            attr: { style: "font-weight: 600; color: var(--text-normal);" }
          });
          emptyEl.createSpan({
            text: "Выбери период «Всё» или «Все веса», чтобы построить график.",
            attr: { style: "font-size: 0.74rem; color: var(--text-faint);" }
          });
        } else {
          emptyEl.createSpan({ text: "За выбранный период тренировок нет." });
        }
        return;
      }

      const boxRect = exChartWrap.getBoundingClientRect();
      const svgW = Math.max(320, Math.round(boxRect.width || 560));
      const svgH = 220;
      const pad = { left: 42, right: 16, top: 16, bottom: 26 };
      const plotW = svgW - pad.left - pad.right;
      const plotH = svgH - pad.top - pad.bottom;

      const { yMin, yMax, ticks } = computeExNiceScale(Math.min(...periodVals), Math.max(...periodVals), 4);
      const yRange = yMax - yMin || 1;

      const xFor = idx => pad.left + (idx * plotW) / (chartData.length - 1);
      const yFor = val => pad.top + plotH - ((val - yMin) / yRange) * plotH;

      const svg = createHealthSvgNode(exChartWrap, "svg", {
        class: "dh-chart-svg",
        viewBox: `0 0 ${svgW} ${svgH}`,
        preserveAspectRatio: "none"
      });

      ticks.forEach(tickVal => {
        const y = yFor(tickVal);
        createHealthSvgNode(svg, "line", {
          x1: pad.left, x2: svgW - pad.right, y1: y, y2: y,
          stroke: "var(--background-modifier-border)", "stroke-width": "1"
        });
        const lbl = createHealthSvgNode(svg, "text", {
          x: pad.left - 8, y: y + 4, "text-anchor": "end",
          fill: "var(--text-muted)", "font-size": "11"
        });
        lbl.textContent = fmt(tickVal);
      });

      const xLabelCount = Math.min(chartData.length, 5);
      for (let t = 0; t < xLabelCount; t++) {
        const idx = xLabelCount === 1 ? 0 : Math.round((t * (chartData.length - 1)) / (xLabelCount - 1));
        const anchor = t === 0 ? "start" : t === xLabelCount - 1 ? "end" : "middle";
        const lbl = createHealthSvgNode(svg, "text", {
          x: xFor(idx), y: svgH - 6, "text-anchor": anchor,
          fill: "var(--text-muted)", "font-size": "11"
        });
        lbl.textContent = chartData[idx].axisDate;
      }

      const mainCoords = chartData.map((d, i) => ({ x: xFor(i), y: yFor(d.value) }));
      const mainPathD = buildExMonotoneCubicPath(mainCoords);
      const areaPathD = `${mainPathD} L ${mainCoords[mainCoords.length - 1].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} L ${mainCoords[0].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;

      const gradId = "dhExGrad-" + Math.random().toString(36).slice(2, 7);
      const defs = createHealthSvgNode(svg, "defs");
      const grad = createHealthSvgNode(defs, "linearGradient", { id: gradId, x1: "0", y1: "0", x2: "0", y2: "1" });
      createHealthSvgNode(grad, "stop", { offset: "0%", "stop-color": accentColor, "stop-opacity": "0.22" });
      createHealthSvgNode(grad, "stop", { offset: "100%", "stop-color": accentColor, "stop-opacity": "0.0" });

      createHealthSvgNode(svg, "path", { d: areaPathD, fill: `url(#${gradId})` });
      createHealthSvgNode(svg, "path", {
        d: mainPathD, fill: "none", stroke: accentColor,
        "stroke-width": "2.6", "stroke-linecap": "round", "stroke-linejoin": "round"
      });

      mainCoords.forEach((pt, idx) => {
        const isLast = idx === mainCoords.length - 1;
        if (isLast) {
          createHealthSvgNode(svg, "circle", {
            cx: pt.x, cy: pt.y, r: "7.5",
            fill: accentColor, opacity: "0.22", "pointer-events": "none"
          });
        }
        createHealthSvgNode(svg, "circle", {
          cx: pt.x, cy: pt.y, r: isLast ? "4.5" : "3",
          fill: isLast ? accentColor : "var(--background-primary)",
          stroke: accentColor,
          "stroke-width": isLast ? "2" : "1.8",
          "pointer-events": "none"
        });
      });

      const guideLine = createHealthSvgNode(svg, "line", {
        x1: pad.left, x2: pad.left, y1: pad.top, y2: pad.top + plotH,
        class: "dh-chart-guide"
      });
      const activeDot = createHealthSvgNode(svg, "circle", {
        cx: mainCoords[0].x, cy: mainCoords[0].y, r: "6",
        fill: "var(--background-secondary)", stroke: accentColor, "stroke-width": "2.6",
        class: "dh-chart-active-dot"
      });

      const tooltip = exChartWrap.createDiv({ cls: "dh-chart-tooltip" });
      const ttDate = tooltip.createSpan({ cls: "dh-chart-tooltip-date" });
      const ttVal = tooltip.createSpan({ cls: "dh-chart-tooltip-val" });

      const showExPoint = (idx) => {
        const d = chartData[idx];
        const c = mainCoords[idx];
        if (!d || !c) return;
        guideLine.setAttribute("x1", String(c.x));
        guideLine.setAttribute("x2", String(c.x));
        guideLine.style.opacity = "1";

        activeDot.setAttribute("cx", String(c.x));
        activeDot.setAttribute("cy", String(c.y));
        activeDot.style.opacity = "1";

        ttDate.textContent = d.tooltipDate;
        ttVal.textContent = d.tooltipValue;

        const clampedX = Math.max(64, Math.min(svgW - 64, c.x));
        tooltip.style.left = `${clampedX}px`;
        tooltip.style.top = `${Math.max(36, c.y)}px`;
        tooltip.classList.add("is-visible");
      };

      const hideExPoint = () => {
        guideLine.style.opacity = "0";
        activeDot.style.opacity = "0";
        tooltip.classList.remove("is-visible");
      };

      const handlePointer = (e) => {
        const rect = svg.getBoundingClientRect();
        if (!rect.width) return;
        const relX = ((e.clientX - rect.left) / rect.width) * svgW;
        let bestIdx = 0;
        let minDist = Infinity;
        for (let i = 0; i < mainCoords.length; i++) {
          const dist = Math.abs(mainCoords[i].x - relX);
          if (dist < minDist) {
            minDist = dist;
            bestIdx = i;
          }
        }
        showExPoint(bestIdx);
      };

      svg.addEventListener("pointermove", handlePointer);
      svg.addEventListener("pointerdown", handlePointer);
      svg.addEventListener("pointerleave", hideExPoint);
    };

    progressPanel.ontoggle = () => {
      persistProgressState();
      if (progressPanel.open) renderProgressBlock();
    };

    if (typeof ResizeObserver !== "undefined") {
      const exRo = new ResizeObserver(() => {
        if (progressPanel.open && exChartWrap.isConnected) renderProgressBlock();
      });
      exRo.observe(exChartWrap);
    }

    exerciseSelect.onchange = () => {
      selectedExerciseKey = exerciseSelect.value;
      persistProgressState();
      renderProgressBlock();
    };
    loadSelect.onchange = () => {
      selectedLoad = loadSelect.value;
      persistProgressState();
      renderProgressBlock();
    };

    renderProgressBlock();
  }

  // ========================================================
  // ОСТРОВ: БАЛАНС МЫШЦ И СОВЕТНИК ТРЕНИРОВОК (ТОЛЬКО ИЗ ИСТОРИИ)
  // ========================================================
  const insightsLayout = dv.container.querySelector(".dh-health-insights-layout") || root.createDiv({ cls: "dh-health-insights-layout" });
  const workoutMuscleMap = new Map();
  for (const [exName, mObj] of Object.entries(DEFAULT_EXERCISE_MUSCLES)) {
    workoutMuscleMap.set(exName.toLowerCase(), mObj);
  }
  const restByExercise = new Map();
  const pluginCatalogByName = new Map();
  for (const item of pluginCatalog) {
    if (!item || !item.name) continue;
    pluginCatalogByName.set(item.name.toLowerCase(), item);
    if (typeof item.defaultRest === "number" && item.defaultRest > 0) {
      restByExercise.set(item.name.toLowerCase(), item.defaultRest);
    }
    if (Array.isArray(item.primaryMuscles) || Array.isArray(item.secondaryMuscles)) {
      const pList = Array.isArray(item.primaryMuscles) ? item.primaryMuscles : [];
      const sList = Array.isArray(item.secondaryMuscles) ? item.secondaryMuscles : [];
      if (pList.length || sList.length) {
        workoutMuscleMap.set(item.name.toLowerCase(), { primary: pList, secondary: sList });
      }
    }
  }
  const getMusclesForExercise = (name, variant = "") => {
    const base = workoutMuscleMap.get(String(name || "").toLowerCase()) || { primary: [], secondary: [] };
    const v = String(variant || "").toLowerCase().trim();
    if (!v || v === "основной") return base;

    const primary = [...base.primary];
    const secondary = [...base.secondary];
    const promote = (muscle) => {
      if (!primary.includes(muscle)) primary.push(muscle);
      const sIdx = secondary.indexOf(muscle);
      if (sIdx !== -1) secondary.splice(sIdx, 1);
    };

    if (/обратн|супин|бицепс|узк.*к себе/i.test(v)) promote("Бицепс");
    if (/пайк|стойк|плеч|дельт|углом/i.test(v)) promote("Плечи");
    if (/узк.*отжиман|алмаз|трицепс/i.test(v)) promote("Трицепс");
    return { primary, secondary };
  };

  const CARDIO_NAME_RE = /скакалк|бег|пробежк|вело|кардио|эллипс|гребл|дорожк|степпер|берпи/i;

  const medianNum = (arr) => {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  };

  const getTimedStep = (sec, isCardio) => {
    if (isCardio) return sec >= 180 ? 30 : 15;
    if (sec <= 15) return 1;
    if (sec <= 30) return 2;
    if (sec <= 55) return 3;
    return 5;
  };

  const formatRestShort = (sec) => {
    const s = Math.max(0, Math.round(sec));
    if (s < 60) return `${s} с`;
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    if (rem === 0) return `${mins} мин`;
    if (rem === 30) return `${mins},5 мин`;
    return `${mins} мин ${rem} с`;
  };

  const formatWorkDuration = (sec) => {
    if (sec < 90) return `${Math.round(sec)} с`;
    return sec % 60 === 0 ? `${sec / 60} мин` : `${(sec / 60).toFixed(1).replace(".", ",")} мин`;
  };

  const classifyExerciseBucket = (name, variant = "") => {
    const prim = getMusclesForExercise(name, variant).primary || [];
    if (prim.includes("Ноги")) return "legs";
    const hasPull = prim.includes("Спина");
    const hasPush = prim.includes("Грудь") || prim.includes("Трицепс") || prim.includes("Плечи");
    if (hasPull && hasPush) return "upper_both";
    if (hasPull) return "pull";
    if (hasPush) return "push";
    return "other";
  };

  const getMovementPattern = (name, variant = "") => {
    const n = String(name || "").toLowerCase().trim();
    const v = String(variant || "").toLowerCase().trim();
    const full = v && v !== "основной" ? `${n} ${v}` : n;
    if (/выход/i.test(full)) return "muscle_up";
    if (/лицев|разведен|махи|задн.*дельт/i.test(full)) return "rear_delt";
    if (/румын|ягодич|бицепс бедр|нордик|сгибан.*ног|мостик/i.test(full)) return "hinge";
    if (/австралийск|горизонтальн|тяга/i.test(full)) return "horizontal_pull";
    if (/обратн|супин|бицепс|узк.*к себе/i.test(full) && /подтягиван|сгибан|кольц/i.test(full)) return "biceps_pull";
    if (/подтягиван/i.test(full)) return "vertical_pull";
    if (/брусь|жим на кольц/i.test(full)) return "dip";
    if (/стойк|пайк|жим стоя|жим вверх|дельт|плеч/i.test(full)) return "vertical_push";
    if (/отжиман/i.test(full)) return "horizontal_push";
    if (/выпад|болгарск|сплит/i.test(full)) return "lunge";
    if (/присед/i.test(full)) return "squat";
    if (/носк|икр/i.test(full)) return "calves";
    if (/передний вис/i.test(full)) return "front_lever";
    if (/уголок|подъ[её]м ног|пресс|планк|ролик/i.test(full)) return "core";
    if (/вис/i.test(full)) return "grip";
    return full;
  };

  const resolveExerciseRole = (name, unit, bucket, medianVal, variant = "") => {
    const mInfo = getMusclesForExercise(name, variant);
    const prim = mInfo.primary || [];
    const sec = mInfo.secondary || [];
    if (CARDIO_NAME_RE.test(name)) return "cardio";
    const isStaticSkillMuscle = prim.some(m => m === "Спина" || m === "Грудь" || m === "Плечи" || m === "Трицепс");
    if (unit === "с" && medianVal > 90 && !isStaticSkillMuscle) return "cardio";
    if (prim.length === 0 && sec.length === 0 && (unit === "с" || medianVal >= 45)) return "cardio";
    if (
      unit === "с" &&
      (prim.includes("Спина") || prim.includes("Грудь") || prim.includes("Плечи") || prim.includes("Трицепс"))
    ) {
      return "skill_static";
    }
    if (
      unit === "с" ||
      bucket === "other" ||
      (prim.length > 0 && prim.every(m => m === "Кор" || m === "Хват" || m === "Бицепс"))
    ) {
      return "accessory";
    }
    return "strength";
  };

  const analyzeValuesPattern = (values, weight, unit) => {
    const n = values.length;
    if (!n) return { kind: "straight", seriesCount: 1, setsPerSeries: 4, peakReps: 10, workReps: 10, restSec: 150 };
    const med = medianNum(values);
    const first = values[0];
    const maxV = Math.max(...values);

    // 1) Кластерные серии (свой вес: 26·7·6·6·6·6 · 21·6·6·7·6·6; с весом: 17·9·8·7 · 12·8·7·7)
    if (unit !== "с" && n >= 6) {
      const peakIndices = [];
      for (let i = 0; i < n; i++) {
        const v = values[i];
        const isFirstPeak = i === 0 && v >= med * 1.45 && v >= med + 3;
        const isReboundPeak =
          i >= 3 &&
          v >= values[i - 1] + 3 &&
          v >= med * 1.35 &&
          (!peakIndices.length || i - peakIndices[peakIndices.length - 1] >= 3);
        if (isFirstPeak || isReboundPeak) {
          peakIndices.push(i);
        }
      }
      if (peakIndices.length >= 2 || (peakIndices.length === 1 && peakIndices[0] === 0 && n >= 6 && weight === 0)) {
        const nonPeaks = values.filter((_, idx) => !peakIndices.includes(idx));
        const seriesCount = peakIndices.length;
        const setsPerSeries = Math.max(3, Math.round(n / seriesCount));
        const clusterReps = Math.max(1, Math.round(medianNum(nonPeaks)));
        return {
          kind: "series",
          seriesCount,
          setsPerSeries,
          peakReps: Math.round(first),
          workReps: clusterReps,
          restSec: weight > 0 ? 120 : 60
        };
      }
    }

    // 2) Силовая пирамида / MAX в первом подходе + рабочие (например +24: 14·7·7·7)
    if (unit !== "с" && n >= 3) {
      const restVals = values.slice(1);
      const restMed = medianNum(restVals);
      if (first >= restMed * 1.45 && first - restMed >= 4) {
        return {
          kind: "max_plus_work",
          seriesCount: 1,
          setsPerSeries: n,
          peakReps: Math.round(first),
          workReps: Math.max(1, Math.round(restMed)),
          restSec: weight > 0 ? 180 : 120
        };
      }
    }

    // 3) Ровные подходы
    return {
      kind: "straight",
      seriesCount: 1,
      setsPerSeries: n,
      peakReps: Math.round(maxV),
      workReps: Math.max(1, Math.round(med)),
      restSec: weight > 0 ? 180 : 120
    };
  };

  const calcEffectiveSets = (values, weight, unit) => {
    if (!Array.isArray(values) || !values.length) return 0;
    const pat = analyzeValuesPattern(values, weight, unit);
    if (pat.kind === "series") {
      return Math.round((pat.seriesCount + Math.max(0, values.length - pat.seriesCount) * 0.45) * 10) / 10;
    }
    return values.length;
  };

  const wiUiState = (() => {
    try {
      const raw = localStorage.getItem("dh-health-workout-insights-v1");
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  })();
  let wiPeriod = [14, 30].includes(wiUiState.period) ? wiUiState.period : 14;
  let advFocusOverride = "auto"; // "auto" | "upper" | "legs"
  const advTierOverrides = new Map(); // exName -> chosen weight
  const advAiCache = new Map(); // planSig -> { loading, loadingAction, ok, verdict, lines, model, error }
  const advAiPlans = new Map(); // baseSig -> { direction, note, plan, model }

  const wiPanel = insightsLayout.createEl("details", {
    cls: "dh-ex-panel dh-workout-insights-panel",
    attr: { style: "--dh-block-accent: #7e9ad9;" }
  });
  wiPanel.open = wiUiState.open === true;
  const persistWiState = () => {
    try {
      localStorage.setItem("dh-health-workout-insights-v1", JSON.stringify({
        period: wiPeriod,
        open: wiPanel.open
      }));
    } catch {}
  };

  const wiSummary = wiPanel.createEl("summary", { cls: "dh-ex-summary" });
  const wiTitleWrap = wiSummary.createDiv({ cls: "dh-ex-summary-title" });
  wiTitleWrap.createSpan({ cls: "dh-ex-chevron", text: "▶" });
  renderHealthIcon(wiTitleWrap, "activity", "dh-icon dh-icon-title");
  wiTitleWrap.createSpan({ text: "Баланс мышц и прогресс" });
  const wiSummaryMeta = wiSummary.createSpan({ cls: "dh-ex-summary-meta" });
  const wiBody = wiPanel.createDiv({ cls: "dh-ex-body" });

  // Сбор истории по сессиям, упражнениям (с учётом варианта), ролям и каждому историческому весу отдельно
  const buildAdvisorData = () => {
    const exHistory = new Map();
    const globalWeightSet = new Set();
    const hasExplicitLoadByKey = new Set();
    const normDifficulty = d => (typeof d === "number" && d >= 1 && d <= 5 ? d : null);

    for (const g of all) {
      if (!g.date) continue;
      const variant = g.variant || "Основной";
      const exKey = `${g.name}|${variant}`;
      if (g.loadType === "bw" || g.loadType === "weighted") {
        hasExplicitLoadByKey.add(exKey);
      }
      if (g.loadType === "weighted" && g.weight != null && g.weight > 0) {
        globalWeightSet.add(g.weight);
      }
    }
    const globalWeights = [...globalWeightSet].sort((a, b) => a - b);

    for (const g of all) {
      if (!g.date) continue;
      const iso = g.date.toISODate();
      const variant = g.variant || "Основной";
      const exKey = `${g.name}|${variant}`;

      const bucket = classifyExerciseBucket(g.name, variant);
      const setsCount = Array.isArray(g.values) ? g.values.length : 0;
      if (!setsCount) continue;

      let ex = exHistory.get(exKey);
      if (!ex) {
        ex = {
          key: exKey,
          name: g.name,
          variant,
          displayName: variant !== "Основной" ? `${g.name} (${variant})` : g.name,
          bucket,
          unit: g.unit || "повт.",
          byDate: new Map()
        };
        exHistory.set(exKey, ex);
      }
      let dayEntry = ex.byDate.get(iso);
      if (!dayEntry) {
        dayEntry = { iso, date: g.date, order: g.order, difficulty: normDifficulty(g.difficulty), blocks: [] };
        ex.byDate.set(iso, dayEntry);
      }
      if (dayEntry.difficulty == null) dayEntry.difficulty = normDifficulty(g.difficulty);
      if (g.order > dayEntry.order) dayEntry.order = g.order;
      dayEntry.blocks.push({
        weight: g.loadType === "weighted" && g.weight != null ? g.weight : 0,
        loadType: g.loadType,
        setsCount,
        values: [...g.values],
        best: g.best,
        total: g.total,
        unit: g.unit || "повт."
      });
    }

    const exercises = [...exHistory.values()].map(ex => {
      const days = [...ex.byDate.values()]
        .map(d => {
          const sortedBlocks = [...d.blocks].sort((a, b) => b.weight - a.weight);
          const maxWeight = sortedBlocks[0]?.weight ?? 0;
          const totalSets = sortedBlocks.reduce((s, b) => s + b.setsCount, 0);
          const topBlock = sortedBlocks[0];
          const minTopVal = topBlock?.values?.length ? Math.min(...topBlock.values) : 0;
          const dropOffRatio = topBlock && topBlock.best > 0
            ? (topBlock.best - minTopVal) / topBlock.best
            : 0;
          return { ...d, blocks: sortedBlocks, maxWeight, totalSets, dropOffRatio };
        })
        .sort((a, b) => b.order - a.order);

      const allVals = days.slice(0, 6).flatMap(d => d.blocks.flatMap(b => b.values));
      const medianVal = medianNum(allVals);
      const role = resolveExerciseRole(ex.name, ex.unit, ex.bucket, medianVal, ex.variant);

      // Профили по каждому рабочему весу этого упражнения из истории (unspec не смешиваем с явным «свой вес»)
      const hasExplicit = hasExplicitLoadByKey.has(ex.key);
      const tierMap = new Map();
      for (const d of days) {
        for (const b of d.blocks) {
          if (hasExplicit && b.loadType === "unspec") continue;
          const w = b.weight;
          if (!tierMap.has(w)) tierMap.set(w, []);
          tierMap.get(w).push({
            iso: d.iso,
            date: d.date,
            order: d.order,
            weight: w,
            setsCount: b.setsCount,
            values: b.values,
            best: b.best,
            total: b.total,
            avg: b.setsCount > 0 ? b.total / b.setsCount : b.best,
            minVal: b.values.length ? Math.min(...b.values) : b.best,
            isDropSet: w < d.maxWeight
          });
        }
      }

      const rawTiers = [...tierMap.entries()]
        .map(([weight, list]) => {
          const asc = [...list].sort((a, b) => a.order - b.order);
          const freshAsc = asc.filter(x => !x.isDropSet);
          const refAsc = freshAsc.length ? freshAsc : asc;
          const lastAny = asc[asc.length - 1];
          const lastFresh = refAsc[refAsc.length - 1];
          // Сравниваем только сессии без больших пауз (>28 дн.): после перерыва «падение» и «плато» не информативны
          let chainStart = refAsc.length - 1;
          while (
            chainStart > 0 &&
            refAsc[chainStart].date.diff(refAsc[chainStart - 1].date, "days").days <= 28
          ) chainStart--;
          const chain = refAsc.slice(chainStart);
          const prevFresh = chain.length >= 2 ? chain[chain.length - 2] : null;
          const thirdFresh = chain.length >= 3 ? chain[chain.length - 3] : null;
          const earlierBest = refAsc.length >= 2 ? Math.max(...refAsc.slice(0, -1).map(x => x.best)) : null;
          const isNewRecord =
            earlierBest !== null &&
            lastFresh.best >= earlierBest + Math.max(2, earlierBest * 0.2);
          const daysSince = Math.max(0, Math.round(today.diff(lastAny.date, "days").days));
          const freshDaysSince = Math.max(0, Math.round(today.diff(lastFresh.date, "days").days));

          let status = "steady";
          if (prevFresh) {
            const sameScale =
              Math.abs(lastFresh.setsCount - prevFresh.setsCount) <=
              Math.max(1, Math.round(prevFresh.setsCount * 0.25));
            const avgDropped = lastFresh.avg < prevFresh.avg * 0.9;
            const totalDropped = sameScale && lastFresh.total < prevFresh.total * 0.9;
            if (lastFresh.best < prevFresh.best && (avgDropped || totalDropped)) {
              status = "drop";
            } else if (
              lastFresh.best > prevFresh.best ||
              lastFresh.avg > prevFresh.avg * 1.04 ||
              (sameScale && lastFresh.total > prevFresh.total * 1.04)
            ) {
              status = "growth";
            } else if (
              thirdFresh &&
              lastFresh.best <= thirdFresh.best &&
              lastFresh.avg <= thirdFresh.avg * 1.02
            ) {
              status = "plateau";
            }
          }

          const medianSets = (() => {
            const counts = refAsc.map(x => x.setsCount).sort((a, b) => a - b);
            return counts[Math.floor(counts.length / 2)] || lastFresh.setsCount;
          })();
          const maxHistoricalSets = Math.max(...refAsc.map(x => x.setsCount));

          return {
            weight,
            label: weight > 0 ? `+${fmt(weight)} кг` : "Свой вес",
            sessions: asc,
            freshSessions: freshAsc,
            refSessions: refAsc,
            lastAny,
            lastFresh,
            prevFresh,
            isNewRecord,
            daysSince,
            freshDaysSince,
            isDropOnly: freshAsc.length === 0,
            medianSets,
            maxHistoricalSets,
            allTimeBest: Math.max(...asc.map(x => x.best)),
            allTimeTotal: Math.max(...refAsc.map(x => x.total)),
            status,
            role: "single"
          };
        })
        .sort((a, b) => a.weight - b.weight);

      const maxTierWeight = rawTiers.length ? rawTiers[rawTiers.length - 1].weight : 0;
      if (rawTiers.length > 1) {
        for (const t of rawTiers) {
          if (t.weight === 0) t.role = "bw";
          else if (t.weight === maxTierWeight) t.role = "heavy";
          else t.role = "volume";
        }
      }

      const last = days[0];
      const lastExplicit = days.find(d => d.blocks.some(b => b.loadType !== "unspec")) || last;
      const daysSince = Math.max(0, Math.round(today.diff(last.date, "days").days));
      const recent90Count = days.filter(d => today.diff(d.date, "days").days <= 90).length;
      return {
        ...ex,
        role,
        medianVal,
        days,
        tiers: rawTiers,
        lastSession: lastExplicit,
        daysSince,
        totalSessions: days.length,
        recent90Count
      };
    });

    const exRoleByKey = new Map(exercises.map(e => [e.key, e.role]));
    const exRoleByName = new Map(exercises.map(e => [e.name.toLowerCase(), e.role]));
    const cardioNames = new Set(exercises.filter(e => e.role === "cardio").map(e => e.name.toLowerCase()));

    // Сессии по датам (с разделением силовой нагрузки, эффективных подходов и кардио)
    const sessionsByDate = new Map();
    const start14 = today.minus({ days: 13 });
    const vol14 = Object.fromEntries(HEALTH_MUSCLE_GROUPS.map(m => [m, 0]));
    const directVol14 = Object.fromEntries(HEALTH_MUSCLE_GROUPS.map(m => [m, 0]));

    for (const g of all) {
      if (!g.date) continue;
      const iso = g.date.toISODate();
      const setsCount = Array.isArray(g.values) ? g.values.length : 0;
      if (!setsCount) continue;

      const variant = g.variant || "Основной";
      const exKey = `${g.name}|${variant}`;
      const wVal = g.loadType === "weighted" && g.weight != null ? g.weight : 0;
      const effSets = calcEffectiveSets(g.values, wVal, g.unit || "повт.");
      const role = exRoleByKey.get(exKey) || exRoleByName.get(g.name.toLowerCase()) || "strength";
      const bucket = classifyExerciseBucket(g.name, variant);

      let sess = sessionsByDate.get(iso);
      if (!sess) {
        sess = {
          iso,
          date: g.date,
          daysAgo: Math.max(0, Math.round(today.diff(g.date, "days").days)),
          difficulty: normDifficulty(g.difficulty),
          totalSets: 0,
          totalEffSets: 0,
          maxDropOff: 0,
          hasStrength: false,
          hitCardio: false,
          pullEffSets: 0,
          pushEffSets: 0,
          legsEffSets: 0,
          hitPull: false,
          hitPush: false,
          hitLegs: false,
          pushExNames: new Set(),
          pullExNames: new Set(),
          legsExNames: new Set()
        };
        sessionsByDate.set(iso, sess);
      }
      if (sess.difficulty == null) sess.difficulty = normDifficulty(g.difficulty);
      sess.totalSets += setsCount;

      if (role === "cardio") {
        sess.hitCardio = true;
        continue;
      }

      sess.totalEffSets += effSets;

      if (role === "strength") {
        sess.hasStrength = true;
        const gPat = analyzeValuesPattern(g.values, wVal, g.unit || "повт.");
        if (gPat.kind === "straight") {
          const minV = g.values.length ? Math.min(...g.values) : g.best;
          const dropRatio = g.best > 0 ? (g.best - minV) / g.best : 0;
          if (dropRatio > sess.maxDropOff) sess.maxDropOff = dropRatio;
        }
        if (bucket === "pull") {
          sess.pullEffSets += effSets;
          sess.pullExNames.add(exKey);
        } else if (bucket === "push") {
          sess.pushEffSets += effSets;
          sess.pushExNames.add(exKey);
        } else if (bucket === "upper_both") {
          sess.pullEffSets += effSets;
          sess.pushEffSets += effSets * 0.7;
          sess.pullExNames.add(exKey);
          sess.pushExNames.add(exKey);
        } else if (bucket === "legs") {
          sess.legsEffSets += effSets;
          sess.legsExNames.add(exKey);
        }
      } else if (role === "skill_static") {
        if (bucket === "pull" || bucket === "upper_both") sess.pullEffSets += effSets * 0.5;
        if (bucket === "push" || bucket === "upper_both") sess.pushEffSets += effSets * 0.5;
      }

      if (g.date >= start14 && g.date <= today) {
        const mInfo = getMusclesForExercise(g.name, variant);
        for (const m of mInfo.primary) {
          if (m in vol14) {
            vol14[m] += effSets / 2;
            directVol14[m] += effSets / 2;
          }
        }
        for (const m of mInfo.secondary) {
          if (m in vol14) vol14[m] += (effSets * 0.5) / 2;
        }
      }
    }

    for (const sess of sessionsByDate.values()) {
      sess.hitPull = sess.pullEffSets >= 2.5;
      sess.hitPush = sess.pushEffSets >= 2.5;
      sess.hitLegs = sess.legsEffSets >= 2.5;
      if (sess.hitPull || sess.hitPush || sess.hitLegs) sess.hasStrength = true;
    }

    const sessions = [...sessionsByDate.values()].sort((a, b) => a.daysAgo - b.daysAgo);
    return { sessions, exercises, vol14, directVol14, cardioNames, globalWeights };
  };

  const advisorData = buildAdvisorData();

  const buildTodayRecommendation = (mode, focusOverride) => {
    const { sessions, exercises, vol14, directVol14, globalWeights } = advisorData;

    if (exercises.length === 0) {
      return {
        kind: "empty",
        shortLabel: "Нет истории",
        title: "Пока нет данных для плана",
        reason: "Запиши хотя бы 1–2 тренировки, чтобы советник собрал план из твоих упражнений.",
        items: [],
        presetPlan: []
      };
    }

    if (todaySets.length > 0 && focusOverride === "auto") {
      return {
        kind: "done",
        shortLabel: "Выполнено",
        title: "Тренировка сегодня выполнена",
        reason: `${todayTitle} · записано подходов: ${todaySets.length}. Восстанавливайся и добирай белок.`,
        items: [],
        presetPlan: []
      };
    }

    const pastSessions = sessions.filter(s => s.daysAgo >= 1 && s.hasStrength);
    const recent14Diffs = pastSessions
      .filter(s => s.daysAgo <= 14 && s.difficulty != null)
      .map(s => s.difficulty);
    const avgRecentDiff = average(recent14Diffs);
    const recent7Strength = pastSessions.filter(s => s.daysAgo <= 7);
    const recent7HardCount = recent7Strength.filter(s =>
      (s.difficulty != null && s.difficulty >= 4) ||
      (s.difficulty == null && (s.totalEffSets >= 14 || s.maxDropOff >= 0.42))
    ).length;
    const highFatigueByDiff = recent14Diffs.length >= 3 && avgRecentDiff != null && avgRecentDiff >= 4.4;
    const highFatigueByLoad = recent14Diffs.length < 3 && (recent7HardCount >= 4 || recent7Strength.length >= 5);
    const lastStrengthAgo = pastSessions.length ? pastSessions[0].daysAgo : null;
    const returningFromBreak = lastStrengthAgo !== null && lastStrengthAgo >= 14;
    const highFatigue = highFatigueByDiff || highFatigueByLoad || returningFromBreak;
    const lowLoadTag = returningFromBreak && !highFatigueByDiff && !highFatigueByLoad
      ? "Возврат после перерыва"
      : "Разгрузка · контроль";
    const yesterday = pastSessions.find(s => s.daysAgo === 1) || null;
    let streakDays = 0;
    for (let d = 1; d <= 10; d++) {
      if (pastSessions.some(s => s.daysAgo === d)) streakDays += 1;
      else break;
    }

    const bucketInfo = (key) => {
      const hitSess = pastSessions.find(s =>
        key === "pull" ? s.hitPull : key === "push" ? s.hitPush : s.hitLegs
      );
      const daysSince = hitSess ? hitSess.daysAgo : 99;
      const lastDiff = hitSess?.difficulty ?? null;
      const hitVol = hitSess
        ? (key === "pull" ? hitSess.pullEffSets : key === "push" ? hitSess.pushEffSets : hitSess.legsEffSets)
        : 0;
      const wasHard = hitSess
        ? (lastDiff != null ? lastDiff >= 4 : hitVol >= 8 || hitSess.totalEffSets >= 14 || hitSess.maxDropOff >= 0.42)
        : false;
      const neededDays = wasHard ? 3 : 2;
      const poolAll = exercises.filter(e => e.role === "strength" && e.bucket === key);
      const poolRecent = poolAll.filter(e => e.recent90Count > 0);
      const pool = poolRecent.length ? poolRecent : poolAll;
      return {
        exists: pool.length > 0,
        pool,
        allPool: poolAll,
        daysSince,
        lastDiff,
        isFresh: daysSince >= neededDays,
        weeklyVol: key === "pull" ? vol14.Спина : key === "push" ? vol14.Грудь : vol14.Ноги
      };
    };

    const pull = bucketInfo("pull");
    const push = bucketInfo("push");
    const legs = bucketInfo("legs");
    // Несуществующая группа (нет упражнений) не должна считаться «свежей» при проверке дня отдыха
    const existingBuckets = [pull, push, legs].filter(b => b.exists);
    const upperBothPool = exercises.filter(e => e.role === "strength" && e.bucket === "upper_both");
    const upperBothRecent = upperBothPool.filter(e => e.recent90Count > 0);
    const upperBoth = upperBothRecent.length ? upperBothRecent : upperBothPool;
    const cardioExercises = exercises.filter(e => e.role === "cardio");
    const skillStaticExercises = exercises.filter(e => e.role === "skill_static");
    const accessoryExercises = exercises.filter(e => e.role === "accessory");

    // 1. Проверка необходимости отдыха (только в режиме "auto") + опциональный блок кардио из истории
    if (focusOverride === "auto") {
      let restReason = "";
      if (streakDays >= 3) {
        restReason = `${streakDays} силовых дня подряд`;
      } else if (yesterday && yesterday.difficulty === 5) {
        restReason = "Вчера предельная тренировка (5/5)";
      } else if (streakDays >= 2 && yesterday && (
        (yesterday.difficulty != null && yesterday.difficulty >= 4) ||
        (yesterday.difficulty == null && (yesterday.totalEffSets >= 14 || yesterday.maxDropOff >= 0.42))
      )) {
        restReason = yesterday.difficulty != null
          ? `2 дня подряд · вчера сложность ${yesterday.difficulty}/5`
          : `2 дня подряд · вчера объёмная тренировка (${fmt(Math.round(yesterday.totalEffSets))} эфф. подх.)`;
      } else if (mode === "cut" && streakDays >= 2) {
        restReason = "2 силовых дня подряд на сушке";
      } else if (existingBuckets.length > 0 && existingBuckets.every(b => !b.isFresh)) {
        restReason = "Основные группы ещё восстанавливаются";
      }

      if (restReason) {
        const cardioPool = cardioExercises
          .filter(c => (c.recent90Count >= 2 || c.daysSince <= 30) && (mode === "cut" ? c.daysSince >= 1 : c.daysSince >= 2 || c.totalSessions === 1))
          .sort((a, b) => b.daysSince - a.daysSince || b.recent90Count - a.recent90Count);
        const cardioEx = cardioPool[0] || null;

        if (cardioEx && cardioEx.tiers.length > 0) {
          const ref = cardioEx.tiers[0].lastFresh;
          const isTimedCardio = cardioEx.unit === "с";
          const cSets = Math.max(1, ref.setsCount || 4);
          const baseWork = Math.max(1, Math.round(medianNum(ref.values)));
          const workVal = isTimedCardio && mode === "cut" && cardioEx.tiers[0].status !== "drop"
            ? baseWork + getTimedStep(baseWork, true)
            : baseWork;
          const restSec = restByExercise.get(cardioEx.name.toLowerCase()) || 60;
          const estMin = Math.max(
            5,
            Math.round(
              cSets * ((isTimedCardio ? workVal / 60 : Math.max(0.7, workVal / 120)) + restSec / 60)
            )
          );
          const leftTxt = isTimedCardio
            ? `${cSets} раундов по ~${formatWorkDuration(workVal)}`
            : `${cSets} подх. по ~${fmt(workVal)} ${cardioEx.unit}`;
          const prevValsTxt = ref.values.map(v => (isTimedCardio ? formatWorkDuration(v) : fmt(v))).join("·");
          const cardioWhy = cardioEx.daysSince >= 7
            ? `Не делал ${cardioEx.daysSince} дн.`
            : "";

          return {
            kind: "rest",
            shortLabel: "Отдых · Кардио",
            title: "Сегодня: день отдыха",
            reason: restReason,
            estMinutes: estMin,
            totalSets: cSets,
            ctaLabel: "Загрузить кардио в тренировку",
            items: [
              {
                name: cardioEx.name,
                strategyTag: "Кардио · по желанию",
                whyText: cardioWhy,
                loadSummary: `${cSets} × ${isTimedCardio ? formatWorkDuration(workVal) : fmt(workVal)}`,
                uiBlocks: [{ left: leftTxt, right: `отдых ${formatRestShort(restSec)}` }],
                subText: `Ориентир (${ref.date.toFormat("dd.MM")}): ${prevValsTxt}`,
                tiers: []
              }
            ],
            presetPlan: [
              {
                name: cardioEx.name,
                weight: 0,
                sets: cSets,
                target: isTimedCardio ? `${workVal}с` : `${workVal}`,
                rest: restSec
              }
            ]
          };
        }

        return {
          kind: "rest",
          shortLabel: "Отдых",
          title: "Сегодня: день отдыха",
          reason: restReason,
          items: [],
          presetPlan: []
        };
      }
    }

    // 2. Выбор фокуса: строго Верх ИЛИ Ноги (никогда не смешиваем)
    let chosenFocus = ""; // "legs" | "pull" | "push" | "upper_mix"
    let reason = "";

    const pickUpperSubfocus = () => {
      if (pull.exists && !push.exists) return "pull";
      if (push.exists && !pull.exists) return "push";
      if (pull.isFresh && !push.isFresh) return "pull";
      if (push.isFresh && !pull.isFresh) return "push";
      if (pull.isFresh && push.isFresh) {
        if (pull.weeklyVol < push.weeklyVol * 0.72) return "pull";
        if (push.weeklyVol < pull.weeklyVol * 0.72) return "push";
        return "upper_mix";
      }
      // Оба не полностью свежие (при ручном выборе "Верх") — берём менее уставший
      return pull.daysSince >= push.daysSince ? "pull" : "push";
    };

    if (focusOverride === "legs") {
      if (!legs.exists) {
        return {
          kind: "empty",
          shortLabel: "Нет ног",
          title: "В истории нет упражнений на ноги",
          reason: "Когда запишешь приседания или выпады, советник сможет собирать день ног.",
          items: [],
          presetPlan: []
        };
      }
      chosenFocus = "legs";
      reason = legs.isFresh
        ? `Ноги свежие (${legs.daysSince >= 99 ? "давно не было" : legs.daysSince + " дн. назад"} · ${fmt(legs.weeklyVol)} подх./нед.).`
        : `Ноги работали ${legs.daysSince} дн. назад — делай спокойный объём без отказа.`;
    } else if (focusOverride === "upper") {
      chosenFocus = pickUpperSubfocus();
      if (chosenFocus === "pull") {
        reason = !push.isFresh
          ? `Жимы были ${push.daysSince} дн. назад, поэтому сегодня акцент на тяги (${fmt(pull.weeklyVol)} подх./нед.).`
          : `Спина отстаёт от жимов (${fmt(pull.weeklyVol)} vs ${fmt(push.weeklyVol)} подх./нед.) — фокус на тяги.`;
      } else if (chosenFocus === "push") {
        reason = !pull.isFresh
          ? `Тяги были ${pull.daysSince} дн. назад, поэтому сегодня акцент на жимы (${fmt(push.weeklyVol)} подх./нед.).`
          : `Жимы отстают от тяг (${fmt(push.weeklyVol)} vs ${fmt(pull.weeklyVol)} подх./нед.) — фокус на жимы.`;
      } else {
        reason = `Тяги и жимы свежие (${Math.min(pull.daysSince, push.daysSince)} дн. отдыха) — сбалансированный верх.`;
      }
    } else {
      // Автоматический выбор между Ногами и Верхом по свежести и отставанию объёма
      const upperSub = pickUpperSubfocus();
      const upperFresh = (upperSub === "pull" && pull.isFresh) ||
        (upperSub === "push" && push.isFresh) ||
        (upperSub === "upper_mix" && pull.isFresh && push.isFresh);

      const legsScore = legs.exists && legs.isFresh
        ? Math.max(0, 10 - legs.weeklyVol) * 2.2 + Math.min(legs.daysSince, 10) * 1.6 + (streakDays >= 2 ? 4 : 0)
        : -1;
      const upperRefVol = upperSub === "pull" ? pull.weeklyVol : upperSub === "push" ? push.weeklyVol : Math.min(pull.weeklyVol, push.weeklyVol);
      const upperRefDays = upperSub === "pull" ? pull.daysSince : upperSub === "push" ? push.daysSince : Math.min(pull.daysSince, push.daysSince);
      const upperScore = (pull.exists || push.exists) && upperFresh
        ? Math.max(0, 12 - upperRefVol) * 1.9 + Math.min(upperRefDays, 10) * 1.4
        : -1;

      if (legsScore >= upperScore && legsScore >= 0) {
        chosenFocus = "legs";
        const agoTxt = legs.daysSince >= 99 ? "давно не было" : `${legs.daysSince} дн. назад`;
        reason = upperFresh
          ? `Ноги в приоритете (${agoTxt}, ${fmt(legs.weeklyVol)} подх./нед.) — отстают по объёму и свежести.`
          : `Ноги свежие (${agoTxt}, ${fmt(legs.weeklyVol)} подх./нед.) — верх пока восстанавливается.`;
      } else {
        chosenFocus = upperSub;
        if (chosenFocus === "pull") {
          reason = !push.isFresh
            ? `Вчера/недавно были жимы, спина свежая (${fmt(pull.weeklyVol)} подх./нед. против ${fmt(push.weeklyVol)} у груди).`
            : `Спина отстаёт по объёму (${fmt(pull.weeklyVol)} подх./нед.) — делаем акцент на тяги.`;
        } else if (chosenFocus === "push") {
          reason = !pull.isFresh
            ? `Тяги ещё восстанавливаются, грудь и трицепс свежие (${fmt(push.weeklyVol)} подх./нед.).`
            : `Жимы отстают по объёму (${fmt(push.weeklyVol)} подх./нед.) — фокус на брусья.`;
        } else {
          reason = `Верх полностью восстановился — сбалансированная тренировка тяг и жимов.`;
        }
      }
    }

    // 3. Подбор конкретных упражнений из истории (приоритет регулярной базе, без перекоса на заброшенные)
    const rankForRotation = (pool) => {
      const regular = pool.filter(e => e.recent90Count >= 2 || e.daysSince <= 14);
      const base = regular.length ? regular : pool;
      return [...base].sort((a, b) => {
        const scoreA =
          Math.min(a.recent90Count, 12) * 1.6 +
          Math.min(a.daysSince, 10) * 0.9 +
          (order(a.name) < 20 ? 2 : 0);
        const scoreB =
          Math.min(b.recent90Count, 12) * 1.6 +
          Math.min(b.daysSince, 10) * 0.9 +
          (order(b.name) < 20 ? 2 : 0);
        return scoreB - scoreA || b.totalSessions - a.totalSessions;
      });
    };

    const pickDistinctPatterns = (rankedList, limit) => {
      const out = [];
      const seen = new Set();
      for (const ex of rankedList) {
        const pat = getMovementPattern(ex.name, ex.variant);
        if (seen.has(pat)) continue;
        seen.add(pat);
        out.push(ex);
        if (out.length >= limit) break;
      }
      return out;
    };

    const rankedUpperBoth = rankForRotation(upperBoth);
    const selectedExercises = [];

    if (chosenFocus === "legs") {
      const regularLegs = legs.pool.filter(e => e.recent90Count >= 2 || e.daysSince <= 14);
      const legsBase = regularLegs.length ? regularLegs : legs.pool;
      const sortedLegs = [...legsBase]
        .sort((a, b) => order(a.name) - order(b.name) || b.totalSessions - a.totalSessions);
      selectedExercises.push(...pickDistinctPatterns(sortedLegs, highFatigue ? 2 : 3));
    } else if (chosenFocus === "pull") {
      selectedExercises.push(...pickDistinctPatterns(rankForRotation(pull.pool), highFatigue ? 1 : 2));
    } else if (chosenFocus === "push") {
      const pushSessions = pastSessions.filter(s => s.hitPush && !s.hitPull);
      const avgPushCount = pushSessions.length
        ? Math.round(average(pushSessions.slice(0, 6).map(s => s.pushExNames.size)))
        : Math.min(2, push.pool.length);
      const limit = highFatigue ? 1 : Math.max(1, Math.min(2, avgPushCount || 1));
      selectedExercises.push(...pickDistinctPatterns(rankForRotation(push.pool), limit));
    } else {
      // upper_mix: строго не больше 2 базовых упражнений разных паттернов
      const bestPull = rankForRotation(pull.pool)[0];
      const bestPush = rankForRotation(push.pool)[0];
      if (rankedUpperBoth.length > 0 && rankedUpperBoth[0].daysSince >= 7) {
        selectedExercises.push(rankedUpperBoth[0]);
        const second = pull.weeklyVol <= push.weeklyVol ? bestPull : bestPush;
        if (second) selectedExercises.push(second);
      } else {
        if (bestPull) selectedExercises.push(bestPull);
        if (bestPush) selectedExercises.push(bestPush);
      }
    }

    // 4. Оценка длительности, подбор веса, двойная прогрессия с потолком и авторегуляция по усталости
    const estimateBlockMinutes = (b) => {
      if (b.ex?.unit === "с") {
        const workMin = Math.max(10, b.workReps || 20) / 60;
        const betweenSeries = Math.max(0, (b.seriesCount || 1) - 1) * 6;
        return b.sets * (b.rest / 60 + workMin) + betweenSeries;
      }
      if (b.kind === "series") {
        return b.sets * (b.rest / 60 + 0.55) + Math.max(0, b.seriesCount - 1) * 10;
      }
      const perRepMin = b.ex?.bucket === "legs" ? 0.055 : 0.045;
      const workMin = Math.min(2.2, Math.max(0.5, (b.workReps || 10) * perRepMin));
      const betweenSeries = Math.max(0, (b.seriesCount || 1) - 1) * 8;
      return b.sets * (b.rest / 60 + workMin) + betweenSeries;
    };

    const estimateSessionMinutes = (allBlocks) => {
      if (!allBlocks.length) return 0;
      let total = 8; // разминка и подготовка
      for (const b of allBlocks) total += estimateBlockMinutes(b);
      total += Math.max(0, allBlocks.length - 1) * 4;
      return Math.round(total);
    };

    const getBwLoadFactor = (exName, variant = "") => {
      const pat = getMovementPattern(exName, variant);
      if (pat === "horizontal_push") return 0.65;
      if (pat === "lunge") return 0.8;
      if (pat === "vertical_push") return 0.75;
      return 1.0;
    };

    const estimateStepReps = (ex, oldWeight, newWeight, oldReps) => {
      const bw = sharedCtx?.lastWeightKg || 74;
      const factor = getBwLoadFactor(ex.name, ex.variant);
      const oldLoad = bw * factor + oldWeight;
      const newLoad = bw * factor + newWeight;
      if (newLoad <= 0) return Math.max(4, oldReps);
      const est1rm = oldLoad * (1 + Math.min(oldReps, 35) / 30);
      return Math.max(1, Math.round(((est1rm / newLoad) - 1) * 30));
    };

    const formatBlockUI = (b, unit) => {
      const wLabel = b.weight > 0 ? `+${fmt(b.weight)} кг` : "Свой вес";
      const hideBwPrefix = b.weight === 0 && unit === "с";
      const wPrefix = hideBwPrefix ? "" : `${wLabel} · `;

      if (b.kind === "series") {
        const subSets = Math.max(1, b.setsPerSeries - 1);
        const serTxt = b.seriesCount > 1 ? `${b.seriesCount} сер. × ${b.setsPerSeries}` : `1 сер. × ${b.setsPerSeries}`;
        const betweenTxt = b.seriesCount > 1 ? " · 10 мин между сер." : "";
        return {
          left: `${wPrefix}${serTxt} (MAX + ${subSets}×${b.workReps})`,
          right: `отдых ${formatRestShort(b.rest)}${betweenTxt}`,
          target: `MAX→${b.workReps}`
        };
      }
      if (b.kind === "max_plus_work") {
        const serPrefix = b.seriesCount > 1 ? `${b.seriesCount} сер. × ${b.setsPerSeries}` : `${b.sets} подх.`;
        const subSets = Math.max(1, b.setsPerSeries - 1);
        const betweenTxt = b.seriesCount > 1 ? " · 8 мин между сер." : "";
        return {
          left: `${wPrefix}${serPrefix} (MAX + ${subSets}×${b.workReps} ${unit})`,
          right: `отдых ${formatRestShort(b.rest)}${betweenTxt}`,
          target: `MAX→${b.workReps}`
        };
      }
      const serPrefix = b.seriesCount > 1 ? `${b.seriesCount} сер. × ${b.setsPerSeries}` : `${b.sets} подх.`;
      const betweenTxt = b.seriesCount > 1 ? " · 8 мин между сер." : "";
      const workDisplay = unit === "с" ? formatWorkDuration(b.workReps) : `${b.workReps} ${unit}`;
      return {
        left: `${wPrefix}${serPrefix} по ~${workDisplay}`,
        right: `отдых ${formatRestShort(b.rest)}${betweenTxt}`,
        target: `${b.workReps}${unit === "с" ? "с" : ""}${b.progressivePlus ? "+" : ""}`
      };
    };

    const getRepCeiling = (ex, tier, pat) => {
      if (ex.unit === "с" || pat.kind === "series") return null;
      if (tier.weight > 0) return ex.bucket === "legs" ? 18 : 15;
      return ex.bucket === "legs" ? 25 : 22;
    };

    const pickRecommendedTier = (ex) => {
      const tiers = ex.tiers;
      if (tiers.length <= 1) return { tier: tiers[0], why: "" };

      const lastSess = ex.lastSession;
      const lastTopW = lastSess.maxWeight;
      const lastWasHard = lastSess.totalSets >= 6 || lastSess.dropOffRatio >= 0.38 || (lastSess.difficulty != null && lastSess.difficulty >= 4);

      const tierMeta = tiers.map(t => {
        const pat = analyzeValuesPattern(t.lastFresh.values, t.weight, ex.unit);
        const cap = getRepCeiling(ex, t, pat);
        return { pat, cap, overCap: cap !== null && pat.workReps >= cap && t.freshDaysSince <= 21 };
      });

      const scored = tiers.map((t, idx) => {
        let score = 0;
        let reasonTag = "";

        score += Math.min(t.freshDaysSince, 14) * 0.6;
        score += Math.min(t.refSessions.length, 8) * 0.8;
        if (t.isDropOnly) {
          score -= 24;
        }
        // Вес, который давно не использовался на фоне регулярных занятий этим упражнением, не должен выигрывать только за счёт «свежести»
        if (t.weight > 0 && ex.daysSince <= 14 && t.freshDaysSince > 45) {
          score -= 12;
        }
        if (tierMeta[idx].overCap && idx < tiers.length - 1 && mode !== "cut" && !highFatigue) {
          score -= 22;
        }
        if (idx > 0 && tierMeta[idx - 1].overCap && !tierMeta[idx].overCap && mode !== "cut" && !highFatigue) {
          score += 22;
          reasonTag = "step_up";
        }
        if (t.weight === lastTopW && ex.daysSince <= 6) {
          if (lastWasHard || t.status === "plateau") {
            score -= 14;
          } else if (t.status === "growth" && !tierMeta[idx].overCap) {
            score += 6;
            if (!reasonTag) reasonTag = "keep_progress";
          }
        }
        if (t.status === "plateau") {
          score -= 10;
        } else if (tiers.some(o => o.weight !== t.weight && o.status === "plateau") && !tierMeta[idx].overCap) {
          score += 8;
          if (!reasonTag) reasonTag = "plateau_switch";
        }
        if (mode === "cut") {
          if (t.role === "heavy" || t.role === "volume") score += 7;
          else if (t.role === "bw" && t.daysSince < 21) score -= 4;
        } else if (mode === "bulk") {
          if (t.role === "volume") score += 5;
          else if (t.role === "heavy") score += 4;
        }
        return { tier: t, score, reasonTag };
      });

      scored.sort((a, b) => b.score - a.score);
      const best = scored[0];
      const t = best.tier;
      const lastWLabel = lastTopW > 0 ? `+${fmt(lastTopW)} кг` : "свой вес";

      let why = "";
      if (best.reasonTag === "step_up") {
        why = `На предыдущем весе уже высокий повтор — работаем на ${t.label.toLowerCase()}`;
      } else if (best.reasonTag === "keep_progress") {
        why = `Идёт рост на ${t.label.toLowerCase()} — продолжаем линейно`;
      } else if (best.reasonTag === "plateau_switch") {
        why = "Смена веса после плато";
      } else if (t.weight !== lastTopW && lastWasHard) {
        why = `После тяжёлой с ${lastWLabel}`;
      } else if (t.daysSince >= 14) {
        why = `${t.label} не делал ${t.daysSince} дн.`;
      } else if (t.weight !== lastTopW) {
        why = `Волновое чередование с ${lastWLabel}`;
      }
      return { tier: t, why };
    };

    const buildPrimaryBlock = (ex, tier) => {
      if (tier.isVirtualStep) {
        const basePat = tier.basePat;
        const rawEst = tier.estStepReps ?? estimateStepReps(ex, tier.baseTier.weight, tier.weight, basePat.workReps);
        const targetMax = ex.bucket === "legs" ? 16 : 12;
        const workReps = Math.max(4, Math.min(targetMax, rawEst));
        const rangeLow = Math.max(4, workReps - 1);
        const rangeHigh = Math.min(targetMax, Math.max(rangeLow + 2, workReps + 1));
        const sets = mode === "cut" || highFatigue ? 3 : 4;
        const restSec = restByExercise.get(ex.name.toLowerCase()) || 180;
        return {
          ex,
          tier,
          ref: tier.baseTier.lastFresh,
          kind: "straight",
          weight: tier.weight,
          sets,
          seriesCount: 1,
          setsPerSeries: sets,
          workReps,
          rest: restSec,
          progressivePlus: false,
          strategyTag: "Шаг веса",
          capHint: `На ${tier.baseTier.label.toLowerCase()} уже ~${basePat.workReps} повт. — шаг на ${tier.label.toLowerCase()} (ориентир ${rangeLow}–${rangeHigh} повт.).`
        };
      }

      const ref = tier.lastFresh;
      const pat = analyzeValuesPattern(ref.values, tier.weight, ex.unit);
      const baseRest = restByExercise.get(ex.name.toLowerCase());
      const restSec = pat.kind === "series"
        ? pat.restSec
        : (tier.weight > 0 ? (baseRest || 180) : pat.restSec) + (tier.status === "plateau" ? 30 : 0);

      let sets = ref.setsCount;
      let seriesCount = pat.seriesCount;
      let setsPerSeries = pat.setsPerSeries;
      let workReps = pat.workReps;
      let progressivePlus = false;
      let strategyTag = "Прогрессия";
      let capHint = "";
      let plateauHint = "";

      // Пауза в этом весе: ≥14 дн. — повторяем уровень без прогрессии, ≥28 дн. — возвращаемся с ~90% и меньшим объёмом
      const gapDays = tier.freshDaysSince ?? 0;
      const longGap = gapDays >= 28;
      const holdAfterGap = gapDays >= 14;
      const easy = highFatigue || longGap;
      const easyTag = highFatigue ? lowLoadTag : "Возврат после паузы";
      const gapHint = longGap
        ? `Пауза ${gapDays} дн. — возвращаемся с ~90% прошлого уровня, без прогрессии.`
        : holdAfterGap
          ? `Пауза ${gapDays} дн. — повторяем прошлый уровень без прогрессии.`
          : "";
      const recordHold = tier.isNewRecord && gapDays <= 10;
      const recordHint = "Недавний рекорд — закрепляем уровень без добавления повторов.";

      const catItem = pluginCatalogByName.get(ex.name.toLowerCase());
      const allowsWeight = catItem?.useWeight !== undefined ? catItem.useWeight : ex.unit !== "с";
      const repCap = getRepCeiling(ex, tier, pat);
      const hitRepCap = mode !== "cut" && !holdAfterGap && repCap !== null && pat.workReps >= repCap;
      const nextGlobalWeight = allowsWeight ? (globalWeights.find(w => w > tier.weight) ?? null) : null;
      const canStepNextWeight =
        nextGlobalWeight !== null &&
        estimateStepReps(ex, tier.weight, nextGlobalWeight, pat.workReps) >= 6;

      if (hitRepCap) {
        capHint = canStepNextWeight
          ? `Уже ~${pat.workReps} повт. — для гипертрофии лучше шагнуть на +${fmt(nextGlobalWeight)} кг или усложнить вариант.`
          : `Уже ~${pat.workReps} повт. — вместо лишних повторов усложни вариант (пауза внизу, темп или работа на одной стороне).`;
      }

      if (pat.kind === "series") {
        if (easy) {
          strategyTag = easyTag === "Разгрузка · контроль" ? "Разгрузка серий" : easyTag;
          seriesCount = Math.max(1, Math.min(seriesCount, 2));
          if (longGap) workReps = Math.max(1, Math.round(pat.workReps * 0.9));
        } else if (tier.daysSince >= 14) {
          strategyTag = "Волна · Серии";
        } else if (recordHold) {
          strategyTag = "Закрепление рекорда";
          plateauHint = recordHint;
        } else if (mode === "bulk" || (mode === "maintain" && tier.status !== "drop")) {
          strategyTag = "Прогрессия серий";
          workReps = pat.workReps + 1;
        } else {
          strategyTag = "Удержание серий";
        }
        sets = seriesCount * setsPerSeries;
      } else if (pat.kind === "max_plus_work") {
        const maxS = mode === "cut" || easy ? 4 : 5;
        const minS = 3;
        const baseS = easy ? Math.max(3, (tier.medianSets || sets) - 1) : (tier.medianSets || sets);
        sets = Math.max(minS, Math.min(maxS, baseS));
        const volumeRaised = sets > (tier.medianSets || ref.setsCount);

        if (easy) {
          strategyTag = easyTag;
          if (longGap) workReps = Math.max(1, Math.round(pat.workReps * 0.9));
        } else if (mode === "cut") {
          strategyTag = "Удержание силы";
        } else if (hitRepCap) {
          strategyTag = canStepNextWeight ? `Пора на +${fmt(nextGlobalWeight)} кг` : "Усложнить вариант";
        } else if (holdAfterGap) {
          strategyTag = "Возврат после паузы";
        } else if (tier.status === "drop") {
          strategyTag = "Возврат уровня";
        } else if (tier.status === "plateau") {
          if (sets < maxS) {
            sets += 1;
            strategyTag = "Пробой плато · +подход";
            plateauHint = "Плато 3+ сессий — пробиваем дополнительным рабочим подходом и отдыхом +30 с.";
          } else {
            sets = Math.max(minS, sets - 1);
            strategyTag = "Пробой плато · пауза";
            plateauHint = "Плато 3+ сессий — −1 подход, но с паузой 1–2 с в нижней точке.";
          }
        } else if (recordHold) {
          strategyTag = "Закрепление рекорда";
          plateauHint = recordHint;
        } else {
          strategyTag = "Выравнивание рабочих";
          if (!volumeRaised) workReps = pat.workReps + 1;
        }
        setsPerSeries = sets;
      } else {
        const maxS = mode === "cut" || easy ? 4 : 5;
        const minS = 3;
        const baseS = easy ? Math.max(3, (tier.medianSets || sets) - 1) : (tier.medianSets || sets);
        sets = Math.max(minS, Math.min(maxS, baseS));
        const volumeRaised = sets > (tier.medianSets || ref.setsCount);

        if (easy) {
          strategyTag = easyTag;
          if (longGap) workReps = Math.max(1, Math.round(pat.workReps * 0.9));
        } else if (mode === "cut") {
          strategyTag = "Удержание силы";
        } else if (hitRepCap) {
          strategyTag = canStepNextWeight ? `Пора на +${fmt(nextGlobalWeight)} кг` : "Усложнить вариант";
        } else if (holdAfterGap) {
          strategyTag = "Возврат после паузы";
        } else if (tier.status === "drop") {
          strategyTag = "Возврат уровня";
          if (tier.prevFresh) workReps = Math.max(workReps, Math.round(tier.prevFresh.avg));
        } else if (tier.status === "plateau") {
          if (sets < maxS) {
            sets += 1;
            strategyTag = "Пробой плато · +подход";
            plateauHint = "Плато 3+ сессий — держим те же повторы, но добавляем подход и +30 с отдыха.";
          } else {
            sets = Math.max(minS, sets - 1);
            strategyTag = "Пробой плато · пауза";
            plateauHint = "Плато 3+ сессий — −1 подход, но с паузой 1–2 с в нижней точке.";
          }
        } else if (recordHold) {
          strategyTag = "Закрепление рекорда";
          plateauHint = recordHint;
        } else {
          if (volumeRaised) {
            strategyTag = "Прогрессия объёма";
          } else {
            strategyTag = mode === "bulk" ? "Прогрессия объёма" : "Прогрессия повторов";
            workReps = pat.workReps + (ex.unit === "с" ? getTimedStep(pat.workReps, false) : 1);
            progressivePlus = true;
          }
        }
        setsPerSeries = sets;
      }

      return {
        ex,
        tier,
        ref,
        kind: pat.kind,
        weight: tier.weight,
        sets,
        seriesCount,
        setsPerSeries,
        workReps,
        baseReps: pat.workReps,
        rest: restSec,
        progressivePlus,
        strategyTag,
        capHint,
        plateauHint,
        gapHint
      };
    };

    const buildGroupForExercise = (ex, tagOverride = null, whyOverride = null) => {
      if (!ex.tiers || !ex.tiers.length) return null;
      const availableTiers = [...ex.tiers];
      const heaviestTier = ex.tiers[ex.tiers.length - 1];
      const heaviestPat = analyzeValuesPattern(heaviestTier.lastFresh.values, heaviestTier.weight, ex.unit);
      const catItem = pluginCatalogByName.get(ex.name.toLowerCase());
      const allowsWeight = catItem?.useWeight !== undefined ? catItem.useWeight : ex.unit !== "с";
      const heaviestCap = getRepCeiling(ex, heaviestTier, heaviestPat);
      const nextStepW =
        allowsWeight && heaviestCap !== null && heaviestPat.workReps >= heaviestCap && heaviestTier.freshDaysSince <= 21
          ? (globalWeights.find(w => w > heaviestTier.weight) ?? null)
          : null;

      let virtualStepTier = null;
      if (nextStepW !== null) {
        const estStepReps = estimateStepReps(ex, heaviestTier.weight, nextStepW, heaviestPat.workReps);
        if (estStepReps >= 4) {
          virtualStepTier = {
            weight: nextStepW,
            label: `+${fmt(nextStepW)} кг`,
            isVirtualStep: true,
            estStepReps,
            baseTier: heaviestTier,
            basePat: heaviestPat,
            lastFresh: heaviestTier.lastFresh,
            lastAny: heaviestTier.lastAny,
            daysSince: 0,
            status: "steady"
          };
          availableTiers.push(virtualStepTier);
        }
      }

      const { tier: histRecTier, why: recWhy } = pickRecommendedTier(ex);
      const autoRecommendStep = Boolean(
        virtualStepTier &&
        virtualStepTier.estStepReps >= 6 &&
        histRecTier.weight === heaviestTier.weight &&
        mode !== "cut" &&
        !highFatigue
      );
      const recTier = autoRecommendStep ? virtualStepTier : histRecTier;
      const overrideW = advTierOverrides.get(ex.key);
      const activeTier = availableTiers.find(t => t.weight === overrideW) || recTier;
      const primary = buildPrimaryBlock(ex, activeTier);

      let whyText = "";
      if (whyOverride) {
        whyText = whyOverride;
      } else if (activeTier.isVirtualStep) {
        whyText = primary.capHint;
      } else if (autoRecommendStep && activeTier.weight === heaviestTier.weight) {
        whyText = `На ${activeTier.label.toLowerCase()} уже ~${heaviestPat.workReps} повт. — для роста лучше выбрать ${recTier.label.toLowerCase()}.`;
      } else if (primary.capHint) {
        whyText = primary.capHint;
      } else if (primary.gapHint) {
        whyText = primary.gapHint;
      } else if (primary.plateauHint) {
        whyText = primary.plateauHint;
      } else if (activeTier.weight === recTier.weight) {
        whyText = recWhy;
      } else if (activeTier.daysSince >= 14) {
        whyText = `${activeTier.label} не делал ${activeTier.daysSince} дн.`;
      }

      const strategyTag = tagOverride || (
        autoRecommendStep && activeTier.weight === heaviestTier.weight
          ? "Потолок повторов"
          : primary.strategyTag
      );

      return {
        ex,
        availableTiers,
        activeTier,
        recommendedTier: recTier,
        whyText,
        strategyTag,
        blocks: [primary]
      };
    };

    const buildExtraGroup = (ex, strategyTag, whyText, isAutoAdded = false) => {
      const tier = [...ex.tiers].sort((a, b) => a.daysSince - b.daysSince)[0];
      const ref = tier.lastFresh;
      const baseSets = Math.max(3, Math.min(highFatigue ? 3 : 4, ref.setsCount || 3));
      const medWork = Math.max(1, Math.round(medianNum(ref.values)));
      const step = ex.unit === "с" ? getTimedStep(medWork, false) : 1;
      const addProg = mode !== "cut" && !highFatigue && tier.status !== "drop" && tier.freshDaysSince < 14 && baseSets <= (ref.setsCount || 3);
      const workReps = medWork + (addProg ? step : 0);
      const restSec =
        restByExercise.get(ex.name.toLowerCase()) ||
        (ex.role === "skill_static" ? 120 : 90);
      return {
        ex,
        availableTiers: ex.tiers,
        activeTier: tier,
        recommendedTier: tier,
        whyText,
        strategyTag,
        noAutoExpand: true,
        isAutoAdded,
        blocks: [
          {
            ex,
            tier,
            ref,
            kind: "straight",
            weight: tier.weight,
            sets: baseSets,
            seriesCount: 1,
            setsPerSeries: baseSets,
            workReps,
            baseReps: medWork,
            rest: restSec,
            progressivePlus: addProg,
            strategyTag
          }
        ]
      };
    };

    const buildCuratedGroup = (tpl) => {
      const sets = highFatigue || mode === "cut" ? Math.min(3, tpl.sets) : tpl.sets;
      const exStub = {
        key: `${tpl.name}|Основной`,
        name: tpl.name,
        variant: "Основной",
        displayName: tpl.name,
        unit: tpl.unit,
        bucket: classifyExerciseBucket(tpl.name)
      };
      return {
        ex: exStub,
        availableTiers: [],
        activeTier: { weight: 0, lastFresh: null },
        recommendedTier: { weight: 0 },
        whyText: tpl.why,
        strategyTag: tpl.tag,
        noAutoExpand: true,
        isAutoAdded: true,
        blocks: [
          {
            ex: exStub,
            tier: null,
            ref: null,
            kind: "straight",
            weight: 0,
            sets,
            seriesCount: 1,
            setsPerSeries: sets,
            workReps: tpl.workReps,
            rest: restByExercise.get(tpl.name.toLowerCase()) || tpl.rest,
            progressivePlus: false,
            strategyTag: tpl.tag
          }
        ]
      };
    };

    // Собираем базовые планы по выбранным упражнениям
    const plannedGroups = [];
    for (const ex of selectedExercises) {
      const grp = buildGroupForExercise(ex);
      if (grp) plannedGroups.push(grp);
    }

    const hasPatternConflict = (name, variant = "") => {
      const cleanVar = variant && variant !== "Основной" ? variant : "Основной";
      const targetKey = `${String(name || "").toLowerCase()}|${cleanVar.toLowerCase()}`;
      const targetPat = getMovementPattern(name, variant);
      return plannedGroups.some(g => {
        const gVar = g.ex.variant && g.ex.variant !== "Основной" ? g.ex.variant : "Основной";
        const gKey = `${String(g.ex.name || "").toLowerCase()}|${gVar.toLowerCase()}`;
        return gKey === targetKey || getMovementPattern(g.ex.name, g.ex.variant) === targetPat;
      });
    };
    const allCurrentBlocks = () => plannedGroups.flatMap(g => g.blocks);

    // Скилл-статика в начало (если есть в недавней истории)
    const matchingSkill = skillStaticExercises
      .filter(ex => {
        if (ex.daysSince < 2) return false;
        if (!(ex.recent90Count >= 2 || ex.daysSince <= 21)) return false;
        const prim = getMusclesForExercise(ex.name, ex.variant).primary || [];
        if (chosenFocus === "pull") return prim.includes("Спина");
        if (chosenFocus === "push") return prim.includes("Грудь") || prim.includes("Плечи") || prim.includes("Трицепс");
        if (chosenFocus === "upper_mix") return prim.includes("Спина") || prim.includes("Грудь") || prim.includes("Плечи");
        return false;
      })
      .sort((a, b) => b.daysSince - a.daysSince || b.recent90Count - a.recent90Count)[0];

    if (matchingSkill && !hasPatternConflict(matchingSkill.name, matchingSkill.variant)) {
      plannedGroups.unshift(buildExtraGroup(matchingSkill, "Скилл · в начале", ""));
    }

    // Добор сбалансированной тренировки до ≥ 45 мин (при разгрузке — до ~32 мин) разными паттернами движений
    const MIN_WORKOUT_MIN = highFatigue ? 32 : 45;
    const MAX_EXERCISES = highFatigue ? 3 : 4;
    const hasPluginCatalog = pluginCatalogByName.size > 0;
    const isAllowedInCatalog = (name) => !hasPluginCatalog || pluginCatalogByName.has(String(name || "").toLowerCase());
    const exListByLowerName = new Map();
    for (const e of exercises) {
      const k = e.name.toLowerCase();
      if (!exListByLowerName.has(k)) exListByLowerName.set(k, []);
      exListByLowerName.get(k).push(e);
    }

    const simVol14 = { ...vol14 };
    const simDirectVol14 = { ...directVol14 };
    const applyGroupToSimVol = (grp) => {
      if (!grp?.ex) return;
      const eff = grp.blocks.reduce(
        (s, b) => s + (b.kind === "series" ? b.seriesCount + Math.max(0, b.sets - b.seriesCount) * 0.45 : b.sets),
        0
      );
      const mInfo = getMusclesForExercise(grp.ex.name, grp.ex.variant);
      for (const m of mInfo.primary || []) {
        if (m in simVol14) {
          simVol14[m] += eff / 2;
          simDirectVol14[m] += eff / 2;
        }
      }
      for (const m of mInfo.secondary || []) {
        if (m in simVol14) simVol14[m] += (eff * 0.5) / 2;
      }
    };
    for (const grp of plannedGroups) applyGroupToSimVol(grp);

    // Динамический подбор упражнений из каталога my-workout-companion под отстающие или незакрытые группы мышц
    const pickPluginCatalogBalance = () => {
      if (!hasPluginCatalog) return null;
      const focusMuscles = {
        push: ["Плечи", "Грудь", "Трицепс", "Кор"],
        pull: ["Бицепс", "Спина", "Хват", "Кор"],
        legs: ["Ноги", "Кор"],
        upper_mix: ["Плечи", "Бицепс", "Спина", "Грудь", "Кор", "Хват"]
      }[chosenFocus] || ["Кор", "Хват"];

      const forbiddenPrimary = {
        legs: ["Спина", "Грудь", "Плечи", "Трицепс", "Бицепс"],
        pull: ["Ноги", "Грудь", "Трицепс", "Плечи"],
        push: ["Ноги", "Спина", "Бицепс"],
        upper_mix: ["Ноги"]
      }[chosenFocus] || [];

      const candidates = [];
      for (const item of pluginCatalog) {
        if (!item?.name || CARDIO_NAME_RE.test(item.name)) continue;
        if (hasPatternConflict(item.name)) continue;
        const histList = exListByLowerName.get(item.name.toLowerCase()) || [];
        if (histList.some(h => h.daysSince < 2)) continue;
        const histEx = histList.find(h => h.variant === "Основной") || null;

        const mInfo = getMusclesForExercise(item.name);
        const prim = mInfo.primary || [];
        if (!prim.length) continue;
        if (prim.some(m => forbiddenPrimary.includes(m))) continue;

        const isSec = item.unit === "с" || item.field === "секунды";
        const unit = isSec ? "с" : "повт.";
        const bucket = classifyExerciseBucket(item.name);
        const role = resolveExerciseRole(item.name, unit, bucket, isSec ? 20 : 10);
        if (highFatigue && (role === "strength" || role === "skill_static")) continue;

        let score = 0;
        let closedMuscle = "";
        for (const m of prim) {
          if (!focusMuscles.includes(m)) continue;
          const minT = HEALTH_MUSCLE_TARGETS[m]?.min || 6;
          if ((simDirectVol14[m] || 0) === 0) {
            score += 12;
            if (!closedMuscle) closedMuscle = m;
          } else if ((simVol14[m] || 0) < minT) {
            score += 7;
            if (!closedMuscle) closedMuscle = m;
          } else {
            score += 1.5;
          }
        }
        if (score < 7) continue; // из каталога берем только то, что реально закрывает пробел или недобор

        candidates.push({ item, histEx, score, closedMuscle, unit, isSec, role });
      }

      candidates.sort((a, b) => b.score - a.score);
      const best = candidates[0];
      if (!best) return null;

      const reasonTxt = best.closedMuscle
        ? `Из каталога — закрывает прямую работу на «${best.closedMuscle}».`
        : "Из каталога — дополняет баланс тренировки.";

      if (best.histEx && best.histEx.tiers.length > 0) {
        const grp = best.histEx.role === "strength"
          ? buildGroupForExercise(best.histEx, `Баланс · ${best.closedMuscle || "каталог"}`, reasonTxt)
          : buildExtraGroup(best.histEx, `Баланс · ${best.closedMuscle || "каталог"}`, reasonTxt, true);
        if (grp) {
          grp.isAutoAdded = true;
          return { grp, isSkill: best.role === "skill_static" };
        }
      }

      const grp = buildCuratedGroup({
        name: best.item.name,
        unit: best.unit,
        sets: best.role === "strength" ? 4 : 3,
        workReps: best.isSec ? 20 : 10,
        rest: best.item.defaultRest || (best.isSec ? 90 : 120),
        tag: best.role === "skill_static" ? "Скилл · в начале" : `Баланс · ${best.closedMuscle || "каталог"}`,
        why: reasonTxt
      });
      return { grp, isSkill: best.role === "skill_static" };
    };

    const curatedByFocus = {
      push: [
        { name: "Отжимания на кольцах", unit: "повт.", sets: 4, workReps: 12, rest: 120, tag: "Баланс · жим", why: "Горизонтальный жим в пару к брусьям — догружает грудь и стабилизаторы." },
        { name: "Уголок на паралетсах", unit: "с", sets: 4, workReps: 20, rest: 90, tag: "Добивка · кор", why: "Прямая работа на кор и переднюю дельту — закрывает пробел в балансе." }
      ],
      pull: [
        { name: "Передний вис", unit: "с", sets: 4, workReps: 10, rest: 120, isSkill: true, tag: "Скилл · в начале", why: "Статическая нагрузка на широчайшие и кор — ставится в начало на свежую ЦНС." },
        { name: "Уголок на турнике", unit: "с", sets: 4, workReps: 20, rest: 90, tag: "Добивка · кор", why: "Прямая нагрузка на кор и хват в конце тягового дня." },
        { name: "Вис на турнике", unit: "с", sets: 3, workReps: 45, rest: 90, tag: "Добивка · хват", why: "Укрепление хвата и декомпрессия плеч после тяг." }
      ],
      legs: [
        { name: "Подъёмы на носки", unit: "повт.", sets: 4, workReps: 20, rest: 90, tag: "Добивка · икры", why: "Закрывает голень в день ног без лишней усталости ЦНС." },
        { name: "Уголок на турнике", unit: "с", sets: 4, workReps: 20, rest: 90, tag: "Добивка · кор", why: "Прямая работа на кор и хват, пока ноги отдыхают." }
      ],
      upper_mix: pull.weeklyVol <= push.weeklyVol
        ? [
            { name: "Уголок на турнике", unit: "с", sets: 4, workReps: 20, rest: 90, tag: "Добивка · кор", why: "Прямая работа на кор и хват без лишней нагрузки на жимы." },
            { name: "Вис на турнике", unit: "с", sets: 3, workReps: 45, rest: 90, tag: "Добивка · хват", why: "Укрепление хвата и разгрузка плеч после верха." },
            { name: "Отжимания на кольцах", unit: "повт.", sets: 4, workReps: 12, rest: 120, tag: "Баланс · жим", why: "Горизонтальный жим для завершения объёма верха." }
          ]
        : [
            { name: "Отжимания на кольцах", unit: "повт.", sets: 4, workReps: 12, rest: 120, tag: "Баланс · жим", why: "Горизонтальный жим — подтягивает отстающий жимовой объём." },
            { name: "Уголок на паралетсах", unit: "с", sets: 4, workReps: 20, rest: 90, tag: "Добивка · кор", why: "Прямая работа на кор в конце тренировки верха." },
            { name: "Вис на турнике", unit: "с", sets: 3, workReps: 45, rest: 90, tag: "Добивка · хват", why: "Прямая нагрузка на хват и предплечья." }
          ]
    };

    const getExtraMainCandidates = () => {
      if (chosenFocus === "push") return push.allPool || [];
      if (chosenFocus === "pull") return pull.allPool || [];
      if (chosenFocus === "legs") return legs.allPool || [];
      return pull.weeklyVol <= push.weeklyVol
        ? [...(pull.allPool || []), ...(push.allPool || [])]
        : [...(push.allPool || []), ...(pull.allPool || [])];
    };

    const matchesFocusAccessory = (ex) => {
      if (ex.daysSince < 2) return false;
      const mInfo = getMusclesForExercise(ex.name, ex.variant);
      const prim = mInfo.primary || [];
      const sec = mInfo.secondary || [];
      if (chosenFocus === "legs") return prim.includes("Кор") || prim.includes("Ноги") || sec.includes("Ноги");
      if (chosenFocus === "pull") return prim.includes("Хват") || prim.includes("Кор") || prim.includes("Бицепс");
      if (chosenFocus === "push") return prim.includes("Кор") || prim.includes("Плечи");
      return prim.includes("Кор") || prim.includes("Хват") || prim.includes("Плечи") || prim.includes("Бицепс");
    };

    let addedSecondMain = false;
    for (let step = 0; step < 5; step++) {
      if (estimateSessionMinutes(allCurrentBlocks()) >= MIN_WORKOUT_MIN) break;
      if (plannedGroups.length >= MAX_EXERCISES) break;

      // 1) Второе базовое упражнение другого паттерна из истории (пропускаем при разгрузке)
      if (!highFatigue && !addedSecondMain && plannedGroups.filter(g => !g.noAutoExpand).length < 2) {
        const extraMain = rankForRotation(getExtraMainCandidates()).find(ex => !hasPatternConflict(ex.name, ex.variant));
        if (extraMain) {
          const grp = buildGroupForExercise(extraMain, "Второе базовое");
          if (grp) {
            grp.isAutoAdded = true;
            plannedGroups.push(grp);
            applyGroupToSimVol(grp);
            addedSecondMain = true;
            continue;
          }
        }
      }

      // 2) Упражнение из каталога my-workout-companion, закрывающее пробел по мышцам
      const catalogPick = pickPluginCatalogBalance();
      if (catalogPick) {
        if (catalogPick.isSkill) plannedGroups.unshift(catalogPick.grp);
        else plannedGroups.push(catalogPick.grp);
        applyGroupToSimVol(catalogPick.grp);
        continue;
      }

      // 3) Добивка из истории (кор / хват / икры / плечи / бицепс) без дублирования паттерна
      const histAcc = accessoryExercises
        .filter(ex => matchesFocusAccessory(ex) && !hasPatternConflict(ex.name, ex.variant))
        .sort((a, b) => b.daysSince - a.daysSince || b.totalSessions - a.totalSessions)[0];
      if (histAcc) {
        const grp = buildExtraGroup(histAcc, "Добивка", "Из истории — закрывает объём и баланс сессии.", true);
        plannedGroups.push(grp);
        applyGroupToSimVol(grp);
        continue;
      }

      // 4) Резервный шаблон из реально существующих в каталоге упражнений
      const curatedPool = (curatedByFocus[chosenFocus] || curatedByFocus.upper_mix)
        .filter(tpl => isAllowedInCatalog(tpl.name));
      const nextTpl = curatedPool.find(tpl => !hasPatternConflict(tpl.name));
      if (nextTpl) {
        const grp = buildCuratedGroup(nextTpl);
        if (nextTpl.isSkill) plannedGroups.unshift(grp);
        else plannedGroups.push(grp);
        applyGroupToSimVol(grp);
        continue;
      }

      break;
    }

    // Если после подбора упражнений всё равно чуть ниже цели — мягко добираем максимум по 1 подходу (не на разгрузке)
    if (!highFatigue) {
      const padMaxSets = mode === "cut" ? 4 : 5;
      for (let pad = 0; pad < 3; pad++) {
        if (estimateSessionMinutes(allCurrentBlocks()) >= MIN_WORKOUT_MIN) break;
        const targetBlock = allCurrentBlocks()
          .filter(b => b.kind === "straight" && b.sets < padMaxSets)
          .sort((a, b) => a.sets - b.sets)[0];
        if (!targetBlock) break;
        targetBlock.sets += 1;
        targetBlock.setsPerSeries = targetBlock.sets;
        // Объём вырос — повторы не добавляем одновременно
        if (targetBlock.progressivePlus && targetBlock.baseReps != null) {
          targetBlock.workReps = targetBlock.baseReps;
          targetBlock.progressivePlus = false;
        }
      }
    }

    // Верхний потолок длительности: сначала убираем автодобавленные добивки, и только потом режем серии основы
    for (let trim = 0; trim < 6; trim++) {
      if (estimateSessionMinutes(allCurrentBlocks()) <= 68 || plannedGroups.length < 2) break;
      const autoIdx = [...plannedGroups].map((g, i) => ({ g, i })).reverse().find(x => x.g.isAutoAdded)?.i;
      if (autoIdx !== undefined) {
        plannedGroups.splice(autoIdx, 1);
        continue;
      }
      const longestSeries = plannedGroups
        .filter(g => !g.noAutoExpand)
        .flatMap(g => g.blocks)
        .filter(b => b.seriesCount >= 2)
        .sort((a, b) => b.sets - a.sets)[0];
      if (!longestSeries) break;
      longestSeries.seriesCount -= 1;
      longestSeries.sets = longestSeries.seriesCount * longestSeries.setsPerSeries;
    }

    const totalEstMin = estimateSessionMinutes(allCurrentBlocks());
    const totalPlannedSets = allCurrentBlocks().reduce((s, b) => s + b.sets, 0);

    const items = [];
    const presetPlan = [];

    for (const g of plannedGroups) {
      const uiBlocks = g.blocks.map(b => {
        const f = formatBlockUI(b, g.ex.unit);
        const seriesTotal = Math.max(1, b.seriesCount || 1);
        const setsPerCard = seriesTotal > 1 ? b.setsPerSeries : b.sets;
        for (let sIdx = 0; sIdx < seriesTotal; sIdx++) {
          presetPlan.push({
            name: g.ex.name,
            ...(g.ex.variant && g.ex.variant !== "Основной" ? { variant: g.ex.variant } : {}),
            weight: b.weight,
            sets: setsPerCard,
            target: f.target,
            rest: b.rest
          });
        }
        return f;
      });

      const ref = g.activeTier?.lastFresh || null;
      const prevValsTxt = ref ? ref.values.map(fmt).join("·") : "";
      const loadSummary = g.blocks
        .map(b => {
          const wTxt = b.weight > 0 ? `+${fmt(b.weight)} кг` : "Свой вес";
          return b.seriesCount > 1 ? `${wTxt} ${b.seriesCount}×${b.setsPerSeries}` : `${wTxt} × ${b.sets}`;
        })
        .join(" → ");

      items.push({
        exKey: g.ex.key,
        name: g.ex.name,
        displayName: g.ex.displayName,
        strategyTag: g.strategyTag,
        whyText: g.whyText,
        loadSummary,
        uiBlocks,
        subText: ref
          ? `Прошлый раз (${ref.date.toFormat("dd.MM")}): ${prevValsTxt} = ${fmt(ref.total)} ${g.ex.unit}`
          : "",
        tiers: g.availableTiers || [],
        selectedWeight: g.activeTier.weight,
        recommendedWeight: g.recommendedTier.weight
      });
    }

    const focusTitles = {
      legs: { short: "Ноги", full: "Сегодня: Ноги" },
      pull: { short: "Верх · Тяги", full: "Сегодня: Верх (тяги)" },
      push: { short: "Верх · Жимы", full: "Сегодня: Верх (жимы)" },
      upper_mix: { short: "Верх", full: "Сегодня: Верх (тяги + жимы)" }
    };
    const metaTitle = focusTitles[chosenFocus] || { short: "Тренировка", full: "План на сегодня" };
    const finalReason = highFatigueByDiff
      ? `Сложность за 14 дн. ${fmt(Math.round(avgRecentDiff * 10) / 10)}/5 — держим спокойный объём без отказа. ${reason}`.trim()
      : highFatigueByLoad
        ? `Плотная нагрузка за 7 дн. (${recent7Strength.length} тр.) — держим спокойный объём без отказа. ${reason}`.trim()
        : returningFromBreak
          ? `Перерыв ${lastStrengthAgo} дн. — возвращаемся мягко: −1 подход и без прогрессии. ${reason}`.trim()
          : reason;

    return {
      kind: "workout",
      shortLabel: metaTitle.short,
      title: metaTitle.full,
      reason: finalReason,
      estMinutes: totalEstMin,
      totalSets: totalPlannedSets,
      items,
      presetPlan
    };
  };

  const renderWorkoutInsights = () => {
    const mode = sharedCtx?.goalConfig?.mode || "maintain";
    const targets = resolveGoalTargets(mode, sharedCtx?.tdeeInfo, sharedCtx?.lastWeightKg, sharedCtx?.goalConfig);
    wiPanel.style.setProperty("--dh-block-accent", targets.accent);
    wiBody.replaceChildren();

    const periodStart = today.minus({ days: wiPeriod - 1 });
    const periodItems = all.filter(g => g.date && g.date >= periodStart && g.date <= today);
    const periodSessions = new Map(periodItems.map(g => [g.path, g]));
    const weeks = wiPeriod / 7;

    const diffs = [...periodSessions.values()]
      .map(s => s.difficulty)
      .filter(d => typeof d === "number" && d >= 1 && d <= 5);
    const avgDifficulty = average(diffs);

    const baseRec = buildTodayRecommendation(mode, advFocusOverride);
    const basePlanSig = `${todayISO}|${mode}|${advFocusOverride}|${baseRec.kind}|${baseRec.items.map(i => `${i.exKey || i.name}:${i.selectedWeight ?? 0}:${i.loadSummary || ""}`).join(";")}`;
    const activeAiAdj = baseRec.kind === "workout" ? (advAiPlans.get(basePlanSig) || null) : null;

    const estimatePresetPlanMinutes = (plan) => {
      if (!Array.isArray(plan) || !plan.length) return 0;
      let total = 8;
      for (const p of plan) {
        const sets = Math.max(1, Number(p.sets) || 1);
        const rest = Math.max(30, Number(p.rest) || 120);
        const targetStr = String(p.target || "");
        const isSec = /с$/i.test(targetStr);
        const numVal = parseFloat(targetStr.replace(",", ".").replace(/[^\d.]/g, "")) || (isSec ? 25 : 10);
        const workMin = isSec ? Math.max(10, numVal) / 60 : Math.min(2.0, Math.max(0.5, numVal * 0.05));
        total += sets * (rest / 60 + workMin);
      }
      total += Math.max(0, plan.length - 1) * 4;
      return Math.round(total);
    };

    const rec = (() => {
      if (!activeAiAdj || !Array.isArray(activeAiAdj.plan) || !activeAiAdj.plan.length) return baseRec;
      const grouped = new Map();
      for (const p of activeAiAdj.plan) {
        const varPart = p.variant && p.variant !== "Основной" ? p.variant : "";
        const gKey = `${p.name}|${varPart}`;
        if (!grouped.has(gKey)) {
          grouped.set(gKey, {
            exKey: gKey,
            name: p.name,
            displayName: varPart ? `${p.name} (${varPart})` : p.name,
            strategyTag: activeAiAdj.direction === "easier" ? "ИИ · легче" : "ИИ · сложнее",
            whyText: "",
            uiBlocks: [],
            subText: "",
            tiers: [],
            selectedWeight: p.weight,
            recommendedWeight: p.weight
          });
        }
        const wLabel = p.weight > 0 ? `+${fmt(p.weight)} кг` : "Свой вес";
        const targetTxt = String(p.target || "").trim();
        const isSec = /с$/i.test(targetTxt);
        const wPrefix = p.weight === 0 && isSec ? "" : `${wLabel} · `;
        const targetFmt = /max/i.test(targetTxt)
          ? `(${targetTxt})`
          : isSec
            ? `по ~${targetTxt}`
            : `по ~${targetTxt} повт.`;
        grouped.get(gKey).uiBlocks.push({
          left: `${wPrefix}${p.sets} подх. ${targetFmt}`,
          right: `отдых ${formatRestShort(p.rest)}`
        });
      }
      return {
        ...baseRec,
        estMinutes: estimatePresetPlanMinutes(activeAiAdj.plan),
        totalSets: activeAiAdj.plan.reduce((s, p) => s + (Number(p.sets) || 0), 0),
        items: [...grouped.values()],
        presetPlan: activeAiAdj.plan,
        aiAdjusted: activeAiAdj
      };
    })();

    wiSummaryMeta.textContent = `Сегодня: ${rec.shortLabel}`;

    // Верхняя строка: период (14д / 30д) + бейдж сложности
    const topRow = wiBody.createDiv({ cls: "dh-seg-row" });
    const pGroup = topRow.createDiv({ cls: "dh-seg-group" });
    [14, 30].forEach(days => {
      const b = pGroup.createEl("button", {
        cls: "dh-seg-item" + (wiPeriod === days ? " is-active" : ""),
        text: `${days} дн.`,
        attr: { type: "button" }
      });
      b.onclick = () => {
        if (wiPeriod === days) return;
        wiPeriod = days;
        persistWiState();
        renderWorkoutInsights();
      };
    });

    const topMeta = topRow.createDiv({ cls: "dh-wi-top-meta" });
    const diffCount = diffs.length;
    const diffPill = topMeta.createSpan({
      cls: "dh-goal-pill",
      attr: {
        title: diffCount === 0
          ? "Оценка сложности пока не выставлялась"
          : diffCount < 3
            ? `Оценено тренировок за ${wiPeriod} дн.: ${diffCount}. Авторазгрузка включается от 3 оценённых тренировок.`
            : `Средняя сложность по ${diffCount} оценённым тренировкам за ${wiPeriod} дн.`
      }
    });
    diffPill.createSpan({ text: "Сложность: " });
    diffPill.createEl("strong", {
      text: avgDifficulty !== null
        ? `${fmt(Math.round(avgDifficulty * 10) / 10)}/5${diffCount < 3 ? ` · ${diffCount} тр.` : ""}`
        : "—"
    });

    // 1. Карточка советника «План на сегодня»
    const advCard = wiBody.createDiv({ cls: "dh-adv-card" });
    const advAccent = rec.kind === "done"
      ? "var(--color-green, #4aab80)"
      : rec.kind === "rest"
        ? "var(--color-blue, #599ed6)"
        : targets.accent;
    advCard.style.setProperty("--adv-accent", advAccent);

    const advHead = advCard.createDiv({ cls: "dh-adv-head" });
    const advTitleCol = advHead.createDiv({ cls: "dh-adv-title-col" });
    const advTitle = advTitleCol.createDiv({ cls: "dh-adv-title" });
    const advIcon = rec.kind === "done" ? "check-circle" : rec.kind === "rest" ? "moon" : "flame";
    renderHealthIcon(advTitle, advIcon, "dh-icon dh-icon-sm");
    advTitle.createSpan({ text: rec.title });
    if (rec.estMinutes && rec.totalSets) {
      advTitle.createSpan({
        cls: "dh-adv-dur-pill",
        text: `~${rec.estMinutes} мин · ${rec.totalSets} подх.`
      });
    }
    if (rec.aiAdjusted) {
      const adjBadge = advTitle.createSpan({
        cls: "dh-ai-pill-tag",
        attr: rec.aiAdjusted.model ? { title: `Модель: ${rec.aiAdjusted.model}` } : {}
      });
      renderHealthIcon(adjBadge, "sparkles", "dh-icon dh-icon-sm");
      adjBadge.createSpan({ text: rec.aiAdjusted.direction === "easier" ? "ИИ · легче" : "ИИ · сложнее" });
    }
    if (rec.reason && !rec.aiAdjusted) {
      advTitleCol.createDiv({ cls: "dh-adv-reason", text: rec.reason });
    }

    // Переключатель фокуса: Авто / Верх / Ноги
    const focusSeg = advHead.createDiv({ cls: "dh-seg-group" });
    [
      { val: "auto", label: "Авто" },
      { val: "upper", label: "Верх" },
      { val: "legs", label: "Ноги" }
    ].forEach(opt => {
      const btn = focusSeg.createEl("button", {
        cls: "dh-seg-item" + (advFocusOverride === opt.val ? " is-active" : ""),
        text: opt.label,
        attr: { type: "button" }
      });
      btn.onclick = () => {
        if (advFocusOverride === opt.val) return;
        advFocusOverride = opt.val;
        renderWorkoutInsights();
      };
    });

    if (rec.items.length > 0) {
      const itemsWrap = advCard.createDiv({ cls: "dh-adv-items" });
      rec.items.forEach(item => {
        const row = itemsWrap.createDiv({ cls: "dh-adv-item is-stack" });

        const top = row.createDiv({ cls: "dh-adv-item-top" });
        const titleWrap = top.createDiv({ cls: "dh-adv-item-title-wrap" });
        titleWrap.createSpan({ cls: "dh-adv-item-name", text: item.displayName || item.name });
        if (item.strategyTag) {
          titleWrap.createSpan({ cls: "dh-adv-tag", text: item.strategyTag });
        }

        if (item.uiBlocks && item.uiBlocks.length > 0) {
          const blocksWrap = row.createDiv({ cls: "dh-adv-blocks" });
          item.uiBlocks.forEach(bl => {
            const line = blocksWrap.createDiv({ cls: "dh-adv-block-line" });
            line.createSpan({ cls: "dh-adv-block-left", text: bl.left });
            line.createSpan({ cls: "dh-adv-block-right", text: bl.right });
          });
        }
        if (item.whyText) {
          row.createDiv({ cls: "dh-adv-item-sub", text: item.whyText });
        }
        if (item.subText) {
          row.createDiv({ cls: "dh-adv-hist", text: item.subText });
        }

        if (item.tiers && item.tiers.length > 1) {
          const tiersRow = row.createDiv({ cls: "dh-adv-tiers" });
          item.tiers.forEach(t => {
            const isSel = t.weight === item.selectedWeight;
            const isRec = t.weight === item.recommendedWeight;
            const btn = tiersRow.createEl("button", {
              cls: "dh-adv-tier-btn" + (isSel ? " is-active" : "") + (t.isVirtualStep ? " is-virtual" : ""),
              text: t.label + (isRec ? " · рек." : t.isVirtualStep ? " · шаг" : ""),
              attr: {
                type: "button",
                title: t.isVirtualStep
                  ? "Переход на следующий вес с пересчётом повторений в рабочий диапазон"
                  : `Последний раз: ${t.lastAny.date.toFormat("dd.MM")} (${t.daysSince} дн. назад)`
              }
            });
            btn.onclick = () => {
              const key = item.exKey || item.name;
              if (advTierOverrides.get(key) === t.weight) return;
              advTierOverrides.set(key, t.weight);
              renderWorkoutInsights();
            };
          });
        }
      });

      }

    if (rec.aiAdjusted?.note) {
      const noteEl = advCard.createDiv({ cls: "dh-adv-ai-note" });
      renderHealthIcon(noteEl, "sparkles", "dh-icon dh-icon-sm");
      noteEl.createSpan({ text: rec.aiAdjusted.note });
    }

    const canAiCheck = rec.kind === "workout" || rec.kind === "rest";
    if (rec.items.length > 0 || canAiCheck) {
      const checkSig = `${basePlanSig}|${rec.aiAdjusted ? rec.aiAdjusted.direction : "base"}`;

      const buildAiPromptText = (targetRec) => {
        const modeLabel = HEALTH_GOAL_META[mode]?.label || mode;
        const bwStr = sharedCtx?.lastWeightKg ? `${fmt(sharedCtx.lastWeightKg)} кг` : "не указан";

        const byDateMap = new Map();
        for (const g of all) {
          if (!g.date) continue;
          const iso = g.date.toISODate();
          if (!byDateMap.has(iso)) byDateMap.set(iso, []);
          byDateMap.get(iso).push(g);
        }

        const recentSessLines = advisorData.sessions
          .filter(s => s.daysAgo >= 1)
          .slice(0, 7)
          .map(s => {
            const list = byDateMap.get(s.iso) || [];
            const exParts = list.map(g => {
              const wPart = g.loadType === "weighted" && g.weight != null
                ? `+${fmt(g.weight)}кг`
                : g.loadType === "bw"
                  ? "свой вес"
                  : "";
              const varPart = g.variant && g.variant !== "Основной" ? ` (${g.variant})` : "";
              return `${g.name}${varPart}${wPart ? " " + wPart : ""}: ${g.values.map(fmt).join("·")}${g.unit === "с" ? "с" : ""}`;
            });
            const diffPart = s.difficulty != null ? `, сложн ${s.difficulty}/5` : "";
            return `- ${s.daysAgo} дн. назад (${s.date.toFormat("dd.MM")}${diffPart}): ${exParts.join("; ")}`;
          });

        const volLine = HEALTH_MUSCLE_GROUPS
          .map(m => `${m} ${fmt(Math.round((advisorData.vol14[m] || 0) * 10) / 10)}`)
          .join(", ");

        const planLines = targetRec.items.length
          ? targetRec.items.map(it => {
              const blocksStr = (it.uiBlocks || [])
                .map(bl => `${bl.left} (${bl.right})`)
                .join(" | ");
              const tagPart = it.strategyTag ? ` [${it.strategyTag}]` : "";
              const prevPart = it.subText ? ` | ${it.subText}` : "";
              return `- ${it.displayName || it.name}${tagPart}: ${blocksStr}${prevPart}`;
            })
          : [`- ${targetRec.title}${targetRec.reason ? ` (${targetRec.reason})` : ""}`];

        return [
          `Режим: ${modeLabel}, вес тела: ${bwStr}, фокус: ${advFocusOverride}.`,
          `Недельный объём (за 14 дн., эфф. подх./нед.): ${volLine}.`,
          `Последние тренировки:`,
          ...(recentSessLines.length ? recentSessLines : ["- нет записей"]),
          `План на сегодня (${targetRec.title}${targetRec.estMinutes ? `, ~${targetRec.estMinutes} мин, ${targetRec.totalSets} подх.` : ""}):`,
          ...(targetRec.reason ? [`Причина алгоритма: ${targetRec.reason}`] : []),
          ...planLines
        ].join("\n");
      };

      if (rec.items.length > 0) {
        const importBtn = advCard.createEl("button", {
          cls: "dh-adv-import-btn",
          attr: { type: "button" }
        });
        renderHealthIcon(importBtn, "play", "dh-icon dh-icon-sm");
        importBtn.createSpan({ text: rec.ctaLabel || "Загрузить в тренировку" });
        importBtn.onclick = () => {
          openWorkoutCompanion({
            sessionPath: todayFile ? todayFile.path : undefined,
            presetPlan: rec.presetPlan
          });
        };
      }

      if (canAiCheck) {
        const aiBar = advCard.createDiv({ cls: "dh-adv-ai-bar" });
        const aiSlot = advCard.createDiv();
        const aiControls = [];

        const runAiCheck = async () => {
          advAiCache.set(checkSig, { loading: true, loadingAction: "check" });
          renderAiUi();
          const res = await askOpenRouterAdvisorCheck(buildAiPromptText(rec));
          advAiCache.set(checkSig, { loading: false, ...res });
          if (aiSlot.isConnected) renderAiUi();
        };

        const runAiAdjust = async (direction) => {
          advAiCache.set(checkSig, { loading: true, loadingAction: direction });
          renderAiUi();
          const res = await askOpenRouterAdjustPlan(
            buildAiPromptText(baseRec),
            baseRec.presetPlan,
            direction,
            advisorData.globalWeights
          );
          if (!res.ok) {
            advAiCache.set(checkSig, { loading: false, ok: false, error: res.error });
            if (aiSlot.isConnected) renderAiUi();
            return;
          }
          advAiCache.delete(checkSig);
          advAiPlans.set(basePlanSig, {
            direction: res.direction,
            note: res.note,
            plan: res.plan,
            model: res.model
          });
          if (advCard.isConnected) renderWorkoutInsights();
        };

        const addAiBtn = (action, icon, label, extraCls, onClick) => {
          const btn = aiBar.createEl("button", {
            cls: "dh-adv-ai-btn" + (extraCls ? " " + extraCls : ""),
            attr: { type: "button" }
          });
          renderHealthIcon(btn, icon, "dh-icon dh-icon-sm");
          const lbl = btn.createSpan({ text: label });
          btn.onclick = onClick;
          aiControls.push({ action, btn, lbl, defaultLabel: label });
        };

        addAiBtn(
          "check",
          "sparkles",
          rec.kind === "workout" ? "Проверить" : "Проверить день отдыха (ИИ)",
          "",
          () => runAiCheck()
        );

        if (rec.kind === "workout") {
          addAiBtn(
            "easier",
            "minus",
            "Легче",
            rec.aiAdjusted?.direction === "easier" ? "is-active" : "",
            () => runAiAdjust("easier")
          );
          addAiBtn(
            "harder",
            "plus",
            "Сложнее",
            rec.aiAdjusted?.direction === "harder" ? "is-active" : "",
            () => runAiAdjust("harder")
          );
          if (rec.aiAdjusted) {
            addAiBtn("reset", "rotate-ccw", "Сбросить", "is-reset", () => {
              advAiPlans.delete(basePlanSig);
              advAiCache.delete(checkSig);
              renderWorkoutInsights();
            });
          }
        }

        const renderAiUi = () => {
          aiSlot.replaceChildren();
          const st = advAiCache.get(checkSig);
          const isLoading = Boolean(st?.loading);
          aiControls.forEach(c => {
            c.btn.disabled = isLoading;
            c.lbl.textContent = isLoading && st.loadingAction === c.action ? "Думаю…" : c.defaultLabel;
          });
          if (!st || isLoading) return;

          const boxCls = !st.ok ? " is-err" : st.verdict === "warn" ? " is-warn" : " is-ok";
          const box = aiSlot.createDiv({ cls: "dh-adv-ai-box" + boxCls });
          const head = box.createDiv({ cls: "dh-adv-ai-head" });
          const statusEl = head.createSpan({
            cls: "dh-adv-ai-status",
            attr: st.model ? { title: `Модель: ${st.model}` } : {}
          });
          const stIcon = !st.ok ? "alert-circle" : st.verdict === "warn" ? "alert-triangle" : "check-circle";
          renderHealthIcon(statusEl, stIcon, "dh-icon dh-icon-sm");
          statusEl.createSpan({
            text: !st.ok ? "Ошибка ИИ" : st.verdict === "warn" ? "Есть замечание" : "План выглядит ок"
          });

          const tools = head.createDiv({ cls: "dh-adv-ai-tools" });
          const retryBtn = tools.createEl("button", {
            cls: "dh-adv-ai-mini-btn",
            attr: { type: "button", title: "Повторить проверку" }
          });
          renderHealthIcon(retryBtn, "refresh-cw", "dh-icon dh-icon-sm");
          retryBtn.onclick = () => runAiCheck();

          const closeBtn = tools.createEl("button", {
            cls: "dh-adv-ai-mini-btn",
            attr: { type: "button", title: "Скрыть" }
          });
          renderHealthIcon(closeBtn, "x", "dh-icon dh-icon-sm");
          closeBtn.onclick = () => {
            advAiCache.delete(checkSig);
            renderAiUi();
          };

          const linesWrap = box.createDiv({ cls: "dh-adv-ai-lines" });
          if (!st.ok) {
            linesWrap.createDiv({ text: st.error || "Неизвестная ошибка." });
          } else {
            (st.lines || []).forEach(line => {
              linesWrap.createDiv({ text: line });
            });
          }
        };

        renderAiUi();
      }
    }

    // 2. Эффективные подходы в неделю по 8 группам мышц (без кардио, кластерные микроподходы = 0.45)
    const muscleVolume = new Map(HEALTH_MUSCLE_GROUPS.map(m => [m, 0]));
    const muscleDirect = new Map(HEALTH_MUSCLE_GROUPS.map(m => [m, 0]));
    for (const g of periodItems) {
      if (advisorData.cardioNames?.has(g.name.toLowerCase())) continue;
      const wVal = g.loadType === "weighted" && g.weight != null ? g.weight : 0;
      const effSets = calcEffectiveSets(g.values, wVal, g.unit || "повт.");
      if (!effSets) continue;
      const mInfo = getMusclesForExercise(g.name, g.variant);
      for (const m of mInfo.primary) {
        if (muscleVolume.has(m)) {
          muscleVolume.set(m, muscleVolume.get(m) + effSets);
          muscleDirect.set(m, muscleDirect.get(m) + effSets);
        }
      }
      for (const m of mInfo.secondary) {
        if (muscleVolume.has(m)) muscleVolume.set(m, muscleVolume.get(m) + effSets * 0.5);
      }
    }

    const perWeekList = HEALTH_MUSCLE_GROUPS.map(m => ({
      name: m,
      weekly: Math.round((muscleVolume.get(m) / weeks) * 10) / 10,
      directWeekly: Math.round((muscleDirect.get(m) / weeks) * 10) / 10
    }));

    const mSection = wiBody.createDiv({ cls: "dh-ins-section" });
    const mHead = mSection.createDiv({ cls: "dh-ins-section-head" });
    mHead.createSpan({
      cls: "dh-ins-section-title",
      text: "Эффективные подходы в неделю",
      attr: { title: "Шкала каждой группы — от её верхней нормы; основная = 1, вторичная = 0,5, кластерный микроподход = 0,45" }
    });
    mHead.createSpan({ cls: "dh-ins-section-meta", text: `за ${wiPeriod} дн.` });

    const mGrid = mSection.createDiv({ cls: "dh-muscle-grid" });
    perWeekList.forEach(item => {
      const target = HEALTH_MUSCLE_TARGETS[item.name] || { min: 6, max: 14 };
      const indirectOnly = item.weekly > 0 && item.directWeekly === 0;
      const isLow = item.weekly > 0 && item.weekly < target.min;
      const isOver = item.weekly > target.max;
      const row = mGrid.createDiv({
        cls: "dh-muscle-row",
        attr: {
          title: indirectOnly
            ? `Только косвенная нагрузка (цель ${target.min}–${target.max} подх./нед.)`
            : isOver
              ? `Выше целевого диапазона ${target.min}–${target.max} подх./нед.`
              : `Цель для роста: ${target.min}–${target.max} эффективных подходов в неделю`
        }
      });
      const nameEl = row.createSpan({ cls: "dh-muscle-name" });
      nameEl.createSpan({ text: item.name });
      if (indirectOnly) {
        nameEl.createSpan({ cls: "dh-muscle-indirect-tag", text: "косв." });
      }
      const track = row.createDiv({ cls: "dh-muscle-track" });
      const pct = Math.min(100, Math.round((item.weekly / target.max) * 100));
      const fillCls = item.weekly === 0
        ? " is-zero"
        : isOver
          ? " is-over"
          : isLow
            ? " is-low"
            : "";
      const fill = track.createDiv({ cls: "dh-muscle-fill" + fillCls });
      fill.style.width = `${item.weekly > 0 ? Math.max(6, pct) : 0}%`;
      if (indirectOnly) fill.style.opacity = "0.55";
      row.createSpan({ cls: "dh-muscle-val", text: fmt(item.weekly) });
    });

    const muscleSignals = [];
    const laggingMajor = perWeekList.filter(item => {
      const t = HEALTH_MUSCLE_TARGETS[item.name];
      return t?.major && item.weekly < t.min;
    });
    if (laggingMajor.length > 0) {
      const desc = laggingMajor
        .map(x => `${x.name} (${fmt(x.weekly)} при норме от ${HEALTH_MUSCLE_TARGETS[x.name].min})`)
        .join(", ");
      muscleSignals.push({ kind: "warn", icon: "trending-down", text: `Недобор базы: ${desc}` });
    }
    const overMajor = perWeekList.filter(item => {
      const t = HEALTH_MUSCLE_TARGETS[item.name];
      return t?.major && item.weekly > t.max;
    });
    if (overMajor.length > 0) {
      const desc = overMajor
        .map(x => `${x.name} (${fmt(x.weekly)} при норме до ${HEALTH_MUSCLE_TARGETS[x.name].max})`)
        .join(", ");
      muscleSignals.push({ kind: "warn", icon: "alert-triangle", text: `Перебор объёма: ${desc}` });
    }
    const indirectGroups = perWeekList.filter(item => item.weekly > 0 && item.directWeekly === 0);
    if (indirectGroups.length > 0) {
      const names = indirectGroups.map(x => x.name).join(", ");
      const hints = indirectGroups
        .map(x => HEALTH_MUSCLE_TARGETS[x.name]?.hint)
        .filter(Boolean)
        .slice(0, 2);
      muscleSignals.push({
        kind: "info",
        icon: "info",
        text: `Без прямой работы: ${names}` + (hints.length ? ` · напр. ${hints.join(", ")}` : "")
      });
    }
    if (muscleSignals.length > 0) {
      const sigWrap = mSection.createDiv({ cls: "dh-sig-list" });
      muscleSignals.forEach(s => {
        const sRow = sigWrap.createDiv({ cls: `dh-sig-row is-${s.kind}` });
        renderHealthIcon(sRow, s.icon, "dh-icon dh-icon-sm");
        sRow.createSpan({ text: s.text });
      });
    }
  };

  wiPanel.ontoggle = () => persistWiState();
  renderWorkoutInsights();
  sharedCtx?.onGoalChange(() => renderWorkoutInsights());

  // ========================================================
  // ОСТРОВ: РАЗБОР НЕДЕЛИ (ИИ-АНАЛИЗ НА СТЫКЕ ПИТАНИЯ, ВЕСА И ТРЕНИРОВОК)
  // ========================================================
  const AI_WEEKLY_STORAGE_KEY = "dh-health-ai-weekly-v1";
  const aiWeeklyState = (() => {
    try {
      const raw = localStorage.getItem(AI_WEEKLY_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  })();
  const persistAiWeeklyState = () => {
    try { localStorage.setItem(AI_WEEKLY_STORAGE_KEY, JSON.stringify(aiWeeklyState)); } catch {}
  };

  let aiWeeklyLoading = false;
  let aiWeeklyError = "";

  const aiRevPanel = insightsLayout.createEl("details", {
    cls: "dh-dyn-panel dh-ai-review-panel",
    attr: { style: "--dh-block-accent: var(--color-purple, #8b8dff);" }
  });
  aiRevPanel.open = aiWeeklyState.open === true;

  const aiRevSummary = aiRevPanel.createEl("summary", { cls: "dh-dyn-summary" });
  const aiRevTitleWrap = aiRevSummary.createDiv({ cls: "dh-dyn-summary-title" });
  aiRevTitleWrap.createSpan({ cls: "dh-dyn-chevron", text: "▶" });
  renderHealthIcon(aiRevTitleWrap, "sparkles", "dh-icon dh-icon-title");
  aiRevTitleWrap.createSpan({ text: "Разбор недели" });
  aiRevTitleWrap.createSpan({ cls: "dh-ai-pill-tag", text: "ИИ · мнение" });
  const aiRevMeta = aiRevSummary.createSpan({ cls: "dh-dyn-summary-meta" });
  const aiRevBody = aiRevPanel.createDiv({ cls: "dh-dyn-body" });

  const buildWeeklyDigestText = () => {
    const mode = sharedCtx?.goalConfig?.mode || "maintain";
    const modeLabel = HEALTH_GOAL_META[mode]?.label || mode;
    const nut = sharedCtx?.nutritionDigest14 || null;
    const tdee = sharedCtx?.tdeeInfo || null;
    const bw = sharedCtx?.lastWeightKg;

    const lines = [];
    const weightTrend = tdee?.weeklyDeltaKg != null
      ? `${tdee.weeklyDeltaKg > 0 ? "+" : ""}${fmt(tdee.weeklyDeltaKg)} кг/нед`
      : "нет тренда";
    lines.push(`Режим: ${modeLabel}. Вес: ${bw ? fmt(bw) + " кг" : "—"} (тренд: ${weightTrend}, TDEE: ${tdee?.tdee || "—"} ккал).`);

    if (nut && nut.daysCals > 0) {
      lines.push(
        `Питание за 14 дн. (${nut.daysCals} дн.): ` +
        `ккал ${nut.avgKcal ?? "—"}/${nut.targetKcal ?? "—"}, ` +
        `Б ${nut.avgProt ?? "—"}/${nut.targetProt ?? "—"} г, ` +
        `Ж ${nut.avgFat ?? "—"}/≤${nut.targetFatMax ?? "—"} г, ` +
        `У ${nut.avgCarb ?? "—"}/${nut.targetCarb ?? "—"} г, ` +
        `вода ${nut.avgWater ?? "—"}/${nut.waterGoal ?? "—"} мл.`
      );
      const extraNut = [];
      if (nut.baseShare != null) extraNut.push(`база ${nut.baseShare}% (снеки ~${nut.treatKcalPerDay || 0} ккал/д)`);
      if (nut.weekendCalDiff != null && Math.abs(nut.weekendCalDiff) >= 180) {
        extraNut.push(`выходные ${nut.weekendCalDiff > 0 ? "+" : ""}${nut.weekendCalDiff} ккал к будням`);
      }
      if (nut.workoutCarbDiff != null && Math.abs(nut.workoutCarbDiff) >= 20) {
        extraNut.push(`углеводы в дни тренировок ${nut.workoutCarbDiff > 0 ? "+" : ""}${nut.workoutCarbDiff} г к отдыху`);
      }
      if (extraNut.length) lines.push(`Паттерны питания: ${extraNut.join("; ")}.`);
    } else {
      lines.push("Питание за 14 дн.: данных мало или нет.");
    }

    const recent14Sess = advisorData.sessions.filter(s => s.daysAgo >= 0 && s.daysAgo <= 14);
    const strengthCount = recent14Sess.filter(s => s.hasStrength).length;
    const cardioCount = recent14Sess.filter(s => s.hitCardio).length;
    const diffs = recent14Sess.map(s => s.difficulty).filter(d => d != null);
    const avgDiff = diffs.length ? fmt(Math.round(average(diffs) * 10) / 10) : "—";
    lines.push(`Тренировки за 14 дн.: силовых ${strengthCount}, кардио ${cardioCount}, ср. сложность ${avgDiff}/5.`);

    const volParts = HEALTH_MUSCLE_GROUPS.map(m => {
      const v = Math.round((advisorData.vol14[m] || 0) * 10) / 10;
      const d = Math.round((advisorData.directVol14[m] || 0) * 10) / 10;
      const t = HEALTH_MUSCLE_TARGETS[m];
      return `${m} ${fmt(v)} (норма ${t.min}–${t.max}${v > 0 && d === 0 ? ", косв." : ""})`;
    });
    lines.push(`Объём мышц (эфф. подх./нед.): ${volParts.join(", ")}.`);

    const statusRu = { growth: "рост", plateau: "плато", drop: "спад", steady: "ровно" };
    const exLines = advisorData.exercises
      .filter(e => e.role === "strength" && e.recent90Count >= 2 && e.tiers.length > 0)
      .slice(0, 8)
      .map(e => {
        const lastT = [...e.tiers].sort((a, b) => a.daysSince - b.daysSince)[0];
        return `${e.displayName} (${lastT.label}): ${statusRu[lastT.status] || lastT.status}, лучш. ${fmt(lastT.lastFresh.best)}, ${lastT.daysSince} дн. назад`;
      });
    if (exLines.length) lines.push(`Динамика упражнений: ${exLines.join("; ")}.`);

    return lines.join("\n");
  };

  const renderAiWeeklyPanel = () => {
    aiRevMeta.textContent = aiWeeklyState.updatedLabel ? `${aiWeeklyState.updatedLabel} · 14 дн.` : "по запросу";
    aiRevBody.replaceChildren();

    const top = aiRevBody.createDiv({ cls: "dh-ai-review-top" });
    top.createSpan({
      cls: "dh-ai-review-sub",
      text: "Сводка за 14 дн.: питание, вес, объём мышц и прогресс"
    });

    const runBtn = top.createEl("button", {
      cls: "dh-ai-review-run-btn",
      attr: { type: "button" }
    });
    runBtn.disabled = aiWeeklyLoading;
    renderHealthIcon(runBtn, aiWeeklyLoading ? "loader" : (aiWeeklyState.items?.length ? "refresh-cw" : "sparkles"), "dh-icon dh-icon-sm");
    runBtn.createSpan({
      text: aiWeeklyLoading ? "Анализирую…" : (aiWeeklyState.items?.length ? "Обновить разбор" : "Сделать разбор")
    });
    runBtn.onclick = async () => {
      if (aiWeeklyLoading) return;
      aiWeeklyLoading = true;
      aiWeeklyError = "";
      renderAiWeeklyPanel();
      const res = await askOpenRouterWeeklyReview(buildWeeklyDigestText());
      aiWeeklyLoading = false;
      if (!res.ok) {
        aiWeeklyError = res.error || "Ошибка запроса.";
      } else {
        const now = new Date();
        const pad2 = n => String(n).padStart(2, "0");
        aiWeeklyState.items = res.items;
        aiWeeklyState.model = res.model;
        aiWeeklyState.updatedLabel = `${pad2(now.getDate())}.${pad2(now.getMonth() + 1)}`;
        aiWeeklyState.updatedFull = `${pad2(now.getDate())}.${pad2(now.getMonth() + 1)} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
        persistAiWeeklyState();
      }
      if (aiRevBody.isConnected) renderAiWeeklyPanel();
    };

    if (aiWeeklyError) {
      const errBox = aiRevBody.createDiv({ cls: "dh-adv-ai-box is-err" });
      errBox.createDiv({ cls: "dh-adv-ai-lines", text: aiWeeklyError });
    }

    if (Array.isArray(aiWeeklyState.items) && aiWeeklyState.items.length > 0) {
      const list = aiRevBody.createDiv({ cls: "dh-ai-review-list" });
      aiWeeklyState.items.forEach(item => {
        const row = list.createDiv({ cls: `dh-ai-review-row is-${item.kind || "info"}` });
        row.createSpan({ cls: "dh-ai-review-tag", text: item.tag || "Заметка" });
        row.createDiv({ cls: "dh-ai-review-text", text: item.text });
      });
      const footParts = ["Оценка ИИ"];
      if (aiWeeklyState.updatedFull) footParts.push(aiWeeklyState.updatedFull);
      if (aiWeeklyState.model) footParts.push(aiWeeklyState.model);
      aiRevBody.createDiv({ cls: "dh-ai-review-foot", text: footParts.join(" · ") });
    } else if (!aiWeeklyLoading && !aiWeeklyError) {
      aiRevBody.createDiv({
        cls: "dh-ai-review-empty",
        text: "Нажми «Сделать разбор», чтобы получить короткую сводку узких мест за 14 дней."
      });
    }
  };

  aiRevPanel.ontoggle = () => {
    aiWeeklyState.open = aiRevPanel.open;
    persistAiWeeklyState();
  };
  renderAiWeeklyPanel();

  const DEFAULT_RECORD_EXERCISES = new Set([
    "выходы силой",
    "подтягивания",
    "высокие подтягивания",
    "брусья",
    "брусья на кольцах",
    "жим на брусьях",
    "жим на кольцах",
    "подтягивания на кольцах",
    "подводящие к выходу на кольцах",
    "отжимания на кольцах"
  ]);

  const isRecordTrackedExercise = (name, unit) => {
    if (unit !== "повт.") return false;
    const low = String(name || "").toLowerCase();
    const catItem = pluginCatalogByName.get(low);
    if (catItem && typeof catItem.trackRecords === "boolean") {
      return catItem.trackRecords;
    }
    return DEFAULT_RECORD_EXERCISES.has(low);
  };

  const recordsConfig = await loadHealthRecordsConfig();
  let isEditingRecords = false;

  const isRecordRowVisible = (sample) => {
    if (recordsConfig.pinnedKeys.includes(sample.key)) return true;
    if (recordsConfig.hiddenKeys.includes(sample.key)) return false;
    return isRecordTrackedExercise(sample.name, sample.unit);
  };

  if (sortedVariantGroups.length) {
    const recordsPanel = root.createDiv({ cls: "dh-panel dh-wh-records-panel" });

    const renderRecordsPanel = () => {
      recordsPanel.replaceChildren();

      const visibleGroups = sortedVariantGroups.filter((list) =>
        isRecordRowVisible(list[0])
      );
      const addableGroups = sortedVariantGroups.filter(
        (list) => !isRecordRowVisible(list[0])
      );
      const hasCustomOverrides =
        recordsConfig.hiddenKeys.length > 0 ||
        recordsConfig.pinnedKeys.length > 0;

      const recordsHead = recordsPanel.createDiv({ cls: "dh-wh-records-head" });
      const headMain = recordsHead.createDiv({ cls: "dh-wh-records-head-main" });
      const recordsTitle = headMain.createDiv({ cls: "dh-wh-records-title" });
      renderHealthIcon(recordsTitle, "trophy", "dh-icon dh-icon-title");
      recordsTitle.createSpan({ text: "Рекорды упражнений" });
      headMain.createDiv({
        cls: "dh-wh-records-sub",
        text: "Лучший подход за тренировку внутри одного упражнения, варианта техники и одинакового дополнительного веса"
      });

      const editBtn = recordsHead.createEl("button", {
        cls: "dh-wh-records-edit-btn" + (isEditingRecords ? " is-active" : ""),
        attr: {
          type: "button",
          title: isEditingRecords
            ? "Завершить редактирование списка рекордов"
            : "Добавить или убрать упражнения из таблицы рекордов"
        }
      });
      renderHealthIcon(editBtn, isEditingRecords ? "check" : "pencil", "dh-icon dh-icon-sm");
      editBtn.createSpan({ text: isEditingRecords ? "Готово" : "Настроить" });
      editBtn.onclick = () => {
        isEditingRecords = !isEditingRecords;
        renderRecordsPanel();
      };

      if (isEditingRecords) {
        const editorBar = recordsPanel.createDiv({ cls: "dh-wh-records-editor" });

        if (addableGroups.length > 0) {
          const selectEl = editorBar.createEl("select", {
            cls: "dh-ex-select",
            attr: { "aria-label": "Добавить упражнение в рекорды" }
          });

          addableGroups.forEach((list) => {
            const sample = list[0];
            const bestVal = Math.max(...list.map((g) => g.best));
            const loadLbl =
              sample.loadType === "bw"
                ? "Свой вес"
                : sample.loadType === "weighted" && sample.weight != null
                  ? "+" + fmt(sample.weight) + " кг"
                  : "Вес не указан";
            const varPart =
              sample.variant !== "Основной" ? ` (${sample.variant})` : "";
            selectEl.createEl("option", {
              text: `${sample.name}${varPart} · ${loadLbl} — ${fmt(bestVal)} ${sample.unit}`,
              attr: { value: sample.key }
            });
          });

          const addBtn = editorBar.createEl("button", {
            cls: "dh-wh-rec-add-btn",
            attr: { type: "button" }
          });
          renderHealthIcon(addBtn, "plus", "dh-icon dh-icon-sm");
          addBtn.createSpan({ text: "Добавить" });
          addBtn.onclick = async () => {
            const key = selectEl.value;
            const targetGroup = addableGroups.find((l) => l[0].key === key);
            if (!targetGroup) return;
            const sample = targetGroup[0];
            recordsConfig.hiddenKeys = recordsConfig.hiddenKeys.filter(
              (k) => k !== key
            );
            if (
              !isRecordTrackedExercise(sample.name, sample.unit) &&
              !recordsConfig.pinnedKeys.includes(key)
            ) {
              recordsConfig.pinnedKeys.push(key);
            }
            await saveHealthRecordsConfig(recordsConfig);
            renderRecordsPanel();
          };
        } else {
          editorBar.createSpan({
            cls: "dh-wh-rec-empty-hint",
            text: "Все упражнения из истории тренировок уже добавлены в таблицу."
          });
        }

        if (hasCustomOverrides) {
          const resetBtn = editorBar.createEl("button", {
            cls: "dh-wh-rec-reset-btn",
            text: "Сбросить",
            attr: {
              type: "button",
              title: "Вернуть стандартный список отслеживаемых рекордов"
            }
          });
          resetBtn.onclick = async () => {
            recordsConfig.hiddenKeys = [];
            recordsConfig.pinnedKeys = [];
            await saveHealthRecordsConfig(recordsConfig);
            renderRecordsPanel();
          };
        }
      }

      if (visibleGroups.length === 0) {
        recordsPanel.createDiv({
          cls: "dh-wh-records-empty",
          text: isEditingRecords
            ? "Список пуст — выбери нужное упражнение выше и нажми «Добавить»."
            : "Нет выбранных рекордов. Нажми «Настроить», чтобы добавить упражнения."
        });
        return;
      }

      const tableEl = recordsPanel.createEl("table", {
        cls: "dh-table dh-wh-records-table" + (isEditingRecords ? " is-editing" : "")
      });
      const thead = tableEl.createEl("thead");
      const trH = thead.createEl("tr");
      trH.createEl("th", { text: "Упражнение" });
      trH.createEl("th", { text: "Нагрузка" });
      trH.createEl("th", { text: "Рекорд" });
      trH.createEl("th", { cls: "is-right", text: "Дата рекорда" });
      if (isEditingRecords) {
        trH.createEl("th", { cls: "is-act", text: "" });
      }

      const tbody = tableEl.createEl("tbody");

      visibleGroups.forEach((list) => {
        const sorted = [...list].sort(newest);
        const recordSession = sorted.reduce(
          (acc, g) => (g.best > acc.best ? g : acc),
          sorted[0]
        );

        const tr = tbody.createEl("tr");

        const tdName = tr.createEl("td");
        tdName.createEl("strong", { text: recordSession.name });
        if (recordSession.variant !== "Основной") {
          tdName.createSpan({
            cls: "dh-wh-variant-tag",
            text: "(" + recordSession.variant + ")"
          });
        }

        const tdLoad = tr.createEl("td");
        renderLoadBadge(tdLoad, recordSession.loadType, recordSession.weight);

        const tdBest = tr.createEl("td");
        const bestWrap = tdBest.createSpan({ cls: "dh-wh-best-wrap" });
        renderHealthIcon(bestWrap, "award", "dh-icon dh-icon-sm dh-wh-best-icon");
        bestWrap.createSpan({ cls: "dh-wh-best-val", text: fmt(recordSession.best) });
        bestWrap.createSpan({ cls: "dh-wh-best-unit", text: recordSession.unit });

        const tdDate = tr.createEl("td", { cls: "is-right" });
        const aLink = tdDate.createEl("a", {
          cls: "internal-link dh-wh-date-link",
          text: recordSession.date ? recordSession.date.toFormat("dd.MM.yyyy") : "—",
          attr: { href: recordSession.path }
        });
        aLink.onclick = (e) => {
          e.preventDefault();
          app.workspace.openLinkText(recordSession.path, dv.currentFilePath, false);
        };

        if (isEditingRecords) {
          const tdAct = tr.createEl("td", { cls: "is-act" });
          const delBtn = tdAct.createEl("button", {
            cls: "dh-wh-rec-del-btn",
            attr: {
              type: "button",
              "aria-label": "Убрать из таблицы рекордов",
              title: "Убрать из таблицы рекордов (в статистике и истории останется)"
            }
          });
          const xSvg = createHealthSvgNode(delBtn, "svg", { viewBox: "0 0 24 24" });
          createHealthSvgNode(xSvg, "line", { x1: "18", y1: "6", x2: "6", y2: "18" });
          createHealthSvgNode(xSvg, "line", { x1: "6", y1: "6", x2: "18", y2: "18" });
          delBtn.onclick = async () => {
            const key = recordSession.key;
            recordsConfig.pinnedKeys = recordsConfig.pinnedKeys.filter(
              (k) => k !== key
            );
            if (
              isRecordTrackedExercise(recordSession.name, recordSession.unit) &&
              !recordsConfig.hiddenKeys.includes(key)
            ) {
              recordsConfig.hiddenKeys.push(key);
            }
            await saveHealthRecordsConfig(recordsConfig);
            renderRecordsPanel();
          };
        }
      });
    };

    renderRecordsPanel();
  }

  // Блок «История подходов» использует ту же самую группировку sortedVariantGroups (byVariant), что и «Рекорды»
  if (sortedVariantGroups.length) {
    const openSet = new Set(hubUi.openHistoryKeys || []);
    const historyRoot = root.createDiv({ cls: "dh-wh-history-section" });
    const historyTitle = historyRoot.createDiv({ cls: "dh-wh-history-title" });
    renderHealthIcon(historyTitle, "history", "dh-icon dh-icon-title");
    historyTitle.createSpan({ text: "История подходов" });

    for (const rawList of sortedVariantGroups) {
      const list = [...rawList].sort(newest);
      if (!list.length) continue;

      const sample = list[0];
      const detailsKey = sample.key;
      const part = list.slice(0, HISTORY_LIMIT);
      const box = historyRoot.createEl("details", { cls: "dh-details" });
      if (openSet.has(detailsKey)) box.open = true;
      box.ontoggle = () => {
        const cur = new Set(hubUi.openHistoryKeys || []);
        if (box.open) cur.add(detailsKey);
        else cur.delete(detailsKey);
        saveHubUi({ openHistoryKeys: [...cur] });
      };

      const variantSuffix = sample.variant !== "Основной" ? " (" + sample.variant + ")" : "";
      const loadLabel = formatLoadTextForSummary(sample.loadType, sample.weight);
      const bestInGroup = Math.max(...list.map(g => g.best));
      const summaryText =
        sample.name +
        variantSuffix +
        " " +
        loadLabel +
        " · тренировок: " +
        list.length +
        " · лучший: " +
        fmt(bestInGroup) +
        " " +
        sample.unit;

      box.createEl("summary", { cls: "dh-wh-history-summary", text: summaryText });

      const subTable = box.createEl("table", { cls: "dh-table dh-wh-history-table" });
      const tHead = subTable.createEl("thead");
      const rH = tHead.createEl("tr");
      ["Дата", "Подходы", "Лучший", "Сумма", "Время"].forEach(h => rH.createEl("th", { text: h }));

      const tBody = subTable.createEl("tbody");
      part.forEach(g => {
        const tr = tBody.createEl("tr");
        const tdD = tr.createEl("td");
        const aL = tdD.createEl("a", { text: g.date ? g.date.toFormat("dd.MM") : "—", cls: "internal-link" });
        aL.onclick = ev => { ev.preventDefault(); app.workspace.openLinkText(g.path, dv.currentFilePath, false); };

        tr.createEl("td", { text: g.values.map(fmt).join(" · ") });
        tr.createEl("td", { cls: "dh-wh-td-strong", text: fmt(g.best) + " " + sample.unit });
        tr.createEl("td", { text: fmt(g.total) + " " + sample.unit });
        tr.createEl("td", { cls: "dh-wh-td-muted", text: g.duration > 0 ? fmt(g.duration) + " мин" : "—" });
      });
    }
  }
}

(async () => {
  const goalListeners = [];
  const sharedCtx = {
    goalConfig: await loadHealthGoalConfig(),
    weightByDate: new Map(),
    lastWeightKg: null,
    tdeeInfo: null,
    calorieGoal: null,
    cCurMean: null,
    onGoalChange(fn) {
      goalListeners.push(fn);
    },
    notifyGoalChange() {
      for (const fn of goalListeners) {
        try { fn(); } catch {}
      }
    }
  };

  if (section === "all" || section === "stats") {
    await renderHealthStats(sharedCtx);
  }
  if (section === "all" || section === "workouts") {
    await renderWorkoutsHub(sharedCtx);
  }
})();