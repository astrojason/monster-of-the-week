"""Generated mysteries and bystanders as Obsidian notes. The desktop app writes them to the vault."""

import re
from datetime import date

from errors import AppError
from models import Bystander, Mystery, NoteFile

BYSTANDER_DIR = "02 Characters/Bystanders"
MYSTERY_DIR = "03 Story/Mysteries"


def safe_name(name: str) -> str:
    """A name that works both as a file name and inside a [[wikilink]]."""
    cleaned = re.sub(r"\s+", " ", re.sub(r'[\\/:*?"<>|#^\[\]]', " ", name)).strip(" .")
    if not cleaned:
        raise AppError(f"'{name}' can't be used as a note name.", "bad_name", 422)
    return cleaned


def _bullets(items: list[str]) -> str:
    return "\n".join(f"- {i}" for i in items)


def bystander_note(b: Bystander, setting: str = "", mystery: str = "") -> NoteFile:
    facts = [
        f"Type: {b.type} ({b.motivation})",
        f"Pronouns: {b.pronouns}",
        f"Pronunciation: {b.pronunciation}",
        f"Occupation: {b.occupation}",
    ]
    if setting:
        facts.append(f"Setting: {setting}")
    if mystery:
        facts.append(f"Mystery: [[{safe_name(mystery)}]]")
    return NoteFile(
        path=f"{BYSTANDER_DIR}/{safe_name(b.name)}.md",
        content=(
            f"# {b.name}\n\n#bystander #generated #date/{date.today().isoformat()}\n\n"
            f"{_bullets(facts)}\n\n## Look\n{b.look}\n\n## Habits\n{_bullets(b.habits)}\n\n"
            f"## What they know\n{b.knows}\n"
        ),
    )


def mystery_notes(m: Mystery, setting: str = "") -> list[NoteFile]:
    """The mystery note, followed by one note per bystander linked from it."""
    mon = m.monster
    attacks = _bullets([f"{a.name}: {a.harm}-harm {a.tags}".strip() for a in mon.attacks])
    people = _bullets([f"[[{safe_name(b.name)}]] ({b.type}): {b.occupation}" for b in m.bystanders])
    places = _bullets([f"**{p.name}** ({p.type}): {p.description}" for p in m.locations])
    steps = _bullets([f"**{k.title()}:** {v}" for k, v in m.countdown.model_dump().items()])
    setting_line = f"\n\n- Setting: {setting}" if setting else ""
    main = NoteFile(
        path=f"{MYSTERY_DIR}/{safe_name(m.title)}.md",
        content=(
            f"# {m.title}\n\n#mystery #generated #date/{date.today().isoformat()}{setting_line}\n\n"
            f"## Concept\n{m.concept}\n\n## Hook\n{m.hook}\n\n"
            f"## Monster: {mon.name}\n{mon.description}\n\n"
            f"- Type: {mon.type} ({mon.motivation})\n- Armour: {mon.armour}\n"
            f"- Harm capacity: {mon.harm_capacity}\n- Weakness: {mon.weakness}\n\n"
            f"### Powers\n{_bullets(mon.powers)}\n\n### Attacks\n{attacks}\n\n"
            f"## Bystanders\n{people}\n\n## Locations\n{places}\n\n## Countdown\n{steps}\n"
        ),
    )
    return [main, *(bystander_note(b, setting, m.title) for b in m.bystanders)]
