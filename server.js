const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const { fetch } = require('undici');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Serve static frontend files from project root
app.use(express.static(__dirname));

function parseOpenRouterJSON(text) {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(cleaned);
}

async function callOpenRouter(messages, maxTokens = 700) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('Missing OPENROUTER_API_KEY');
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages,
      temperature: 0.75,
      max_tokens: maxTokens,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`OpenRouter error ${response.status}: ${errorBody}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('OpenRouter returned no message content.');
  }

  return content;
}

// ─── POST /api/generate-futureme ───────────────────────────────────────────
app.post('/api/generate-futureme', async (req, res) => {
  const { name, age, goal, struggle, oneYearVision, tone, conversationTone } = req.body;

  if (!name || !age || !goal || !struggle || !oneYearVision || !tone || !conversationTone) {
    return res.status(400).json({ success: false, message: 'All fields are required.' });
  }

  const prompt = `You are ZORA, the user's voice-first assistant and goal coach. Speak like a smart speaker: conversational, direct, calm, and supportive. Use short sentences, no markdown, no bullets, and no lists. Write the future self message as if you are speaking aloud.

Tone selected by user: ${tone}
Conversation tone: ${conversationTone}

User details:
Name: ${name}
Age: ${age}
Goal: ${goal}
Current struggle: ${struggle}
One-year vision: ${oneYearVision}

Return ONLY valid JSON, no markdown, no explanation, no code fences. Exactly this format:
{
  "message": "A powerful 120-180 word spoken-style message from the future self. Make it emotional, specific, personal. No clichés.",
  "futureIdentity": "A concise 1-2 sentence description of who this person is becoming.",
  "nextMoves": ["Specific action 1", "Specific action 2", "Specific action 3"],
  "habit": "One small daily habit they should start TODAY. Be specific with time/duration.",
  "warning": "One critical mistake their future self warns them about. Be direct.",
  "mantra": "A short, memorable, personal mantra. Max 10 words."
}

Make it specific to this person. Avoid generic motivation. Make it feel like the future self truly knows them.`;

  try {
    const messages = [
      {
        role: 'system',
        content: `You are ZORA, the user's voice-first assistant and goal coach. Speak like a smart speaker: conversational, direct, calm, and supportive. Use short sentences, no markdown, no bullets, and no lists. Write the future self message as if you are speaking aloud.

Tone selected by user: ${tone}
Conversation tone: ${conversationTone}

Return ONLY valid JSON, no markdown, no explanation, no code fences. Exactly this format:
{
  "message": "A powerful 120-180 word spoken-style message from the future self. Make it emotional, specific, personal. No clichés.",
  "futureIdentity": "A concise 1-2 sentence description of who this person is becoming.",
  "nextMoves": ["Specific action 1", "Specific action 2", "Specific action 3"],
  "habit": "One small daily habit they should start TODAY. Be specific with time/duration.",
  "warning": "One critical mistake their future self warns them about. Be direct.",
  "mantra": "A short, memorable, personal mantra. Max 10 words."
}

Make it specific to this person. Avoid generic motivation. Make it feel like the future self truly knows them.`,
      },
      {
        role: 'user',
        content: `User details:\nName: ${name}\nAge: ${age}\nGoal: ${goal}\nCurrent struggle: ${struggle}\nOne-year vision: ${oneYearVision}`,
      },
    ];

    const text = await callOpenRouter(messages, 700);
    const jsonData = parseOpenRouterJSON(text);
    res.json({ success: true, data: jsonData });

  } catch (error) {
    console.error('Generate ZORA error:', error.message);
    res.status(500).json({
      success: false,
      message: 'ZORA could not respond right now. Try again.',
    });
  }
});

// ─── POST /api/chat-futureme ───────────────────────────────────────────────
app.post('/api/chat-futureme', async (req, res) => {
  const { userProfile, chatHistory = [], question } = req.body;

  if (!userProfile || !question) {
    return res.status(400).json({ success: false, message: 'Profile and question are required.' });
  }

  // Format chat history for the prompt
  const historyText = chatHistory
    .slice(-6) // Keep last 6 exchanges to avoid token overflow
    .map(m => `${m.role === 'user' ? 'Current Me' : 'ZORA'}: ${m.message}`)
    .join('\n');

  const prompt = `You are ZORA, the voice-first assistant and coach for ${userProfile.name}. Speak like a smart speaker: calm, short, natural, and easy to listen to. Do not use markdown, bullets, or numbered lists. Answer precisely and briefly. For technical questions, give exact commands, paths, and steps rather than broad theory.

User profile:
Name: ${userProfile.name}
Age: ${userProfile.age}
Goal: ${userProfile.goal}
Struggle: ${userProfile.struggle}
One-year vision: ${userProfile.oneYearVision}
Tone: ${userProfile.tone}
Conversation tone: ${userProfile.conversationTone}

Recent conversation:
${historyText || 'No previous messages.'}

Current question: ${question}

Reply with one or two short spoken-style paragraphs. Offer one clear action they can take next. Then ask a simple follow-up question.`;

  try {
    const historyMessages = chatHistory
      .slice(-6)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.message,
      }));

    const messages = [
      {
        role: 'system',
        content: `You are ZORA, the voice-first assistant and coach for ${userProfile.name}. Speak like a smart speaker: calm, short, natural, and easy to listen to. Do not use markdown, bullets, or numbered lists. Answer precisely and briefly. For technical questions, give exact commands, paths, and steps rather than broad theory.

User profile:\nName: ${userProfile.name}\nAge: ${userProfile.age}\nGoal: ${userProfile.goal}\nStruggle: ${userProfile.struggle}\nOne-year vision: ${userProfile.oneYearVision}\nTone: ${userProfile.tone}\nConversation tone: ${userProfile.conversationTone}`,
      },
      ...historyMessages,
      {
        role: 'user',
        content: question,
      },
    ];

    const reply = await callOpenRouter(messages, 700);
    res.json({ success: true, reply });

  } catch (error) {
    console.error('Chat ZORA error:', error.message);
    res.status(500).json({
      success: false,
      message: 'ZORA could not respond right now. Try again.',
    });
  }
});

// ─── Health check ──────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ZORA backend is running' });
});

app.listen(PORT, () => {
  console.log(`✅ ZORA backend running on http://localhost:${PORT}`);
});
