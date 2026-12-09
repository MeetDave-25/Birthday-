# Voice AI agent

A small "agentic" assistant you talk to. You give it a goal and it works on it by itself, then answers out loud:

> "Check my birthday website and tell me what needs updating."
> "I want to build a booking site for my café. What should I build it with?"

It **listens** (microphone) → **thinks and investigates** (Claude opens web pages, reads your project files,
searches the web) → **speaks** a short summary → **saves** the full plan to `reports/`.

## How it works

| Part | File | What it does |
|---|---|---|
| Brain | `brain.py` | Claude (`claude-opus-5-5`) in an agent loop with tools: web search, web fetch, and read-only access to a local project folder. Remembers the conversation, so follow-ups work. |
| Ears & mouth | `voice.py` | Speech-to-text (SpeechRecognition) and offline text-to-speech (pyttsx3). Optional status LED on a Raspberry Pi. |
| Device loop | `main.py` | Press Enter → speak → it works → it talks back. Say "stop" to quit, "new topic" to clear memory. |

Every hardware part is optional: no mic or speaker means typing and printing, so it runs on any laptop too.

## Run it

```bash
cd ai-agent
pip install -r requirements.txt
ant auth login            # or: export ANTHROPIC_API_KEY=...
python main.py --project ..          # voice mode, and it may read the birthday site in the folder above
python main.py --project .. --text   # type instead of talk
```

On Linux and Raspberry Pi, speech needs `sudo apt install espeak-ng portaudio19-dev` first.

## Make it a desk device (IoT)

- **Hardware:** Raspberry Pi 4/5, USB microphone, small speaker, one LED + 330 Ω resistor on GPIO17.
- `pip install gpiozero`, then `python main.py --project ~/my-site --led-pin 17`.
  LED off = waiting, blinking = working, on = speaking.
- To start it at boot, add a systemd service that runs the command above.

## Ideas for next steps

- A push button (GPIO) or wake word ("hey assistant") instead of pressing Enter.
- Offline speech-to-text with Whisper; a nicer voice with a cloud TTS.
- Let it **edit** files and open pull requests, not just report (needs a confirm-before-change step).
- Send the report to your phone (Telegram, email) as well as saving it.
