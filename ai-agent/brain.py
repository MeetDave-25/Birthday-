"""The agent's brain: Claude with web search, web fetch and read access to a local project.

You give it a goal ("check my site and tell me what needs updating"). It decides on its own
which pages to open, which files to read and what to search for, then answers with:
  - a short spoken summary (read aloud by the device)
  - a full written report (saved to reports/)
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

import anthropic

MODEL = "claude-opus-5-5"
MAX_STEPS = 25  # safety cap on tool round-trips per request

SYSTEM_PROMPT = """You are a voice-first engineering assistant that lives in a small device on the user's desk.
The user speaks a goal; you work on it like an agent: look at websites, read the project's files,
search the web when you need current facts, then report back.

Typical requests: review a website and say what needs updating; plan how to build something new and
which tools and stack to use; explain what is wrong with a page.

How to work:
- Investigate before answering. Open the actual pages and files rather than guessing.
- Be concrete: name the file, the section, the problem and the fix.
- When proposing a build, give the stack (frontend, backend, hosting, database) and why, then the steps.

How to answer (always both parts, in this order):
<spoken>
2 to 5 short sentences meant to be heard, not read: no markdown, no URLs, no code, no lists.
Lead with the most important finding. End by saying the full plan is in the report if there is one.
</spoken>
<report>
The full written answer in Markdown: findings, what to update, the build plan and the stack.
</report>"""


@dataclass
class AgentReply:
    spoken: str
    report: str


class Brain:
    def __init__(self, project_dir: str | None = None):
        self.client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY or an `ant auth login` profile
        self.project_dir = Path(project_dir).resolve() if project_dir else None
        self.messages: list = []  # kept between requests so follow-up questions work
        self.container_id: str | None = None

    # ---------- tools that run on this device ----------

    def _tools(self) -> list[dict]:
        tools: list[dict] = [
            {"type": "web_search_20260318", "name": "web_search", "max_uses": 5},
            {"type": "web_fetch_20260318", "name": "web_fetch", "max_uses": 10},
        ]
        if self.project_dir:
            tools += [
                {
                    "name": "list_project_files",
                    "description": "List the files of the user's local website/project (relative paths).",
                    "input_schema": {"type": "object", "properties": {}, "additionalProperties": False},
                    "strict": True,
                },
                {
                    "name": "read_project_file",
                    "description": "Read one text file of the user's local project, by relative path from list_project_files.",
                    "input_schema": {
                        "type": "object",
                        "properties": {"path": {"type": "string"}},
                        "required": ["path"],
                        "additionalProperties": False,
                    },
                    "strict": True,
                },
            ]
        return tools

    def _run_local_tool(self, name: str, args: dict) -> str:
        root = self.project_dir
        if name == "list_project_files":
            files = [
                str(p.relative_to(root))
                for p in sorted(root.rglob("*"))
                if p.is_file() and not any(part.startswith(".") for part in p.relative_to(root).parts)
            ]
            return "\n".join(files[:500]) or "(no files)"
        if name == "read_project_file":
            target = (root / args["path"]).resolve()
            if root not in target.parents and target != root:
                raise ValueError("path is outside the project folder")
            text = target.read_text(encoding="utf-8", errors="replace")
            return text[:100_000]
        raise ValueError(f"unknown tool {name}")

    # ---------- the agent loop ----------

    def ask(self, goal: str, on_status=print) -> AgentReply:
        self.messages.append({"role": "user", "content": goal})

        for _ in range(MAX_STEPS):
            response = self.client.beta.messages.create(
                model=MODEL,
                max_tokens=16000,
                system=SYSTEM_PROMPT,
                tools=self._tools(),
                messages=self.messages,
                thinking={"type": "adaptive"},
                output_config={"effort": "high"},
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",  # if a request is declined, the API retries it on a fallback model
                **({"container": self.container_id} if self.container_id else {}),
            )
            if response.container:
                self.container_id = response.container.id
            self.messages.append({"role": "assistant", "content": response.content})

            for block in response.content:
                if block.type == "server_tool_use":
                    on_status(f"  -> {block.name}: {json.dumps(block.input)[:120]}")

            if response.stop_reason == "pause_turn":
                continue  # server tools still running; send it back unchanged to resume
            if response.stop_reason == "tool_use":
                self.messages.append({"role": "user", "content": self._answer_tool_calls(response, on_status)})
                continue
            if response.stop_reason == "refusal":
                return AgentReply("Sorry, I can't help with that one.", "")
            if response.stop_reason == "max_tokens":
                on_status("  (answer hit the length limit and may be cut short)")
            return self._parse("".join(b.text for b in response.content if b.type == "text"))

        return AgentReply("I ran out of steps before finishing. Try a narrower question.", "")

    def _answer_tool_calls(self, response, on_status) -> list[dict]:
        results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            on_status(f"  -> {block.name}: {json.dumps(block.input)[:120]}")
            try:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": self._run_local_tool(block.name, block.input)})
            except Exception as exc:  # tell Claude what went wrong so it can adjust
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": f"Error: {exc}", "is_error": True})
        return results

    @staticmethod
    def _parse(text: str) -> AgentReply:
        spoken = re.search(r"<spoken>(.*?)</spoken>", text, re.S)
        report = re.search(r"<report>(.*?)(?:</report>|$)", text, re.S)
        return AgentReply(
            spoken=(spoken.group(1) if spoken else text[:600]).strip(),
            report=(report.group(1) if report else text).strip(),
        )

    def reset(self):
        self.messages, self.container_id = [], None
