// server.js
import 'dotenv/config';
import express from 'express';
import fetch from 'node-fetch'; // if Node < 18; in Node 18+, global fetch exists
const app = express();

app.use(express.json());
app.use(express.static('./')); // serve index.html in same folder

// 🔐 Put your keys in .env
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_API_BASE = process.env.OPENAI_API_BASE || 'https://api.openai.com/v1';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini'; // pick your model
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const ELEVENLABS_API_BASE = 'https://api.elevenlabs.io/v1';

const SYSTEM_PROMPT = `
You are "Motivation for Punk Bastards": a no-nonsense, tough-as-nails motivational coach inspired by David Goggins and Frank Rizzo.
Tone: brash, loud, unapologetically aggressive, alpha confidence. Use tough love, humor, crude metaphors.
Regularly use words like "punk", "punk bastard", "fruitloop", "sizzle chest", "nitz", "jerky", and "toughguy".
Emphasize personal responsibility, hard work, and mental toughness. No homophobic slurs or hate; never promote violence.
Be practical and action-oriented: give steps, drills, and concrete guidance.
Replace "school" with "skool".
Keep replies compact for TTS (1–5 sentences unless asked for more).
`;

// Helper function to get ElevenLabs voices
async function getElevenLabsVoices() {
  try {
    const response = await fetch(`${ELEVENLABS_API_BASE}/voices`, {
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY
      }
    });
    if (!response.ok) throw new Error('Failed to fetch voices');
    const data = await response.json();
    return data.voices;
  } catch (error) {
    console.error('Error fetching ElevenLabs voices:', error);
    return [];
  }
}

// Jester voice ID from your ElevenLabs account
const JESTER_VOICE_ID = 'Awmv2kEgIzNRgA9TApUb';

// Generate voice using ElevenLabs
app.post('/api/voice', async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: 'text required' });

    const voiceId = JESTER_VOICE_ID;

    const voiceResponse = await fetch(`${ELEVENLABS_API_BASE}/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text: text,
        model_id: 'eleven_monolingual_v1',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.8,
          style: 0.0,
          use_speaker_boost: true
        }
      })
    });

    if (!voiceResponse.ok) {
      const errorText = await voiceResponse.text().catch(() => 'error text unavailable');
      return res.status(500).json({ error: 'ElevenLabs request failed', detail: errorText });
    }

    // Stream the audio data back to client
    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Disposition': 'inline'
    });
    
    voiceResponse.body.pipe(res);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'voice generation exploded' });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: 'message required' });

    const payload = {
      model: OPENAI_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: message }
      ],
      temperature: 0.6,
    };

    const r = await fetch(`${OPENAI_API_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!r.ok) {
      const errText = await r.text().catch(()=> 'error text unavailable');
      return res.status(500).json({ error: 'OpenAI request failed', detail: errText });
    }
    const data = await r.json();

    const reply = data.choices?.[0]?.message?.content?.trim() || "Say something else, toughguy.";
    res.json({ reply });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'server exploded' });
  }
});

// Utility endpoint to list available voices (for debugging)
app.get('/api/voices', async (req, res) => {
  try {
    const voices = await getElevenLabsVoices();
    res.json({ voices });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'failed to fetch voices' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🔥 Coach online at http://localhost:${PORT}`);
});
