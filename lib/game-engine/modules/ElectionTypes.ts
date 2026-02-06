
export interface PartyPosition {
    topic: string; // e.g. "Arbeit und Wirtschaft"
    summary: string;
}

export interface ElectionManifesto {
    partyId: string; // e.g. "SPD"
    year: number;
    positions: Record<string, PartyPosition>; // Keyed by Topic
    slogan?: string;
    sourceUrl?: string; // Link to PDF or website
}
