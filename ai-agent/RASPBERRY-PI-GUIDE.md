# Build the voice assistant on a Raspberry Pi: start to finish

No experience needed. Plan for an afternoon. You'll go from an empty box to a little device that
listens when you press a button, works on your request, and talks back.

```
 You press the button ──► it records you ──► Claude investigates ──► it speaks the answer
                                              (web + your files)     + saves a full report
```

---

## Step 1: Buy the parts

The easiest way is a **Raspberry Pi 5 starter kit**. It includes the board, the power supply, a
memory card with the system and a case. Buy from an official reseller: go to **raspberrypi.com**,
open the Raspberry Pi 5 page, click **Buy** and choose your country. Electronics shops and online
marketplaces also sell the kits.

| Part | Why | Notes |
|---|---|---|
| **Raspberry Pi 5 (4 GB)** | The small computer | A Pi 4 (4 GB) also works |
| **Official USB-C power supply** (27 W for Pi 5) | Phone chargers often aren't strong enough | Usually in the kit |
| **microSD card, 32 GB or more** | The Pi's "hard drive" | Usually in the kit |
| **Case with fan** | Keeps it cool and safe | Usually in the kit |
| **USB speakerphone** (a mic and speaker in one, like the ones used for conference calls) | Ears and mouth | Easiest option. The Pi 5 has **no headphone jack**, so use USB (or Bluetooth) audio |
| **Micro-HDMI to HDMI cable** + any monitor/TV, USB keyboard and mouse | Only for the first setup | Not needed once it runs alone |
| **Electronics starter pack**: breadboard, jumper wires (female-to-male), 1 LED, 1 × 330 Ω resistor, 1 push button | Status light and talk button | Optional, but makes it a real device |

Rough total: about **$120–150 USD**, less if you already have a monitor, keyboard and mouse.

You also need a **laptop/PC with a microSD card reader** for step 2, and **Wi-Fi**.

---

## Step 2: Put the operating system on the memory card (on your laptop)

1. On your laptop, download **Raspberry Pi Imager** from **raspberrypi.com/software** and install it.
2. Put the microSD card into your laptop.
3. Open Imager and choose:
   - **Device:** Raspberry Pi 5 (or 4)
   - **Operating system:** Raspberry Pi OS (64-bit)
   - **Storage:** your microSD card
4. Click **Next**. When it asks about **OS customisation**, click **Edit settings** and fill in:
   - a **hostname**, e.g. `assistant`
   - a **username and password** (write them down!)
   - your **Wi-Fi name and password**, and your country
   - on the **Services** tab, turn on **SSH** (lets you control the Pi from your laptop later)
5. Click **Save → Yes**, wait for it to write and verify, then take the card out.

> If your kit's card already has the system on it, you can skip this step. Doing it yourself
> is still easier, because then Wi-Fi and your password are set up already.

---

## Step 3: Turn it on

1. Put the microSD card into the Pi (the slot is underneath).
2. Plug in the monitor (micro-HDMI port **0**, the one nearest the power port), keyboard, mouse
   and the **USB speakerphone**.
3. Plug in the power **last**. The Pi turns on by itself. The first start takes a few minutes.
4. You'll see a desktop. Check the Wi-Fi icon at the top right is connected.

Open the **Terminal**: the black icon at the top-left. You'll type every command below there.
Press **Enter** after each command.

---

## Step 4: Get your Claude API key (the assistant's "brain" login)

1. On your laptop, go to **console.anthropic.com** and sign up. This is a separate account from
   the Claude chat app.
2. Add some credits under **Billing**. It's pay-as-you-go: a simple question costs a few cents,
   and a deep website review costs up to around 30–50 cents.
3. Go to **API Keys → Create Key**, name it `raspberry-pi`, and copy it. It starts with `sk-ant-`.
   Keep it secret. **Never** paste it in a chat or put it in the code: your GitHub repository is
   public, and anyone who sees the key can spend your credits. The setup script in step 6 stores
   it safely on the Pi.

---

## Step 5: Download the assistant onto the Pi

In the Pi's Terminal:

```bash
cd ~
git clone -b claude/ai-agent-iot-integration-3kzigl https://github.com/MeetDave-25/Birthday-.git
cd Birthday-/ai-agent
```

---

## Step 6: Install everything (one command)

```bash
bash setup_pi.sh
```

- It asks for your **Pi password** once (that's normal; it's installing system software).
- It takes about 5–10 minutes.
- When it asks, **paste your API key** (right-click → Paste in the Terminal) and press Enter.
  Nothing appears on screen while you paste. That's on purpose.
- At the end you should **hear** "Hello. My voice is working."

---

## Step 7: Check the microphone and speaker

Record yourself for 5 seconds, then play it back:

```bash
arecord -d 5 -f cd test.wav && aplay test.wav
```

- **Silence or wrong speaker?** Right-click the **speaker icon** at the top right of the desktop and
  choose your USB speakerphone for both **output** and **input**. Then try again.
- Still nothing: unplug the speakerphone, plug it back in, and run `arecord -l` to check it's listed.

---

## Step 8: Talk to it!

```bash
bash run.sh
```

It says "Hi, I'm ready." Then:

1. Press **Enter**, then speak, e.g. *"Look at my birthday website and tell me what to improve."*
2. Wait. The terminal shows what it's doing (opening pages, reading files).
3. It **speaks** a short answer. The full plan is saved in the `reports` folder (open it from the
   file manager).

Other things to say:
- *"I want to build an online shop for handmade jewellery. What should I build it with?"*
- *"How long would that take?"* (it remembers the last question)
- *"New topic"* clears its memory. *"Stop"* turns it off.

No microphone yet? Use `bash run.sh --text` to type instead.

It reads the birthday website folder by default. To point it at a different project:
`PROJECT_DIR=~/my-other-site bash run.sh`

---

## Step 9: Add the status light and talk button

**Unplug the power first.** The Pi has two rows of pins on top. Count them using this map
(pin 1 is the corner nearest the microSD-card end, on the inner row):

```
      inner row     outer row
 pin 1  (3.3V)  o o  (5V)    pin 2
 pin 3          o o  (5V)    pin 4
 pin 5          o o  (GND)   pin 6
 pin 7          o o          pin 8
 pin 9  (GND)   o o          pin 10
 pin 11 (GPIO17)o o          pin 12
 pin 13 (GPIO27)o o  (GND)   pin 14
```

**LED (status light):**
- Long leg of the LED → the **330 Ω resistor** → **pin 11** (GPIO17)
- Short leg of the LED → **pin 9** (GND)

**Push button (talk button):**
- One leg → **pin 13** (GPIO27)
- The other leg (diagonally opposite on a 4-leg button) → **pin 14** (GND)

Use a breadboard and female-to-male jumper wires, so nothing needs soldering. Power on, then:

```bash
cd ~/Birthday-/ai-agent
bash run.sh --led-pin 17 --button-pin 27
```

Now press the **button** instead of Enter. The LED is **off** while it waits, **blinks** while it
works, and stays **on** while it speaks.

---

## Step 10: Make it start by itself

Once the button works, make the assistant start every time the Pi gets power:

```bash
bash install_autostart.sh
```

Now you can unplug the monitor, keyboard and mouse. Plug in power and the speakerphone, wait about
a minute until it says "I'm ready", then press the button and talk.

- See what it's doing: `journalctl --user -u voice-agent -f` (from a terminal or over SSH)
- Turn auto-start off: `systemctl --user disable --now voice-agent`

**Control it from your laptop without a monitor** (SSH): in your laptop's terminal or PowerShell,
type `ssh yourusername@assistant.local` and enter the password from step 2.

---

## Something went wrong?

| Problem | Fix |
|---|---|
| "can't reach my brain: the API key is missing or wrong" | Run `rm ~/.config/voice-agent/env` then `bash setup_pi.sh` and paste the key again. Check you added credits. |
| It doesn't hear you | Step 7. Speak within 8 seconds of pressing the button. |
| "speech service unreachable" | Check the Wi-Fi. Listening uses a free online speech service. |
| No voice, but text appears | Step 7: choose the USB speakerphone as output. Then run `espeak-ng hello` to test. |
| Robot-sounding voice | That's the free offline voice. A nicer voice is a possible next step. |
| Getting the newest version of the code | `cd ~/Birthday-/ai-agent && git pull` |
| Pi feels hot or keeps restarting | Use the official power supply and a case with a fan. |
