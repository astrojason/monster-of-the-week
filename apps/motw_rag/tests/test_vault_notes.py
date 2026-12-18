import pytest

from errors import AppError
from models import Bystander, Mystery
from vault_notes import bystander_note, mystery_notes, safe_name

BYSTANDER = {
    "name": "Officer Reyes", "pronunciation": "RAY-es", "type": "Official",
    "motivation": "to be suspicious", "pronouns": "she/her", "occupation": "Police officer",
    "look": "Tired eyes.", "habits": ["Taps her badge"], "knows": "The glass shook first.",
}
MYSTERY = {
    "title": "Glass: Houses", "concept": "c", "hook": "h",
    "monster": {
        "name": "The Choir", "type": "Executioner", "motivation": "to punish", "description": "d",
        "powers": ["Possess glass"], "attacks": [{"name": "Shards", "harm": 3, "tags": "close messy"}],
        "armour": 1, "harm_capacity": 10, "weakness": "An honest confession",
    },
    "bystanders": [BYSTANDER],
    "locations": [{"name": "Nave", "type": "Deathtrap", "description": "x"}],
    "countdown": dict.fromkeys(["day", "shadows", "sunset", "dusk", "nightfall", "midnight"], "worse"),
}


def test_safe_name():
    assert safe_name("Who? [The] a/b: #1.") == "Who The a b 1"
    with pytest.raises(AppError):
        safe_name("???")


def test_bystander_note():
    note = bystander_note(Bystander(**BYSTANDER), "Church")
    assert note.path == "02 Characters/Bystanders/Officer Reyes.md"
    assert "Type: Official (to be suspicious)" in note.content and "- Taps her badge" in note.content


def test_mystery_and_its_bystanders_link_to_each_other():
    main, person = mystery_notes(Mystery(**MYSTERY))
    assert main.path == "03 Story/Mysteries/Glass Houses.md"
    assert "[[Officer Reyes]]" in main.content and "Shards: 3-harm close messy" in main.content
    assert main.content.index("**Day:**") < main.content.index("**Midnight:**")
    assert "[[Glass Houses]]" in person.content
