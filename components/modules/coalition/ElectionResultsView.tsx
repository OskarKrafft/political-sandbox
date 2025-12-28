"use client";

import React from "react";
import { ElectionResult } from "@/lib/game-engine/GameState";
import { Hemicycle } from "@/components/visualizations/Hemicycle";
import { Card, CardContent } from "@/components/ui/card";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    Cell,
    LabelList,
} from "recharts";

interface ElectionResultsViewProps {
    election: ElectionResult;
    onContinue: () => void;
}

const PARTY_COLORS: Record<string, string> = {
    "CDU/CSU": "#333333",
    CDU: "#333333",
    SPD: "#E3000F",
    GRUNE: "#46962b",
    "Die Grünen": "#46962b",
    FDP: "#FFED00",
    AFD: "#009EE0",
    LINKE: "#BE3075",
    BSW: "#FF8000",
    SSW: "#003F87",
};

export const ElectionResultsView: React.FC<ElectionResultsViewProps> = ({
    election,
    onContinue,
}) => {
    // Build data sorted by seats (largest to smallest)
    const rawData = Object.entries(election.results)
        .filter(([_, data]) => data.seats > 0)
        .map(([party, data]) => ({
            name: party,
            seats: data.seats,
            percentage: data.percentage,
            color: PARTY_COLORS[party] || "#94a3b8",
        }));

    // Combine CDU and CSU into CDU/CSU if needed
    const cduIndex = rawData.findIndex((d) => d.name === "CDU");
    const csuIndex = rawData.findIndex((d) => d.name === "CSU");

    let chartData = rawData;
    if (cduIndex >= 0 && csuIndex >= 0) {
        const combined = {
            name: "CDU/CSU",
            seats: rawData[cduIndex].seats + rawData[csuIndex].seats,
            percentage: rawData[cduIndex].percentage + rawData[csuIndex].percentage,
            color: "#333333",
        };
        chartData = [
            combined,
            ...rawData.filter((d) => d.name !== "CDU" && d.name !== "CSU"),
        ];
    }

    // Sort by seats descending
    chartData = chartData.sort((a, b) => b.seats - a.seats);

    // Party order for hemicycle (smallest to largest, left to right)
    const partyOrderForHemicycle = [...chartData]
        .sort((a, b) => a.seats - b.seats)
        .map((d) => d.name);

    // Build seats map
    const seats: Record<string, number> = {};
    chartData.forEach((d) => {
        seats[d.name] = d.seats;
    });

    return (
        <div
            style={{
                width: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                padding: "48px 32px",
            }}
        >
            <div
                style={{
                    width: "100%",
                    maxWidth: "900px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "48px",
                }}
            >
                {/* Header */}
                <div style={{ textAlign: "center" }}>
                    <h1
                        style={{
                            fontSize: "36px",
                            fontWeight: 700,
                            color: "#0f172a",
                            marginBottom: "16px",
                        }}
                    >
                        Federal Election 2025
                    </h1>
                    <p
                        style={{
                            fontSize: "18px",
                            color: "#475569",
                            maxWidth: "600px",
                            lineHeight: 1.6,
                        }}
                    >
                        The results are in. The <strong>CDU/CSU</strong> has won the most seats
                        and will lead coalition negotiations. As{" "}
                        <strong style={{ color: "#E3000F" }}>SPD</strong>, you must secure your
                        role in the next government.
                    </p>
                </div>

                {/* Hemicycle Card */}
                <Card className="w-full">
                    <CardContent style={{ padding: "48px", display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <Hemicycle
                            seats={seats}
                            partyColors={PARTY_COLORS}
                            partyOrder={partyOrderForHemicycle}
                            highlightParty="SPD"
                        />
                        <p style={{ marginTop: "32px", fontSize: "14px", color: "#64748b", fontWeight: 500 }}>
                            Majority threshold: {election.majorityThreshold} seats required
                        </p>
                    </CardContent>
                </Card>

                {/* Seat Distribution Card */}
                <Card className="w-full">
                    <CardContent style={{ padding: "48px" }}>
                        <h3
                            style={{
                                fontSize: "12px",
                                fontWeight: 600,
                                color: "#94a3b8",
                                textTransform: "uppercase",
                                letterSpacing: "0.1em",
                                marginBottom: "40px",
                                textAlign: "center",
                            }}
                        >
                            Seat Distribution
                        </h3>

                        <ResponsiveContainer width="100%" height={280}>
                            <BarChart
                                data={chartData}
                                margin={{ top: 30, right: 40, left: 20, bottom: 20 }}
                                barCategoryGap="30%"
                            >
                                <XAxis
                                    dataKey="name"
                                    tick={{ fontSize: 12, fill: "#64748b" }}
                                    axisLine={{ stroke: "#e2e8f0" }}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fontSize: 11, fill: "#64748b" }}
                                    axisLine={false}
                                    tickLine={false}
                                    width={50}
                                />
                                <Tooltip
                                    formatter={(value, _name, props) => [
                                        `${value} seats (${(props as any).payload.percentage}%)`,
                                    ]}
                                    contentStyle={{
                                        borderRadius: "8px",
                                        border: "1px solid #e2e8f0",
                                        boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                                        fontSize: "13px",
                                        backgroundColor: "#fff",
                                    }}
                                    cursor={{ fill: "transparent" }}
                                    labelStyle={{ fontWeight: 600 }}
                                />
                                <Bar dataKey="seats" radius={[6, 6, 0, 0]}>
                                    {chartData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                    <LabelList
                                        dataKey="seats"
                                        position="top"
                                        style={{ fontSize: 12, fill: "#64748b", fontWeight: 500 }}
                                    />
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>

                        {/* Legend - using inline styles for reliable spacing */}
                        <div
                            style={{
                                display: "flex",
                                flexWrap: "wrap",
                                justifyContent: "center",
                                gap: "24px",
                                marginTop: "40px",
                                paddingTop: "24px",
                                borderTop: "1px solid #f1f5f9",
                            }}
                        >
                            {chartData.map((party) => (
                                <div
                                    key={party.name}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        fontSize: "13px",
                                    }}
                                >
                                    <div
                                        style={{
                                            width: "12px",
                                            height: "12px",
                                            borderRadius: "50%",
                                            backgroundColor: party.color,
                                            flexShrink: 0,
                                        }}
                                    />
                                    <span style={{ fontWeight: 500, color: "#334155" }}>{party.name}</span>
                                    <span style={{ color: "#94a3b8" }}>
                                        {party.seats} ({party.percentage}%)
                                    </span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                {/* Continue Button */}
                <button
                    onClick={onContinue}
                    style={{
                        padding: "24px 64px",
                        fontSize: "18px",
                        fontWeight: 600,
                        backgroundColor: "#1e293b",
                        color: "white",
                        border: "none",
                        borderRadius: "14px",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                    }}
                    onMouseOver={(e) => {
                        e.currentTarget.style.backgroundColor = "#334155";
                        e.currentTarget.style.transform = "translateY(-2px)";
                    }}
                    onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = "#1e293b";
                        e.currentTarget.style.transform = "translateY(0)";
                    }}
                >
                    Review Coalition Options →
                </button>
            </div>
        </div>
    );
};
