'use client';

import { useState } from 'react';
import ReactMarkdown from 'react-markdown';

type AnalystAnalysis = {
  summary: string;
  strengths: string;
  weaknesses: string;
  recommendation: string;
};

type GameState = {
  publicSentiment: number;
  partyCohesion: number;
  budgetImpact: number;
};

type SimulationResult = {
  bild: string;
  taz: string;
  faz: string;
  analyst: AnalystAnalysis;
  gameState: GameState;
};

export default function Home() {
  const [input, setInput] = useState('');
  const [model, setModel] = useState('gpt-5-nano');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);

  const handleSimulate = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setResult(null);

    try {
      const response = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pressRelease: input, model }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Simulation failed');
      }

      const data = await response.json();
      setResult(data);
    } catch (error: any) {
      console.error(error);
      alert(error.message || 'An error occurred during simulation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container">
      <header style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
          Progressive Politics Sandbox
        </h1>
        <p style={{ color: '#666' }}>
          Micro Test Module: Press Release Simulator
        </p>
      </header>

      <section className="card">
        <h2 style={{ marginBottom: '1rem' }}>Input Press Release</h2>
        <textarea
          className="input-area"
          placeholder="Paste your press release here..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
          <select
            className="select-input"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            disabled={loading}
          >
            <option value="gpt-5-nano">GPT-5 Nano (Fastest)</option>
            <option value="gpt-5-mini">GPT-5 Mini (Balanced)</option>
            <option value="gpt-5">GPT-5 (Best Quality)</option>
            <option value="gpt-4o">GPT-4o (Legacy)</option>
          </select>
          <button className="btn" onClick={handleSimulate} disabled={loading || !input.trim()}>
            {loading ? 'Simulating Media Echo...' : 'Run Simulation'}
          </button>
        </div>
      </section>

      {result && (
        <>
          <div className="grid-3">
            {/* BILD */}
            <article className="card" style={{ borderTop: '4px solid var(--bild-color)' }}>
              <div className="badge" style={{ background: 'var(--bild-color)', color: 'white' }}>BILD</div>
              <div className="markdown-content">
                <ReactMarkdown>{result.bild}</ReactMarkdown>
              </div>
            </article>

            {/* TAZ */}
            <article className="card" style={{ borderTop: '4px solid var(--taz-color)' }}>
              <div className="badge" style={{ background: 'var(--taz-color)', color: 'white' }}>TAZ</div>
              <div className="markdown-content">
                <ReactMarkdown>{result.taz}</ReactMarkdown>
              </div>
            </article>

            {/* FAZ */}
            <article className="card" style={{ borderTop: '4px solid var(--faz-color)' }}>
              <div className="badge" style={{ background: 'var(--faz-color)', color: 'white' }}>FAZ</div>
              <div className="markdown-content">
                <ReactMarkdown>{result.faz}</ReactMarkdown>
              </div>
            </article>
          </div>

          {/* Game State Dashboard */}
          <section className="card" style={{ marginTop: '2rem', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', textAlign: 'center' }}>
            <div>
              <h3>Public Sentiment</h3>
              <div style={{ fontSize: '2rem', fontWeight: 'bold', color: result.gameState.publicSentiment >= 0 ? '#10b981' : '#ef4444' }}>
                {result.gameState.publicSentiment > 0 ? '+' : ''}{result.gameState.publicSentiment}
              </div>
            </div>
            <div>
              <h3>Party Cohesion</h3>
              <div style={{ fontSize: '2rem', fontWeight: 'bold', color: result.gameState.partyCohesion >= 0 ? '#10b981' : '#ef4444' }}>
                {result.gameState.partyCohesion > 0 ? '+' : ''}{result.gameState.partyCohesion}
              </div>
            </div>
            <div>
              <h3>Budget Impact</h3>
              <div style={{ fontSize: '2rem', fontWeight: 'bold', color: result.gameState.budgetImpact >= 0 ? '#10b981' : '#ef4444' }}>
                {result.gameState.budgetImpact > 0 ? '+' : ''}{result.gameState.budgetImpact}M €
              </div>
            </div>
          </section>

          <section className="card" style={{ marginTop: '2rem', border: '1px solid var(--analyst-color)' }}>
            <h3 style={{ color: 'var(--analyst-color)', marginBottom: '1rem' }}>
              🤖 Political Analyst Debrief
            </h3>
            <div style={{ lineHeight: '1.6' }}>
              <h4>Summary</h4>
              <p>{result.analyst.summary}</p>
              <br />
              <h4>Strengths</h4>
              <p>{result.analyst.strengths}</p>
              <br />
              <h4>Weaknesses</h4>
              <p>{result.analyst.weaknesses}</p>
              <br />
              <h4>Recommendation</h4>
              <p>{result.analyst.recommendation}</p>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
