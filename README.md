# ZORA — Ganesh Deeti Lab

This project is a small frontend and serverless backend that uses Google's Gemini generative API to produce personalised ZORA assistant conversations.

Netlify deployment (serverless)

1. Create a GitHub repository and push this project.
2. On Netlify, choose "Add new site" → "Import from Git" and connect your GitHub repo.
3. In Netlify site settings, under "Build & deploy" → "Environment", add `GEMINI_API_KEY` with your Gemini API key.
4. Deploy. Netlify will install dependencies and publish the site. The site URL will be provided by Netlify after deploy.

Notes
- Serverless functions are in `netlify/functions/` (`generate-futureme` and `chat-futureme`), but the assistant and internal brand are now fully ZORA.
- The frontend is served from the project root; Netlify's `netlify.toml` is configured to publish the root and use the functions directory.
- Do NOT commit any sensitive keys; use Netlify environment variables.

Local testing

1. Ensure `.env` contains `GEMINI_API_KEY` for local server testing (already present during development).
2. Run locally with:

```bash
npm install
npm run dev
```

3. Open http://localhost:5000 and use the UI.

Want me to push and connect?
- I can create the git commits here locally and show the exact commands to push to your GitHub repo and connect Netlify (I cannot push to your GitHub without your credentials).

Built with ❤ by Ganesh Deeti Lab
