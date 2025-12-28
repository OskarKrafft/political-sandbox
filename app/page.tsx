'use client';

import { useGameStore } from '@/lib/store/gameStore';
import { useEffect, useState } from 'react';
import { CoalitionFormationLoveable } from '@/components/modules/coalition/CoalitionFormationLoveable';

export default function Home() {
  const { state, advanceRound, resetGame, setCoalition } = useGameStore();
  const [isClient, setIsClient] = useState(false);

  // Prevent hydration mismatch for localStorage
  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) return <div className="p-8 text-white bg-slate-900 min-h-screen">Loading Game Engine...</div>;

  // Coalition Phase Logic (Round 1)
  if (state.round.number === 1 && !state.coalition && state.election) {
    return (
      <CoalitionFormationLoveable
        election={state.election}
        onCoalitionFormed={(coalition) => {
          setCoalition(coalition);
          // Optional: Advance immediately or let user linger?
          // For loop smoothness, we advance to Round 2 which is the Dashboard.
          advanceRound();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen p-8 font-mono bg-gray-50 text-gray-900">
      <header className="mb-8 border-b-2 border-gray-900 pb-4">
        <h1 className="text-3xl font-bold">Political Sandbox v1.0 (Engine Debug)</h1>
        <p className="text-sm text-gray-600">Core Loop & State Verification</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Controls */}
        <section className="space-y-4 bg-white p-6 border border-gray-200 rounded-lg shadow-sm">
          <h2 className="text-xl font-bold border-b pb-2">Controls</h2>
          <div className="flex gap-4">
            <button
              onClick={advanceRound}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 font-bold"
            >
              Advance Round (+1 Month)
            </button>
            <button
              onClick={resetGame}
              className="px-4 py-2 bg-red-100 text-red-700 rounded hover:bg-red-200 border border-red-300"
            >
              Reset Game
            </button>
          </div>
          <div className="mt-4 p-4 bg-yellow-50 text-yellow-800 text-sm rounded border border-yellow-200">
            <strong>Test Instructions:</strong>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>You are in Round #{state.round.number} (Month {state.round.month})</li>
              <li>Coalition Established: <b>{state.coalition ? 'True' : 'False'}</b></li>
            </ul>
          </div>
        </section>

        {/* State Display */}
        <section className="bg-white p-6 border border-gray-200 rounded-lg shadow-sm">
          <h2 className="text-xl font-bold border-b pb-2 mb-4">Current State</h2>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-gray-100 p-3 rounded">
              <span className="block text-xs uppercase text-gray-500">Date</span>
              <span className="text-xl font-bold">
                {state.round.month}/{state.round.year}
              </span>
            </div>
            <div className="bg-gray-100 p-3 rounded">
              <span className="block text-xs uppercase text-gray-500">Round</span>
              <span className="text-xl font-bold">#{state.round.number}</span>
            </div>
            {state.coalition && (
              <div className="col-span-2 bg-blue-50 p-3 rounded border border-blue-100">
                <span className="block text-xs uppercase text-blue-500">Coalition</span>
                <span className="font-bold">{state.coalition.partners.join(' + ')} (Role: {state.coalition.playerRole})</span>
              </div>
            )}
          </div>

          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-bold text-gray-600 hover:text-gray-900">
              View Raw JSON State
            </summary>
            <pre className="mt-2 p-2 bg-gray-900 text-green-400 text-xs overflow-auto rounded max-h-64">
              {JSON.stringify(state, null, 2)}
            </pre>
          </details>
        </section>
      </div>
    </div>
  );
}
