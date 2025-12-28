"use client";

import React from "react";
import { NegotiationResult } from "@/lib/modules/CoalitionNegotiator";
import { Card, CardContent } from "@/components/ui/card";

interface AgreementViewProps {
    agreement: NegotiationResult;
    onSign: () => void;
}

const PARTY_COLORS: Record<string, string> = {
    CDU: "#333333",
    "CDU/CSU": "#333333",
    SPD: "#E3000F",
    GRUNE: "#46962b",
    "Die Grünen": "#46962b",
};

// English ministry names mapping
const MINISTRY_NAMES: Record<string, string> = {
    Kanzleramt: "Chancellery",
    Finanzen: "Finance",
    Inneres: "Interior",
    Auswärtiges: "Foreign Affairs",
    "Wirtschaft & Energie": "Economy & Energy",
    Verteidigung: "Defense",
    Justiz: "Justice",
    "Arbeit & Soziales": "Labor & Social Affairs",
    Gesundheit: "Health",
    Verkehr: "Transport",
    "Umwelt & Klimaschutz": "Environment & Climate",
    Landwirtschaft: "Agriculture",
    "Bildung & Familie": "Education & Family",
    Entwicklung: "Development",
    "Wohnen & Bau": "Housing & Construction",
    "Forschung & Raumfahrt": "Research & Space",
    Digitales: "Digital Affairs",
};

export const AgreementView: React.FC<AgreementViewProps> = ({
    agreement,
    onSign,
}) => {
    // Group ministries by party
    const spdMinistries = Object.entries(agreement.ministryDistribution)
        .filter(([_, party]) => party === "SPD")
        .map(([ministry]) => MINISTRY_NAMES[ministry] || ministry);

    const cduMinistries = Object.entries(agreement.ministryDistribution)
        .filter(([_, party]) => party === "CDU")
        .map(([ministry]) => MINISTRY_NAMES[ministry] || ministry);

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
                {/* Success Header */}
                <div style={{ textAlign: "center" }}>
                    <div
                        style={{
                            width: "80px",
                            height: "80px",
                            backgroundColor: "#dcfce7",
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            margin: "0 auto 24px",
                        }}
                    >
                        <svg
                            style={{ width: "40px", height: "40px", color: "#16a34a" }}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M5 13l4 4L19 7"
                            />
                        </svg>
                    </div>
                    <h1
                        style={{
                            fontSize: "36px",
                            fontWeight: 700,
                            color: "#16a34a",
                            marginBottom: "16px",
                        }}
                    >
                        Coalition Agreement Reached!
                    </h1>
                    <p
                        style={{
                            fontSize: "18px",
                            color: "#475569",
                            maxWidth: "600px",
                            lineHeight: 1.6,
                        }}
                    >
                        The parties have successfully negotiated a coalition agreement.
                    </p>
                </div>

                {/* Summary Card */}
                <Card className="w-full">
                    <CardContent style={{ padding: "48px" }}>
                        <h3
                            style={{
                                fontSize: "12px",
                                fontWeight: 600,
                                color: "#94a3b8",
                                textTransform: "uppercase",
                                letterSpacing: "0.1em",
                                marginBottom: "24px",
                            }}
                        >
                            Agreement Summary
                        </h3>

                        {/* Quote */}
                        <blockquote
                            style={{
                                borderLeft: "4px solid #10b981",
                                paddingLeft: "24px",
                                paddingTop: "16px",
                                paddingBottom: "16px",
                                backgroundColor: "#f8fafc",
                                borderRadius: "0 8px 8px 0",
                                fontStyle: "italic",
                                color: "#475569",
                                fontSize: "16px",
                                lineHeight: 1.6,
                                marginBottom: "32px",
                            }}
                        >
                            "{agreement.summary}"
                        </blockquote>

                        {/* Priorities & Stability Grid */}
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "48px" }}>
                            <div>
                                <h4
                                    style={{
                                        fontSize: "16px",
                                        fontWeight: 600,
                                        color: "#0f172a",
                                        marginBottom: "16px",
                                    }}
                                >
                                    Key Priorities
                                </h4>
                                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                                    {agreement.priorities.map((item, idx) => (
                                        <li
                                            key={idx}
                                            style={{
                                                display: "flex",
                                                alignItems: "flex-start",
                                                gap: "12px",
                                                color: "#475569",
                                                fontSize: "15px",
                                                marginBottom: "12px",
                                            }}
                                        >
                                            <span style={{ color: "#10b981", marginTop: "4px" }}>•</span>
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div
                                style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    padding: "32px",
                                    backgroundColor: "#f8fafc",
                                    borderRadius: "16px",
                                }}
                            >
                                <span
                                    style={{
                                        fontSize: "12px",
                                        fontWeight: 600,
                                        color: "#94a3b8",
                                        textTransform: "uppercase",
                                        letterSpacing: "0.1em",
                                        marginBottom: "12px",
                                    }}
                                >
                                    Stability Forecast
                                </span>
                                <span
                                    style={{
                                        fontSize: "56px",
                                        fontWeight: 700,
                                        color: "#16a34a",
                                    }}
                                >
                                    {agreement.stabilityScore}%
                                </span>
                                <span
                                    style={{
                                        fontSize: "14px",
                                        color: "#64748b",
                                        marginTop: "8px",
                                    }}
                                >
                                    Chance of full term
                                </span>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Ministry Distribution */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", width: "100%" }}>
                    {/* SPD */}
                    <Card style={{ borderLeft: "4px solid #E3000F" }}>
                        <CardContent style={{ padding: "32px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                                <div
                                    style={{
                                        width: "24px",
                                        height: "24px",
                                        borderRadius: "50%",
                                        backgroundColor: PARTY_COLORS.SPD,
                                    }}
                                />
                                <div>
                                    <h4 style={{ fontSize: "18px", fontWeight: 600, color: "#E3000F", margin: 0 }}>
                                        SPD Ministries
                                    </h4>
                                    <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>Vice Chancellor</p>
                                </div>
                            </div>
                            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                                {spdMinistries.map((m) => (
                                    <li
                                        key={m}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "10px",
                                            fontSize: "14px",
                                            color: "#334155",
                                            marginBottom: "10px",
                                        }}
                                    >
                                        <span
                                            style={{
                                                width: "6px",
                                                height: "6px",
                                                backgroundColor: "#E3000F",
                                                borderRadius: "50%",
                                            }}
                                        />
                                        {m}
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>

                    {/* CDU */}
                    <Card style={{ borderLeft: "4px solid #333333" }}>
                        <CardContent style={{ padding: "32px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                                <div
                                    style={{
                                        width: "24px",
                                        height: "24px",
                                        borderRadius: "50%",
                                        backgroundColor: PARTY_COLORS.CDU,
                                    }}
                                />
                                <div>
                                    <h4 style={{ fontSize: "18px", fontWeight: 600, color: "#0f172a", margin: 0 }}>
                                        CDU Ministries
                                    </h4>
                                    <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>Chancellor</p>
                                </div>
                            </div>
                            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                                {cduMinistries.map((m) => (
                                    <li
                                        key={m}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "10px",
                                            fontSize: "14px",
                                            color: "#334155",
                                            marginBottom: "10px",
                                        }}
                                    >
                                        <span
                                            style={{
                                                width: "6px",
                                                height: "6px",
                                                backgroundColor: "#333333",
                                                borderRadius: "50%",
                                            }}
                                        />
                                        {m}
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>
                </div>

                {/* Sign Button */}
                <button
                    onClick={onSign}
                    style={{
                        padding: "24px 64px",
                        fontSize: "18px",
                        fontWeight: 600,
                        backgroundColor: "#16a34a",
                        color: "white",
                        border: "none",
                        borderRadius: "14px",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                        boxShadow: "0 4px 12px rgba(22, 163, 74, 0.3)",
                    }}
                    onMouseOver={(e) => {
                        e.currentTarget.style.backgroundColor = "#15803d";
                        e.currentTarget.style.transform = "translateY(-2px)";
                    }}
                    onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = "#16a34a";
                        e.currentTarget.style.transform = "translateY(0)";
                    }}
                >
                    ✍️ Sign Coalition Agreement
                </button>
            </div>
        </div>
    );
};
