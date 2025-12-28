"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";

const TOPICS = [
    "Tax Policy",
    "Pension Reform",
    "Migration Policy",
    "Defense Budget",
    "Climate Measures",
    "Ministry Distribution",
];

export const NegotiationView: React.FC = () => {
    const [progress, setProgress] = useState(0);
    const [topicIdx, setTopicIdx] = useState(0);

    useEffect(() => {
        const progressInterval = setInterval(() => {
            setProgress((prev) => {
                if (prev >= 100) {
                    clearInterval(progressInterval);
                    return 100;
                }
                return prev + 2;
            });
        }, 50);

        const topicInterval = setInterval(() => {
            setTopicIdx((prev) => (prev + 1) % TOPICS.length);
        }, 600);

        return () => {
            clearInterval(progressInterval);
            clearInterval(topicInterval);
        };
    }, []);

    return (
        <div
            style={{
                width: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "48px 32px",
                minHeight: "500px",
            }}
        >
            <div
                style={{
                    width: "100%",
                    maxWidth: "500px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                }}
            >
                <Card className="w-full">
                    <CardContent style={{ padding: "48px", display: "flex", flexDirection: "column", alignItems: "center", gap: "32px" }}>
                        {/* Icon */}
                        <div
                            style={{
                                width: "80px",
                                height: "80px",
                                backgroundColor: "#f1f5f9",
                                borderRadius: "50%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                            }}
                        >
                            <svg
                                style={{ width: "40px", height: "40px", color: "#475569" }}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                                />
                            </svg>
                        </div>

                        <h2
                            style={{
                                fontSize: "28px",
                                fontWeight: 700,
                                color: "#0f172a",
                                margin: 0,
                            }}
                        >
                            Coalition Negotiations
                        </h2>

                        {/* Progress */}
                        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "12px" }}>
                            <div
                                style={{
                                    height: "8px",
                                    backgroundColor: "#f1f5f9",
                                    borderRadius: "9999px",
                                    overflow: "hidden",
                                }}
                            >
                                <div
                                    style={{
                                        height: "100%",
                                        backgroundColor: "#0f172a",
                                        borderRadius: "9999px",
                                        transition: "width 100ms linear",
                                        width: `${progress}%`,
                                    }}
                                />
                            </div>
                            <p
                                style={{
                                    fontSize: "14px",
                                    color: "#64748b",
                                    textAlign: "center",
                                    margin: 0,
                                }}
                            >
                                {Math.round(progress)}% complete
                            </p>
                        </div>

                        {/* Current Topic */}
                        <div style={{ textAlign: "center" }}>
                            <p
                                style={{
                                    fontSize: "12px",
                                    color: "#94a3b8",
                                    marginBottom: "8px",
                                    textTransform: "uppercase",
                                    letterSpacing: "0.1em",
                                    fontWeight: 600,
                                }}
                            >
                                Current topic
                            </p>
                            <p
                                style={{
                                    fontSize: "20px",
                                    fontWeight: 600,
                                    color: "#0f172a",
                                    margin: 0,
                                }}
                            >
                                {TOPICS[topicIdx]}
                            </p>
                        </div>

                        {/* Status Indicators */}
                        <div style={{ display: "flex", gap: "24px", fontSize: "14px", color: "#64748b" }}>
                            <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <span
                                    style={{
                                        width: "8px",
                                        height: "8px",
                                        backgroundColor: "#10b981",
                                        borderRadius: "50%",
                                        animation: "pulse 2s infinite",
                                    }}
                                />
                                AI analyzing...
                            </span>
                            <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <span
                                    style={{
                                        width: "8px",
                                        height: "8px",
                                        backgroundColor: "#3b82f6",
                                        borderRadius: "50%",
                                        animation: "pulse 2s infinite",
                                    }}
                                />
                                Finding compromise...
                            </span>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};
