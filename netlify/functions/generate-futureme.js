const { fetch } = require('undici');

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

exports.handler = async function(event) {
  try {
    const body = JSON.parse(event.body || '{}');
    const { name, age, goal, struggle, oneYearVision, tone, conversationTone } = body;
    if (!name || !age || !goal || !struggle || !oneYearVision || !tone || !conversationTone) {
      return { statusCode: 400, body: JSON.stringify({ success: false, message: 'All fields are required.' }) };
    }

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
    return { statusCode: 200, body: JSON.stringify({ success: true, data: jsonData }) };

  } catch (err) {
    console.error(err);
    return { statusCode: 500, body: JSON.stringify({ success: false, message: 'Server error' }) };
  }
};
