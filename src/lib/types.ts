import type { PlaybookOptionValues } from "./playbookOptions";

export interface HunterStats {
  charm: number;
  cool: number;
  sharp: number;
  tough: number;
  weird: number;
}

export interface HunterLink {
  name: string;
  url: string;
}

export interface Hunter {
  id: string;
  name: string;
  playbook: string;
  playedBy: string;
  stats: HunterStats;
  moves: string[];
  gear: string[];
  options: string[];
  playbookOptions: PlaybookOptionValues;
  luck: number;
  harm: number;
  experience: number;
  notes: string;
  playerNotes: string;
  keeperNotes: string;
  imageUrl: string;
  imageData: string;
  playerEmails: string[];
  archived?: boolean;
  links?: HunterLink[];
}

export interface RollRecord {
  id: string;
  hunterId: string;
  hunterName: string;
  stat: keyof HunterStats;
  dice: number[];
  modifier: number;
  total: number;
  outcome: "success" | "mixed" | "miss";
  rolledBy: string;
  rolledAt: number;
}

export interface AccessRequest {
  email: string;
  name: string;
  requestedAt: number;
}

export interface Mystery {
  id: string;
  title: string;
  description: string;
  status: "active" | "completed";
  playerNotes: string;
  keeperNotes: string;
  createdAt: number;
}

export interface Session {
  id: string;
  sessionNumber: number;
  date: string;
  summary: string;
  transcript: string;
  transcriptName: string;
  playerNotes: string;
  keeperNotes: string;
  createdAt: number;
}

export type Role = "player" | "keeper" | null;

export interface Grant {
  email: string;
  role: "keeper" | "player";
  addedAt: number;
  addedBy: string;
  name?: string;
  nameSetByKeeper?: boolean;
}
