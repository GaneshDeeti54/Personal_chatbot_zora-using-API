const { fetch } = require('undici');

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
    const { userProfile, chatHistory = [], question } = body;
    if (!userProfile || !question) {
      return { statusCode: 400, body: JSON.stringify({ success: false, message: 'Profile and question are required.' }) };
    }

    const historyText = (chatHistory || [])
      .slice(-6)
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

    const historyMessages = (chatHistory || [])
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
    return { statusCode: 200, body: JSON.stringify({ success: true, reply }) };

  } catch (err) {
    console.error(err);
    return { statusCode: 500, body: JSON.stringify({ success: false, message: 'Server error' }) };
  }
};
