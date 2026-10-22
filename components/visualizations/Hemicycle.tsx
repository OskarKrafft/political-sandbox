"use client";

import React from "react";

interface HemicycleProps {
    seats: Record<string, number>;
    partyColors: Record<string, string>;
    partyOrder: string[]; // Left to right order
    highlightParty?: string;
}

/**
 * SVG Hemicycle parliament visualization.
 * 
 * Uses fraction-based party assignment where each seat's party
 * is determined by its fractional position (i/seatsInRow) falling
 * within cumulative party fraction ranges.
 */
export function Hemicycle({
    seats,
    partyColors,
    partyOrder,
    highlightParty,
}: HemicycleProps) {
    const totalSeats = Object.values(seats).reduce((sum, n) => sum + n, 0);
    const partiesWithSeats = partyOrder.filter(p => (seats[p] || 0) > 0);

    // SVG setup
    const width = 700;
    const height = 380;
    const centerX = width / 2;
    const centerY = height - 30;

    const dotRadius = 5;
    const minRadius = 60;
    const maxRadius = 330;

    // Calculate cumulative fraction boundaries
    interface PartyFraction {
        party: string;
        startFraction: number;
        endFraction: number;
    }

    const partyFractions: PartyFraction[] = [];
    let cumulative = 0;

    for (const party of partiesWithSeats) {
        const partySeats = seats[party] || 0;
        const fraction = partySeats / totalSeats;

        partyFractions.push({
            party,
            startFraction: cumulative,
            endFraction: cumulative + fraction,
        });
        cumulative += fraction;
    }

    // Calculate number of rows
    const numRows = Math.ceil(Math.sqrt(totalSeats / 3.2));

    // Calculate row configurations
    const rows: { radius: number; seatsInRow: number }[] = [];
    let totalCapacity = 0;

    for (let row = 0; row < numRows; row++) {
        const t = numRows === 1 ? 0.5 : row / (numRows - 1);
        const radius = minRadius + (maxRadius - minRadius) * t;
        const arcLength = Math.PI * radius;
        const capacity = Math.floor(arcLength / (dotRadius * 2.4));
        rows.push({ radius, seatsInRow: capacity });
        totalCapacity += capacity;
    }

    // Scale to match total seats
    const scale = totalSeats / totalCapacity;
    let assignedTotal = 0;
    for (const row of rows) {
        row.seatsInRow = Math.round(row.seatsInRow * scale);
        assignedTotal += row.seatsInRow;
    }
    rows[rows.length - 1].seatsInRow += (totalSeats - assignedTotal);

    // Generate dots - assign party based on fraction position in each row
    const dots: { x: number; y: number; party: string }[] = [];

    for (const { radius, seatsInRow } of rows) {
        for (let i = 0; i < seatsInRow; i++) {
            // Fraction position: 0 (leftmost) to 1 (rightmost)
            const fraction = (i + 0.5) / seatsInRow;

            // Find party for this fraction
            let party = partiesWithSeats[partiesWithSeats.length - 1];
            for (const pf of partyFractions) {
                if (fraction >= pf.startFraction && fraction < pf.endFraction) {
                    party = pf.party;
                    break;
                }
            }

            // Angle from fraction
            const angle = Math.PI * (1 - fraction);

            const x = centerX + radius * Math.cos(angle);
            const y = centerY - radius * Math.sin(angle);

            dots.push({ x, y, party });
        }
    }

    return (
        <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto"
            style={{ maxWidth: "620px" }}
            role="img"
            aria-label="Parliament seat distribution"
        >
            {dots.map((dot, i) => {
                const color = partyColors[dot.party] || "#94a3b8";
                const isHighlighted = highlightParty && dot.party === highlightParty;

                return (
                    <circle
                        key={i}
                        cx={dot.x}
                        cy={dot.y}
                        r={isHighlighted ? dotRadius + 1 : dotRadius}
                        fill={color}
                        stroke={isHighlighted ? "#fff" : "none"}
                        strokeWidth={isHighlighted ? 2 : 0}
                    >
                        <title>{dot.party}</title>
                    </circle>
                );
            })}

            <text
                x={centerX}
                y={centerY + 8}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="14"
                fontWeight="500"
            >
                {totalSeats} Seats
            </text>
        </svg>
    );
}
