// ── Config ────────────────────────────────────────────────────────────────
const isLocalHost = ['localhost', '127.0.0.1', '0.0.0.0'].includes(window.location.hostname);
const API_BASE = isLocalHost ? 'http://localhost:5000/api' : '/.netlify/functions';

// ── State ─────────────────────────────────────────────────────────────────
let selectedTone = 'Motivational';
let userProfile = null;
let chatHistory = [];
let resultData = null;
let recognition = null;
let isListening = false;
let micActive = false;
let voiceEnabled = false;
let voicePaused = false;
let chatActive = false;
let availableVoices = [];
let isSpeaking = false;
let resumeListeningAfterSpeech = false;
let chatBusy = false;
let recognitionStartCooldown = 0; // Prevent rapid restart loops


// ── Tone Selection ─────────────────────────────────────────────────────────
function selectTone(btn) {
  document.querySelectorAll('.tone-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedTone = btn.dataset.tone;
}

// ── Toast ──────────────────────────────────────────────────────────────────
function showToast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast ${type} show`;
  setTimeout(() => el.classList.remove('show'), 3000);
}

// ── Validate Form ──────────────────────────────────────────────────────────
function getFormValues() {
  const name = document.getElementById('name').value.trim();
  const age = document.getElementById('age').value.trim();
  const goal = document.getElementById('goal').value.trim();
  const struggle = document.getElementById('struggle').value.trim();
  const oneYearVision = document.getElementById('oneYearVision').value.trim();
  const conversationTone = document.getElementById('conversationTone').value;

  if (!name) { showToast('Please enter your name.', 'error'); return null; }
  if (!age || isNaN(age)) { showToast('Please enter a valid age.', 'error'); return null; }
  if (!goal) { showToast('Please enter your dream or goal.', 'error'); return null; }
  if (!struggle) { showToast('Please describe your current struggle.', 'error'); return null; }
  if (!oneYearVision) { showToast('Please describe your 1-year vision.', 'error'); return null; }

  return { name, age, goal, struggle, oneYearVision, tone: selectedTone, conversationTone };
}

// ── Generate ZORA ─────────────────────────────────────────────────────────
async function generateZora() {
  const profile = getFormValues();
  if (!profile) return;

  const btn = document.getElementById('generateBtn');
  const loading = document.getElementById('loadingOverlay');
  const resultSection = document.getElementById('resultSection');

  // UI states
  btn.disabled = true;
  btn.classList.add('loading');
  btn.textContent = 'Waking up ZORA…';
  loading.classList.add('show');
  resultSection.style.display = 'none';
  document.getElementById('chatSection').style.display = 'none';

  try {
    const res = await fetch(`${API_BASE}/generate-futureme`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });

    const json = await res.json();

    if (!json.success) {
      const message = json.message || 'ZORA could not respond right now. Try again.';
      const debug = json.debug ? ` [debug: ${json.debug}]` : '';
      throw new Error(message + debug);
    }

    userProfile = profile;
    resultData = json.data;
    chatHistory = [];

    renderResult(profile, json.data);
    startChat();
    showToast('Your ZORA chat is ready ✦ Start your interactive session.', 'success');

  } catch (err) {
    console.error('Generate error:', err);
    const errMsg = err.message || 'ZORA could not respond right now. Try again.';
    showToast(errMsg, 'error');
  } finally {
    btn.disabled = false;
    btn.classList.remove('loading');
    btn.textContent = '✦ Start ZORA Chat';
    loading.classList.remove('show');
  }
}

// ── Render Result ──────────────────────────────────────────────────────────
function renderResult(profile, data) {
  document.getElementById('resultName').textContent = `Hey ${profile.name} —`;
  document.getElementById('resultMessage').textContent = data.message;
  document.getElementById('resultIdentity').textContent = data.futureIdentity;
  document.getElementById('resultHabit').textContent = data.habit;
  document.getElementById('resultWarning').textContent = data.warning;
  document.getElementById('resultMantra').textContent = `"${data.mantra}"`;

  const movesList = document.getElementById('resultMoves');
  movesList.innerHTML = '';
  (data.nextMoves || []).forEach((move, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="move-num">${i + 1}</span><span>${move}</span>`;
    movesList.appendChild(li);
  });

  const resultSection = document.getElementById('resultSection');
  resultSection.style.display = 'block';
  resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Copy Result ────────────────────────────────────────────────────────────
function copyResult() {
  if (!resultData || !userProfile) return;

  const text = `
✦ ZORA — ${userProfile.name}

📨 Message from ZORA:
${resultData.message}

🌟 Future Identity:
${resultData.futureIdentity}

▲ Next 3 Moves:
${(resultData.nextMoves || []).map((m, i) => `${i + 1}. ${m}`).join('\n')}

◆ Daily Habit:
${resultData.habit}

⚠ Warning:
${resultData.warning}

💬 Daily Mantra:
"${resultData.mantra}"

Generated by ZORA — Ganesh Deeti Lab
  `.trim();

  navigator.clipboard.writeText(text)
    .then(() => showToast('Result copied to clipboard!', 'success'))
    .catch(() => showToast('Could not copy. Try manually.', 'error'));
}

// ── Regenerate ─────────────────────────────────────────────────────────────
function regenerate() {
  document.getElementById('resultSection').style.display = 'none';
  document.getElementById('chatSection').style.display = 'none';
  document.getElementById('formCard').style.display = 'block';
  document.getElementById('generateBtn').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Start Chat ─────────────────────────────────────────────────────────────
function startChat(initialMessage) {
  const formCard = document.getElementById('formCard');
  const generateBtn = document.getElementById('generateBtn');
  const chatSection = document.getElementById('chatSection');
  const chatMessages = document.getElementById('chatMessages');

  formCard.style.display = 'none';
  generateBtn.style.display = 'none';
  chatSection.style.display = 'block';
  chatMessages.innerHTML = '';
  chatHistory = [];
  chatActive = true;

  const greeting = `Hi there, I’m ZORA — your goal coach. How are you doing today, and what would you like to work on first?`;
  appendMessage('zora', greeting);
  chatHistory.push({ role: 'zora', message: greeting });

  document.getElementById('chatHeaderMode').textContent = `Mode: ${userProfile.tone}`;
  document.getElementById('chatHeaderStyle').textContent = `Conversation: ${userProfile.conversationTone}`;
  const inputToneBadge = document.getElementById('chatInputTone');
  if (inputToneBadge) inputToneBadge.textContent = `Conversation: ${userProfile.conversationTone}`;

  voiceEnabled = true;
  updateVoiceButton();
  chatSection.scrollIntoView({ behavior: 'smooth' });
  if (recognition) resumeListeningAfterSpeech = true;
  speakText(greeting);
  setTimeout(() => document.getElementById('chatInput').focus(), 600);
}

// ── Chat Key Handler ───────────────────────────────────────────────────────
function handleChatKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChat();
  }
}

// ── Auto-resize textarea ───────────────────────────────────────────────────
function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

// ── Send Chat ──────────────────────────────────────────────────────────────
async function sendChat() {
  if (chatBusy) {
    showToast('Waiting for ZORA to finish the current response.', 'error');
    return;
  }

  const input = document.getElementById('chatInput');
  const question = input.value.trim();
  if (!question || !userProfile) return;

  const sendBtn = document.getElementById('sendBtn');
  input.value = '';
  input.style.height = 'auto';
  sendBtn.disabled = true;
  chatBusy = true;
  stopListening();

  appendMessage('user', question);
  chatHistory.push({ role: 'user', message: question });

  const typingId = showTyping();

  try {
    const res = await fetch(`${API_BASE}/chat-futureme`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userProfile,
        chatHistory: chatHistory.slice(0, -1), // exclude the just-added user message
        question,
      }),
    });

    const json = await res.json();
    removeTyping(typingId);

    if (!json.success) {
      const message = json.message || 'ZORA could not respond right now. Try again.';
      const debug = json.debug ? ` [debug: ${json.debug}]` : '';
      throw new Error(message + debug);
    }

    appendMessage('zora', json.reply);
    chatHistory.push({ role: 'zora', message: json.reply });
    if (voiceEnabled) speakText(json.reply);

  } catch (err) {
    removeTyping(typingId);
    const errMsg = err.message || 'ZORA could not respond right now. Try again.';
    appendMessage('zora', 'ZORA could not respond right now. Try again.');
    showToast(errMsg, 'error');
    console.error('Chat error:', err);
  } finally {
    chatBusy = false;
    sendBtn.disabled = false;
    input.focus();
  }
}

// ── Append Message ─────────────────────────────────────────────────────────
function appendMessage(role, text) {
  const container = document.getElementById('chatMessages');

  const wrapper = document.createElement('div');
  wrapper.className = `msg ${role}`;

  if (role === 'zora') {
    wrapper.innerHTML = `
      <div class="msg-avatar">✦</div>
      <div class="msg-bubble">${escapeHtml(text)}</div>
    `;
  } else {
    wrapper.innerHTML = `
      <div class="msg-bubble">${escapeHtml(text)}</div>
    `;
  }

  container.appendChild(wrapper);
  container.scrollTop = container.scrollHeight;
}

// ── Typing Indicator ───────────────────────────────────────────────────────
function showTyping() {
  const container = document.getElementById('chatMessages');
  const id = 'typing-' + Date.now();

  const wrapper = document.createElement('div');
  wrapper.className = 'msg zora';
  wrapper.id = id;
  wrapper.innerHTML = `
    <div class="msg-avatar">✦</div>
    <div class="typing"><div class="dot"></div><div class="dot"></div><div class="dot"></div></div>
  `;
  container.appendChild(wrapper);
  container.scrollTop = container.scrollHeight;
  return id;
}

function removeTyping(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

function initVoice() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  
  if ('speechSynthesis' in window) {
    availableVoices = window.speechSynthesis.getVoices();
    if (!availableVoices.length) {
      window.speechSynthesis.onvoiceschanged = () => {
        availableVoices = window.speechSynthesis.getVoices();
      };
    }
  }
  updatePauseButton();

  if (!SpeechRecognition) {
    const micBtn = document.getElementById('micBtn');
    const voiceBtn = document.getElementById('voiceToggleBtn');
    if (micBtn) {
      micBtn.disabled = true;
      micBtn.title = 'Speech recognition not supported in this browser. Use Chrome, Edge, or Safari.';
    }
    if (voiceBtn) {
      voiceBtn.disabled = true;
      voiceBtn.title = 'Speech recognition not supported in this browser';
    }
    showToast('⚠️ Web Speech API not available. Use Chrome, Edge, or Safari for voice features.', 'error');
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    if (isSpeaking || chatBusy) return;
    const transcript = Array.from(event.results)
      .map(result => result[0].transcript)
      .join('');
    const input = document.getElementById('chatInput');
    if (!input) return;
    input.value = transcript.trim();
    autoResize(input);

    const lastResult = event.results[event.results.length - 1];
    if (lastResult.isFinal && input.value.trim()) {
      showToast('Voice input captured. Sending your question.', 'success');
      if (chatActive) {
        if (recognition && isListening) {
          micActive = false;
          recognition.stop();
        }
        setTimeout(() => sendChat(), 400);
      }
    } else {
      showToast('Listening…', 'success');
    }
  };

  recognition.onstart = () => {
    isListening = true;
    updateMicButton();
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      isSpeaking = false;
      resumeListeningAfterSpeech = false;
      showToast('Interrupted ZORA. Listening now.', 'success');
    }
  };

  recognition.onend = () => {
    isListening = false;
    updateMicButton();
    
    // Only restart if mic was actively enabled AND we're not cooling down
    if (micActive && voiceEnabled && chatActive && !isSpeaking && Date.now() > recognitionStartCooldown) {
      // Add cooldown to prevent restart loops
      recognitionStartCooldown = Date.now() + 800;
      setTimeout(() => startListening(true), 800);
    }
  };

  recognition.onerror = (event) => {
    isListening = false;
    updateMicButton();
    
    // Don't restart on abort errors (user stopped it manually)
    if (event.error === 'aborted') {
      console.warn('Speech recognition was aborted.');
      micActive = false;
      return;
    }
    
    let errorMsg = event.error;
    if (event.error === 'network') {
      errorMsg = 'Network error. Check your internet connection.';
    } else if (event.error === 'not-allowed') {
      errorMsg = 'Microphone permission denied. Please allow microphone access in browser settings.';
      micActive = false; // Don't auto-restart on permission errors
    } else if (event.error === 'no-speech') {
      errorMsg = 'No speech detected. Try again.';
      // Auto-restart on no-speech if mic is active
      if (micActive && voiceEnabled && chatActive && Date.now() > recognitionStartCooldown) {
        recognitionStartCooldown = Date.now() + 1000;
        setTimeout(() => startListening(true), 1000);
        return; // Don't show error toast, just restart silently
      }
    }
    
    console.error('Speech recognition error:', event.error);
    showToast(`Voice: ${errorMsg}`, 'error');
  };

  updateVoiceButton();
}


function updateMicButton() {
  const micBtn = document.getElementById('micBtn');
  if (!micBtn) return;
  micBtn.classList.toggle('active', isListening);
  micBtn.textContent = isListening ? '⏹' : '🎙️';
  micBtn.title = isListening ? 'Stop listening' : 'Tap to speak';
}

function updateVoiceButton() {
  const voiceBtn = document.getElementById('voiceToggleBtn');
  if (!voiceBtn) return;
  voiceBtn.classList.toggle('active', voiceEnabled);
  voiceBtn.textContent = voiceEnabled ? '🔊 Voice on' : '🔊 Voice off';
}


function updatePauseButton() {
  const pauseBtn = document.getElementById('voicePauseBtn');
  if (!pauseBtn) return;
  if (voicePaused) {
    pauseBtn.classList.add('active');
    pauseBtn.textContent = '▶ Resume';
  } else {
    pauseBtn.classList.remove('active');
    pauseBtn.textContent = '⏸ Pause';
  }
}

function toggleVoiceResponse() {
  if (!('speechSynthesis' in window)) {
    showToast('Voice output is not supported in this browser.', 'error');
    return;
  }

  voiceEnabled = !voiceEnabled;
  voicePaused = false;
  if (!voiceEnabled) {
    window.speechSynthesis.cancel();
  }
  updateVoiceButton();
  updatePauseButton();
  showToast(`Voice responses ${voiceEnabled ? 'enabled' : 'disabled'}.`, 'success');
}

function toggleVoicePause() {
  if (!('speechSynthesis' in window)) {
    showToast('Voice control is not supported in this browser.', 'error');
    return;
  }

  const synth = window.speechSynthesis;
  if (!synth.speaking && !synth.paused) {
    showToast('No active voice playback to pause.', 'error');
    return;
  }

  if (voicePaused || synth.paused) {
    synth.resume();
    voicePaused = false;
    updatePauseButton();
    showToast('Voice resumed.', 'success');
    return;
  }

  synth.pause();
  voicePaused = true;
  updatePauseButton();
  showToast('Voice paused.', 'success');
}

function startListening(restart = false) {
  if (!recognition) {
    showToast('Voice input is not supported in this browser.', 'error');
    return;
  }
  
  // Don't start if still in cooldown period (prevents restart loops)
  if (Date.now() < recognitionStartCooldown) {
    return;
  }
  
  if (isSpeaking) {
    window.speechSynthesis.cancel();
    isSpeaking = false;
    resumeListeningAfterSpeech = false;
    showToast('Interrupted ZORA and reopening mic.', 'success');
  }
  
  if (isListening && !restart) return;

  try {
    recognition.start();
    isListening = true;
    micActive = true;
    updateMicButton();
    showToast('🎙️ Listening...', 'success');
  } catch (err) {
    if (err.message && err.message.includes('already started')) {
      // Recognition already running, just update UI
      isListening = true;
      micActive = true;
      updateMicButton();
    } else {
      console.error('Recognition start error:', err);
      isListening = false;
      micActive = false;
      updateMicButton();
      showToast('Unable to start voice input.', 'error');
    }
  }
}

function stopListening() {
  if (!recognition || !isListening) return;
  micActive = false;
  recognition.stop();
}

function toggleMic() {
  if (!recognition) {
    showToast('Voice input is not supported in this browser.', 'error');
    return;
  }

  if (isListening) {
    stopListening();
  } else {
    startListening();
  }
}

function speakText(text) {
  if (!voiceEnabled || !('speechSynthesis' in window) || !text) return;
  voicePaused = false;
  updatePauseButton();
  if (recognition && isListening) {
    recognition.stop();
    if (voiceEnabled && chatActive) {
      resumeListeningAfterSpeech = true;
    }
  } else if (recognition && !isListening && voiceEnabled && chatActive) {
    resumeListeningAfterSpeech = true;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text.replace(/<br>/g, '\n'));
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.lang = 'en-US';
  if (availableVoices.length) {
    utterance.voice = availableVoices.find(v => v.lang.includes('en') && v.name.toLowerCase().includes('female')) || availableVoices[0];
  }

  isSpeaking = true;
  utterance.onend = () => {
    isSpeaking = false;
    showToast('ZORA has finished speaking.', 'success');
    if (resumeListeningAfterSpeech && chatActive) {
      resumeListeningAfterSpeech = false;
      setTimeout(() => startListening(true), 500);
    }
  };

  window.speechSynthesis.speak(utterance);
}

window.addEventListener('DOMContentLoaded', initVoice);

// ── Escape HTML ────────────────────────────────────────────────────────────
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
}
