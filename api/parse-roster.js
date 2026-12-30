export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing GEMINI_API_KEY in Vercel environment variables' });
  }

  try {
    const { mimeType, base64Data, promptText } = req.body || {};
    if (!base64Data || !mimeType) {
      return res.status(400).json({ error: 'Missing image/file data' });
    }

    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
    const payload = {
      contents: [
        {
          role: 'user',
          parts: [
            { text: promptText || 'Extract roster events as JSON array.' },
            { inlineData: { mimeType, data: base64Data } }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              date: { type: 'STRING' },
              endDate: { type: 'STRING' },
              type: { type: 'STRING' },
              title: { type: 'STRING' },
              route: { type: 'STRING' },
              time: { type: 'STRING' }
            },
            required: ['date', 'type', 'title']
          }
        }
      }
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: 'Gemini API error', details: errText });
    }

    const result = await response.json();
    const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    const parsed = JSON.parse(rawText);
    return res.status(200).json({ events: Array.isArray(parsed) ? parsed : [] });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to parse roster', message: String(err) });
  }
}
