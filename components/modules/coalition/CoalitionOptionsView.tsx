"use client";

import React from "react";
import { CoalitionOption } from "@/lib/game-engine/modules/CoalitionModule";
import { Card, CardContent } from "@/components/ui/card";

interface CoalitionOptionsViewProps {
    options: CoalitionOption[];
    onSelect: (optionId: string) => void;
}

const PARTY_COLORS: Record<string, string> = {
    CDU: "#333333",
    "CDU/CSU": "#333333",
    SPD: "#E3000F",
    GRUNE: "#46962b",
    "Die Grünen": "#46962b",
    FDP: "#FFED00",
    AFD: "#009EE0",
    LINKE: "#BE3075",
    BSW: "#FF8000",
    SSW: "#003F87",
};

export const CoalitionOptionsView: React.FC<CoalitionOptionsViewProps> = ({
    options,
    onSelect,
}) => {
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
                        Coalition Options
                    </h1>
                    <p
                        style={{
                            fontSize: "18px",
                            color: "#475569",
                            maxWidth: "600px",
                            lineHeight: 1.6,
                        }}
                    >
                        Select a coalition to begin negotiations. Viable coalitions are
                        highlighted in green.
                    </p>
                </div>

                {/* Coalition Option Cards */}
                <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "24px" }}>
                    {options.map((option) => (
                        <Card
                            key={option.id}
                            onClick={() => option.isViable && onSelect(option.id)}
                            style={{
                                cursor: option.isViable ? "pointer" : "not-allowed",
                                opacity: option.isViable ? 1 : 0.6,
                                border: option.isViable ? "2px solid #10b981" : "1px solid #e2e8f0",
                                transition: "all 0.2s ease",
                            }}
                            className={option.isViable ? "hover:shadow-lg hover:-translate-y-0.5" : ""}
                        >
                            <CardContent style={{ padding: "32px" }}>
                                {/* Header Row */}
                                <div
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "flex-start",
                                        gap: "24px",
                                        marginBottom: "24px",
                                    }}
                                >
                                    <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                                        {/* Party color indicators */}
                                        <div style={{ display: "flex", marginLeft: "-4px" }}>
                                            {option.partners.map((party, idx) => (
                                                <div
                                                    key={party}
                                                    style={{
                                                        width: "28px",
                                                        height: "28px",
                                                        borderRadius: "50%",
                                                        backgroundColor: PARTY_COLORS[party],
                                                        border: "3px solid white",
                                                        boxShadow: "0 1px 3px rgba(0,0,0,0.15)",
                                                        marginLeft: idx === 0 ? "0" : "-8px",
                                                    }}
                                                    title={party}
                                                />
                                            ))}
                                        </div>

                                        <h3
                                            style={{
                                                fontSize: "22px",
                                                fontWeight: 700,
                                                color: "#0f172a",
                                                margin: 0,
                                            }}
                                        >
                                            {option.partners.join(" + ")}
                                        </h3>

                                        {/* Status badges */}
                                        <div style={{ display: "flex", gap: "8px" }}>
                                            {option.isViable && (
                                                <span
                                                    style={{
                                                        padding: "4px 12px",
                                                        borderRadius: "9999px",
                                                        backgroundColor: "#dcfce7",
                                                        color: "#16a34a",
                                                        fontSize: "12px",
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    Recommended
                                                </span>
                                            )}
                                            {!option.isMajority && (
                                                <span
                                                    style={{
                                                        padding: "4px 12px",
                                                        borderRadius: "9999px",
                                                        backgroundColor: "#fee2e2",
                                                        color: "#dc2626",
                                                        fontSize: "12px",
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    No Majority
                                                </span>
                                            )}
                                            {!option.isViable && option.isMajority && (
                                                <span
                                                    style={{
                                                        padding: "4px 12px",
                                                        borderRadius: "9999px",
                                                        backgroundColor: "#fef3c7",
                                                        color: "#d97706",
                                                        fontSize: "12px",
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {option.reason}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                                        <span
                                            style={{
                                                fontSize: "32px",
                                                fontWeight: 700,
                                                color: "#0f172a",
                                            }}
                                        >
                                            {option.seats}
                                        </span>
                                        <span
                                            style={{
                                                fontSize: "14px",
                                                color: "#94a3b8",
                                                marginLeft: "4px",
                                            }}
                                        >
                                            / 630 seats
                                        </span>
                                    </div>
                                </div>

                                {/* Progress Bar */}
                                <div style={{ position: "relative" }}>
                                    <div
                                        style={{
                                            height: "16px",
                                            backgroundColor: "#f1f5f9",
                                            borderRadius: "9999px",
                                            overflow: "hidden",
                                        }}
                                    >
                                        <div
                                            style={{
                                                height: "100%",
                                                display: "flex",
                                                borderRadius: "9999px",
                                                overflow: "hidden",
                                                width: `${option.percentage}%`,
                                            }}
                                        >
                                            {option.partners.map((party) => (
                                                <div
                                                    key={party}
                                                    style={{
                                                        height: "100%",
                                                        flex: 1,
                                                        backgroundColor: PARTY_COLORS[party],
                                                    }}
                                                />
                                            ))}
                                        </div>
                                    </div>

                                    {/* Majority marker at 50.2% (316/630) - only on the bar */}
                                    <div
                                        style={{
                                            position: "absolute",
                                            top: 0,
                                            height: "16px",
                                            left: "50.2%",
                                            width: "2px",
                                            backgroundColor: "#0f172a",
                                            borderRadius: "1px",
                                        }}
                                        title="Majority threshold (316 seats)"
                                    />

                                    {/* Labels */}
                                    <div
                                        style={{
                                            display: "flex",
                                            justifyContent: "space-between",
                                            marginTop: "8px",
                                            fontSize: "12px",
                                            color: "#94a3b8",
                                        }}
                                    >
                                        <span>0%</span>
                                        <span style={{ fontWeight: 600, color: "#475569" }}>
                                            {option.percentage.toFixed(1)}% of seats
                                        </span>
                                        <span>100%</span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        </div>
    );
};
