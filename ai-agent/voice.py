"""Ears, mouth and a status light. Every part is optional: if a library or the hardware is missing,
the agent falls back to typing and printing, so the same code runs on a laptop and on a Raspberry Pi."""

from __future__ import annotations


class Mouth:
    """Text-to-speech. Uses pyttsx3 (offline: espeak on Linux/Pi, SAPI on Windows, NSSpeech on macOS)."""

    def __init__(self, enabled: bool = True, rate: int = 175):
        self.engine = None
        if enabled:
            try:
                import pyttsx3
                self.engine = pyttsx3.init()
                self.engine.setProperty("rate", rate)
            except Exception as exc:
                print(f"[voice] speech output off ({exc}); printing instead")

    def say(self, text: str):
        print(f"\nAssistant: {text}\n")
        if self.engine:
            self.engine.say(text)
            self.engine.runAndWait()


class Ears:
    """Speech-to-text from a microphone, using the SpeechRecognition package. Falls back to typing."""

    def __init__(self, enabled: bool = True):
        self.sr = self.recognizer = self.mic = None
        if enabled:
            try:
                import speech_recognition as sr
                self.sr, self.recognizer, self.mic = sr, sr.Recognizer(), sr.Microphone()
                with self.mic as source:
                    self.recognizer.adjust_for_ambient_noise(source, duration=1)
            except Exception as exc:
                print(f"[voice] microphone off ({exc}); type your requests instead")
                self.mic = None

    def listen(self) -> str:
        if not self.mic:
            return input("You: ").strip()
        input("Press Enter, then speak... ")
        with self.mic as source:
            audio = self.recognizer.listen(source, timeout=8, phrase_time_limit=30)
        try:
            text = self.recognizer.recognize_google(audio)  # free web recognizer; swap for Whisper offline
        except self.sr.UnknownValueError:
            return ""
        print(f"You: {text}")
        return text


class StatusLight:
    """An LED on a Raspberry Pi GPIO pin: off = idle, blinking = thinking, on = speaking."""

    def __init__(self, pin: int | None):
        self.led = None
        if pin is not None:
            try:
                from gpiozero import LED
                self.led = LED(pin)
            except Exception as exc:
                print(f"[device] status LED off ({exc})")

    def idle(self):
        if self.led:
            self.led.off()

    def thinking(self):
        if self.led:
            self.led.blink(on_time=0.2, off_time=0.2)

    def speaking(self):
        if self.led:
            self.led.on()
