"""Shapes shared by the LLM's structured replies, the API, and the notes written to the vault."""

from typing import Literal

from pydantic import BaseModel

BystanderType = Literal[
    "Busybody", "Detective", "Gossip", "Helper", "Innocent",
    "Official", "Skeptic", "Victim", "Witness",
]
MonsterType = Literal[
    "Beast", "Breeder", "Collector", "Destroyer", "Devourer", "Executioner",
    "Parasite", "Queen", "Sorcerer", "Tempter", "Torturer", "Trickster",
]
LocationType = Literal[
    "Crossroads", "Deathtrap", "Den", "Fortress", "Hellgate", "Hub",
    "Lab", "Labyrinth", "Maze", "Prison", "Wilds",
]


class Bystander(BaseModel):
    name: str
    pronunciation: str
    type: BystanderType
    motivation: str
    pronouns: str
    occupation: str
    look: str
    habits: list[str]
    knows: str


class Bystanders(BaseModel):
    bystanders: list[Bystander]


class Attack(BaseModel):
    name: str
    harm: int
    tags: str


class Monster(BaseModel):
    name: str
    type: MonsterType
    motivation: str
    description: str
    powers: list[str]
    attacks: list[Attack]
    armour: int
    harm_capacity: int
    weakness: str


class Location(BaseModel):
    name: str
    type: LocationType
    description: str


class Countdown(BaseModel):
    day: str
    shadows: str
    sunset: str
    dusk: str
    nightfall: str
    midnight: str


class Mystery(BaseModel):
    title: str
    concept: str
    hook: str
    monster: Monster
    bystanders: list[Bystander]
    locations: list[Location]
    countdown: Countdown


class ThreadHunter(BaseModel):
    name: str
    role: Literal["involved", "stake"]


class ProposedThread(BaseModel):
    title: str
    description: str
    hunters: list[ThreadHunter]


class ProposedThreads(BaseModel):
    proposed: list[ProposedThread]


class Thread(ProposedThread):
    id: str = ""
    status: Literal["active", "dormant", "resolved"] = "active"


class Questions(BaseModel):
    questions: list[str]


class NoteFile(BaseModel):
    path: str
    content: str
