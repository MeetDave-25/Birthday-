"""Voice AI agent: speak a goal, the agent investigates, then speaks a summary and saves a full report.

    python main.py                                   # voice in and out, if mic/speaker are available
    python main.py --project ..                      # also let it read a local website folder
    python main.py --text                            # type instead of talk
    python main.py --led-pin 17 --button-pin 27      # Raspberry Pi: status LED on GPIO17, talk button on GPIO27
"""

from __future__ import annotations

import argparse
from datetime import datetime
from pathlib import Path

import anthropic

from brain import Brain
from voice import Ears, Mouth, StatusLight

STOP_WORDS = {"stop", "exit", "quit", "goodbye", "bye"}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--project", help="folder of a local website/project the agent may read")
    parser.add_argument("--text", action="store_true", help="type and read instead of mic and speaker")
    parser.add_argument("--led-pin", type=int, help="GPIO pin of a status LED (Raspberry Pi)")
    parser.add_argument("--button-pin", type=int, help="GPIO pin of a push-to-talk button (Raspberry Pi)")
    parser.add_argument("--reports", default="reports", help="where to save the written reports")
    args = parser.parse_args()

    brain = Brain(project_dir=args.project)
    ears, mouth, light = Ears(not args.text, args.button_pin), Mouth(not args.text), StatusLight(args.led_pin)
    reports = Path(args.reports)
    reports.mkdir(exist_ok=True)

    mouth.say("Hi, I'm ready. Tell me what you want me to work on.")
    while True:
        light.idle()
        goal = ears.listen()
        if not goal:
            continue
        if goal.lower().strip(" .!") in STOP_WORDS:
            mouth.say("Okay, goodbye.")
            break
        if goal.lower().strip(" .!") in {"new topic", "reset"}:
            brain.reset()
            mouth.say("Okay, starting fresh.")
            continue

        light.thinking()
        print("Working on it...")
        try:
            reply = brain.ask(goal)
        except anthropic.AuthenticationError:
            mouth.say("I can't reach my brain: the API key is missing or wrong.")
            break
        except anthropic.APIConnectionError:
            mouth.say("I can't reach the internet right now.")
            continue
        except anthropic.APIStatusError as exc:
            print(f"API error {exc.status_code}: {exc.message}")
            mouth.say("Something went wrong on the server. Please try again.")
            continue

        if reply.report:
            path = reports / f"{datetime.now():%Y%m%d-%H%M%S}.md"
            path.write_text(f"# {goal}\n\n{reply.report}\n", encoding="utf-8")
            print(f"[full report saved to {path}]")
        light.speaking()
        mouth.say(reply.spoken)


if __name__ == "__main__":
    main()
