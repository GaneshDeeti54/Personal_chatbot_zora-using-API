# Personal Chatbot — ZORA

This repository contains the latest version of the ZORA voice-first personal chatbot.

The app includes:
- `index.html` frontend UI
- `script.js` voice/chat interaction logic
- `server.js` local Express backend for development
- `netlify/functions/` serverless endpoints for production
- `netlify.toml` deployment config

## What changed
- Switched from Gemini to OpenRouter for backend AI calls
- UI is built for a chatbot experience with voice controls
- Deployment is configured for Netlify using serverless functions

## Local setup
1. Copy `.env.example` to `.env` (or create `.env` manually).
2. Add your OpenRouter key:

```env
OPENROUTER_API_KEY=sk-or-...
PORT=5000
```

3. Install dependencies:

```bash
npm install
```

4. Run locally:

```bash
npm run dev
```

5. Open `http://localhost:5000`

## Netlify deployment
1. Create a GitHub repository and push this project.
2. In Netlify, select **Add new site** → **Import from Git**.
3. Connect the repository and use `.` as the publish directory.
4. In Netlify site settings, add environment variable:

```text
OPENROUTER_API_KEY
```

5. Deploy the site.

## Notes
- Do not commit secrets like API keys.
- The serverless functions are in `netlify/functions/`.
- The app uses OpenRouter's `/api/v1/chat/completions` endpoint.

## Optional
If you want, I can help you add a GitHub remote and push this repository directly to your account.
