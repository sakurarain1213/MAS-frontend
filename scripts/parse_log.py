#!/usr/bin/env python3
"""Parse MAS simulation log into structured data for frontend visualization."""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Dict, List, Optional

LOG_ENTRY_PATTERN = re.compile(
    r"^(?P<timestamp>\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\s*\|\s*"
    r"(?P<level>[A-Z]+)\s*\|\s*PID:(?P<pid>\d+)\s*\|\s*(?P<source>[^-]+)-\s*(?P<message>.*)$"
)
TICK_PATTERN = re.compile(r"Tick\s+(?P<tick>\d+)")
AGENT_QUOTED_PATTERN = re.compile(r"Agent '([^']+)'")
AGENT_UNQUOTED_PATTERN = re.compile(
    r"Agent ([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)+)"
)

AGENT_SUBMODULES = ["perceive", "act", "plan", "reflect", "state", "profile"]
ENVIRONMENT_SUBMODULES = ["space_time", "relationship"]
ACTION_SUBMODULES = ["communicate", "tools", "other"]
SYSTEM_SUBMODULES = ["messager", "timer", "recorder"]

AGENT_SOURCE_PREFIX = "examples.distributed_test.plugins.agent."
ACTION_SOURCE_PREFIX = "examples.distributed_test.plugins.action."
ENVIRONMENT_SOURCE_PREFIX = "examples.distributed_test.plugins.environment."
SYSTEM_SOURCE_PREFIX = "agentlego_distributed.mas.system."


def _make_tick_key(run_id: int, tick_value):
    if isinstance(tick_value, int):
        return f"run{run_id}_tick{tick_value}"
    return f"run{run_id}_{tick_value}"


def _make_tick_label(run_id: int, tick_value) -> str:
    if isinstance(tick_value, int):
        return f"Run {run_id} · Tick {tick_value}"
    if isinstance(tick_value, str) and tick_value == "setup" and run_id == 0:
        return "Setup"
    readable = tick_value.replace("_", " ") if isinstance(tick_value, str) else str(tick_value)
    return f"Run {run_id} · {readable.title()}"


def _create_tick_record(tick_value, run_id: int):
    is_numeric = isinstance(tick_value, int)
    return {
        "key": _make_tick_key(run_id, tick_value),
        "run": run_id,
        "tick": tick_value if is_numeric else None,
        "label": _make_tick_label(run_id, tick_value),
        "logs": [],
        "agent": {"__all__": {sub: [] for sub in AGENT_SUBMODULES}},
        "environment": {sub: [] for sub in ENVIRONMENT_SUBMODULES},
        "action": {sub: [] for sub in ACTION_SUBMODULES},
        "system": {sub: [] for sub in SYSTEM_SUBMODULES},
        "uncategorized": [],
        "agent_ids": set(),
    }


def _ensure_agent_bucket(tick_record: dict, agent_name: str) -> dict:
    agent_bucket = tick_record["agent"].setdefault(
        agent_name, {sub: [] for sub in AGENT_SUBMODULES}
    )
    return agent_bucket


def _extract_agents(message: str) -> List[str]:
    matches = AGENT_QUOTED_PATTERN.findall(message)
    if matches:
        return list(dict.fromkeys(matches))
    matches = [m for m in AGENT_UNQUOTED_PATTERN.findall(message) if "AgentGroup" not in m]
    return list(dict.fromkeys(matches))


def _ensure_tick_record(
    tick_records: Dict[str, dict],
    tick_order: List[str],
    run_id: int,
    tick_value,
):
    key = _make_tick_key(run_id, tick_value)
    if key not in tick_records:
        tick_records[key] = _create_tick_record(tick_value, run_id)
        tick_order.append(key)
    return tick_records[key]


def _detect_agent_submodule(source_lower: str) -> Optional[str]:
    if AGENT_SOURCE_PREFIX not in source_lower:
        return None
    for submodule in AGENT_SUBMODULES:
        if f".{submodule}." in source_lower:
            return submodule
    return None


def _detect_action_submodule(source_lower: str) -> Optional[str]:
    if ACTION_SOURCE_PREFIX not in source_lower:
        return None
    if ".communicate." in source_lower:
        return "communicate"
    if ".tools." in source_lower:
        return "tools"
    if ".other." in source_lower:
        return "other"
    return None


def _detect_environment_submodule(source_lower: str) -> Optional[str]:
    if ENVIRONMENT_SOURCE_PREFIX not in source_lower:
        return None
    if ".space_time" in source_lower:
        return "space_time"
    if ".relationship" in source_lower:
        return "relationship"
    return None


def _detect_system_submodule(source_lower: str) -> Optional[str]:
    if SYSTEM_SOURCE_PREFIX not in source_lower:
        return None
    if ".messager" in source_lower:
        return "messager"
    if ".timer" in source_lower:
        return "timer"
    if ".recorder" in source_lower:
        return "recorder"
    return None


def parse_log_file(log_path: Path) -> dict:
    tick_records: Dict[str, dict] = {}
    tick_order: List[str] = []
    all_agents: set[str] = set()
    context = {"run": 0, "tick_value": "setup"}

    _ensure_tick_record(tick_records, tick_order, context["run"], context["tick_value"])

    current_entry: Optional[dict] = None

    with log_path.open("r", encoding="utf-8") as handle:
        for raw_line in handle:
            line = raw_line.rstrip("\n")
            match = LOG_ENTRY_PATTERN.match(line)
            if match:
                if current_entry is not None:
                    _process_entry(
                        current_entry,
                        tick_records,
                        tick_order,
                        context,
                        all_agents,
                    )
                current_entry = {
                    "timestamp": match.group("timestamp"),
                    "level": match.group("level"),
                    "pid": match.group("pid"),
                    "source": match.group("source").strip(),
                    "message": match.group("message"),
                }
            else:
                if current_entry is not None:
                    current_entry["message"] += "\n" + line
                else:
                    continue
        if current_entry is not None:
            _process_entry(
                current_entry,
                tick_records,
                tick_order,
                context,
                all_agents,
            )

    for record in tick_records.values():
        if isinstance(record.get("agent_ids"), set):
            record["agent_ids"] = sorted(record["agent_ids"])
        else:
            record["agent_ids"] = sorted([aid for aid in record["agent"].keys() if aid != "__all__"])

    ordered_ticks = [tick_records[key] for key in tick_order]

    return {
        "agents": sorted(all_agents),
        "ticks": ordered_ticks,
    }


def _process_entry(
    entry: dict,
    tick_records: Dict[str, dict],
    tick_order: List[str],
    context: dict,
    all_agents: set,
) -> None:
    message_lower = entry["message"].lower()
    source_lower = entry["source"].lower()

    if "starting simulation run" in message_lower:
        context["run"] += 1
        context["tick_value"] = "setup"

    tick_match = TICK_PATTERN.search(entry["message"])
    if tick_match:
        context["tick_value"] = int(tick_match.group("tick"))

    tick_record = _ensure_tick_record(
        tick_records,
        tick_order,
        context["run"],
        context["tick_value"],
    )
    tick_record["logs"].append(entry)

    categorized = False

    system_category = _detect_system_submodule(source_lower)
    if system_category:
        tick_record["system"][system_category].append(entry)
        categorized = True

    environment_category = _detect_environment_submodule(source_lower)
    if environment_category:
        tick_record["environment"][environment_category].append(entry)
        categorized = True

    action_category = _detect_action_submodule(source_lower)
    if action_category:
        tick_record["action"][action_category].append(entry)
        categorized = True

    agent_category = _detect_agent_submodule(source_lower)
    if agent_category:
        agents = _extract_agents(entry["message"])
        appended = False
        for agent_name in agents:
            all_agents.add(agent_name)
            tick_record["agent_ids"].add(agent_name)
            agent_bucket = _ensure_agent_bucket(tick_record, agent_name)
            agent_bucket[agent_category].append(entry)
            appended = True
        if appended or not agents:
            tick_record["agent"]["__all__"][agent_category].append(entry)
            categorized = True

    if not categorized:
        tick_record["uncategorized"].append(entry)


def write_output(data: dict, output_path: Path, as_js: bool = False) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if as_js:
        json_payload = json.dumps(data, indent=2, ensure_ascii=True)
        output_path.write_text(f"window.LOG_DATA = {json_payload};\n", encoding="utf-8")
    else:
        with output_path.open("w", encoding="utf-8") as handle:
            json.dump(data, handle, indent=2, ensure_ascii=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Parse MAS simulation log for frontend use.")
    parser.add_argument("log", type=Path, nargs="?", default=Path("logs/simulation.log"), help="Path to the log file")
    parser.add_argument("--json", type=Path, default=Path("frontend/data/logData.json"), help="Where to write JSON output")
    parser.add_argument("--js", type=Path, default=Path("frontend/data/logData.js"), help="Where to write JS output (window.LOG_DATA)")
    args = parser.parse_args()

    if not args.log.exists():
        parser.error(f"Log file not found: {args.log}")

    data = parse_log_file(args.log)

    write_output(data, args.json, as_js=False)
    write_output(data, args.js, as_js=True)


if __name__ == "__main__":
    main()
