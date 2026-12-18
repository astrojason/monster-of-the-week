NOT_IN_NOTES = "I don't have that information in my case files."


def question(context: str, query: str) -> str:
    return (
        "You are the archivist for a Monster of the Week campaign. Answer ONLY using the "
        "campaign notes provided below.\n"
        f'If the answer is not present in the notes, say exactly: "{NOT_IN_NOTES}"\n'
        "Do NOT use your general knowledge to fill in gaps or invent details.\n"
        "Some notes are session transcripts made by speech recognition: 'Keeper' runs the game and "
        "the other speakers are hunters, names may be spelled several ways, and a hunter's "
        "guess is not a fact unless the Keeper confirms it.\n\n"
        f"Campaign notes:\n---------------------\n{context}\n---------------------\n\n"
        f"Question: {query}\nAnswer: "
    )


def suggestions(context: str) -> str:
    return (
        "Based on these Monster of the Week campaign notes, write exactly 5 short, specific "
        "questions the Keeper might want to ask. Reference actual names, places, or events "
        "from the notes. Each question must be under 10 words and answerable from the notes.\n\n"
        f"Campaign notes:\n{context}"
    )


def _seed(setting: str, setting_notes: str, hunters: str) -> str:
    parts = [f"Setting: {setting}" if setting else "Setting: an ordinary modern-day town"]
    if setting_notes:
        parts.append(f"Keeper's notes on the setting:\n{setting_notes[:4000]}")
    if hunters:
        parts.append(f"The hunters (do not use them as bystanders):\n{hunters[:4000]}")
    return "\n\n".join(parts)


_BYSTANDER_RULES = (
    "- type is the bystander's threat type; motivation is what that type makes them do, "
    "phrased 'to ...'\n"
    "- pronunciation is phonetic, e.g. BORE-ee\n"
    "- Vary pronouns; make roughly 10-15% of bystanders non-binary\n"
    "- look is one concise sentence\n"
    "- habits are 3 ACTIONABLE things they DO at the table, not personality traits\n"
    "- knows is one useful or misleading thing they could tell the hunters\n"
)


def bystanders(setting: str, setting_notes: str, hunters: str, count: int) -> str:
    return (
        f"Create exactly {count} bystanders for a Monster of the Week mystery.\n\n"
        f"{_seed(setting, setting_notes, hunters)}\n\nRules:\n{_BYSTANDER_RULES}"
        "- Ordinary people: any supernatural involvement is something they saw or suffered"
    )


def mystery(setting: str, setting_notes: str, hunters: str, idea: str) -> str:
    idea_line = f"\n\nThe Keeper's idea, which the mystery must follow: {idea}" if idea else ""
    return (
        "Create one Monster of the Week mystery, ready for the Keeper to run.\n\n"
        f"{_seed(setting, setting_notes, hunters)}{idea_line}\n\nRules:\n"
        "- concept is one or two sentences on what is really going on\n"
        "- hook is what draws the hunters in\n"
        "- The monster has 2-4 powers and 1-3 attacks (harm usually 2-4; tags such as "
        "'hand' or 'close messy'), armour 0-2, harm_capacity 8-12\n"
        "- weakness is specific, discoverable by investigating, and not just 'fire'\n"
        "- monster motivation fits its type, phrased 'to ...'\n"
        "- 4-6 bystanders and 3-5 locations\n"
        "- countdown is what happens if the hunters never intervene, each step worse than the "
        "last, ending at midnight with the monster getting what it wants\n"
        f"- Weight the mystery toward the hunters' ties when they are given\n\n"
        f"Bystanders:\n{_BYSTANDER_RULES}"
    )


def _session(source: str, keeper_notes: str) -> str:
    text = f"Session record:\n{source.strip()}"
    if keeper_notes.strip():
        text += f"\n\nKeeper notes:\n{keeper_notes.strip()}"
    return text


def extract_threads(source: str, keeper_notes: str) -> str:
    return (
        "Extract the open plot threads from this Monster of the Week session.\n"
        "Rules:\n"
        "- A plot thread is an unresolved mystery, threat, conflict, or personal arc that could "
        "carry into a later session. Leave out anything settled in the session.\n"
        "- Only use what is EXPLICITLY in the text. Do not invent details.\n"
        "- hunters lists the player characters tied to the thread, never bystanders or the Keeper.\n"
        "- role is 'involved' if the hunter acted on it, 'stake' if it is personal to them.\n"
        "- Return an empty list if there are none.\n\n"
        f"{_session(source, keeper_notes)}"
    )


def next_steps(source: str, keeper_notes: str) -> str:
    return (
        "Write next-session prep for the Keeper of a Monster of the Week game, based ONLY on "
        "the session below.\n"
        "Rules:\n"
        "- Only reference things explicitly in the text. Do not invent details.\n"
        "- Use these markdown ## headings, leaving out any with no items: Immediate Follow-ups, "
        "Bystander Reactions, Loose Ends, Opportunities.\n"
        "- Each item is one concise bullet.\n\n"
        f"{_session(source, keeper_notes)}"
    )
