"use client";

import { Button } from '@/components/ui/button';
import { ArrowLeft, Palette, Type, Layout, Sparkles, Accessibility } from 'lucide-react';

interface DocumentationProps {
  onBack: () => void;
}

export const Documentation: React.FC<DocumentationProps> = ({ onBack }) => {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container px-6 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <h1 className="font-display text-xl">Design Documentation</h1>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="container px-6 py-12 max-w-4xl">
        <div className="space-y-12">
          {/* Hero */}
          <section className="space-y-4">
            <h2 className="font-display text-4xl text-foreground">Progressive Politics Sandbox</h2>
            <p className="text-lg text-muted-foreground">
              Design system and visual guidelines for the political simulation game.
            </p>
          </section>

          {/* Design Vision */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-german-gold/10 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-german-gold" />
              </div>
              <h3 className="font-display text-2xl">Design Vision</h3>
            </div>
            <div className="glass-card p-6 rounded-xl space-y-4">
              <p className="text-muted-foreground">
                A clean, modern interface that balances playfulness with the seriousness of political simulation.
                The design uses subtle German national colors (gold, black, red) in a refined way that feels
                professional rather than nationalistic.
              </p>
              <ul className="space-y-2 text-muted-foreground">
                <li>• <strong>Light & Airy:</strong> Predominantly light theme with warm neutral backgrounds</li>
                <li>• <strong>Party-Adaptive:</strong> Selected party color becomes accent throughout the dashboard</li>
                <li>• <strong>Data-Forward:</strong> Clear visualization of polls, resources, and game state</li>
                <li>• <strong>Playful yet Serious:</strong> Card-based mechanics with strategic depth</li>
              </ul>
            </div>
          </section>

          {/* Color Palette */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Palette className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-display text-2xl">Color Palette</h3>
            </div>

            <div className="space-y-6">
              {/* German Colors */}
              <div className="glass-card p-6 rounded-xl space-y-4">
                <h4 className="font-display text-lg">German National Colors</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <div className="w-full h-16 rounded-lg bg-german-gold" />
                    <p className="text-sm font-medium">Gold</p>
                    <p className="text-xs text-muted-foreground">Accent, highlights</p>
                  </div>
                  <div className="space-y-2">
                    <div className="w-full h-16 rounded-lg bg-german-dark" />
                    <p className="text-sm font-medium">Black</p>
                    <p className="text-xs text-muted-foreground">Logo, headings</p>
                  </div>
                  <div className="space-y-2">
                    <div className="w-full h-16 rounded-lg bg-german-red" />
                    <p className="text-sm font-medium">Red</p>
                    <p className="text-xs text-muted-foreground">Errors, alerts</p>
                  </div>
                </div>
              </div>

              {/* Party Colors */}
              <div className="glass-card p-6 rounded-xl space-y-4">
                <h4 className="font-display text-lg">Party Colors</h4>
                <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
                  {[
                    { name: 'SPD', color: 'bg-party-spd', hex: 'hsl(0 72% 51%)' },
                    { name: 'CDU', color: 'bg-party-cdu', hex: 'hsl(0 0% 20%)' },
                    { name: 'Grüne', color: 'bg-party-greens', hex: 'hsl(142 55% 40%)' },
                    { name: 'Linke', color: 'bg-party-linke', hex: 'hsl(330 70% 45%)' },
                    { name: 'AfD', color: 'bg-party-afd', hex: 'hsl(210 80% 50%)' },
                    { name: 'BSW', color: 'bg-party-bsw', hex: 'hsl(280 50% 40%)' },
                    { name: 'FDP', color: 'bg-party-fdp', hex: 'hsl(48 95% 50%)' },
                    { name: 'SSW', color: 'bg-party-ssw', hex: 'hsl(220 70% 40%)' },
                  ].map((party) => (
                    <div key={party.name} className="space-y-2">
                      <div className={`w-full h-12 rounded-lg ${party.color}`} />
                      <p className="text-sm font-medium">{party.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{party.hex}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Typography */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-info/10 flex items-center justify-center">
                <Type className="w-5 h-5 text-info" />
              </div>
              <h3 className="font-display text-2xl">Typography</h3>
            </div>
            <div className="glass-card p-6 rounded-xl space-y-6">
              <div className="space-y-2">
                <p className="font-display text-4xl">Sora - Display</p>
                <p className="text-sm text-muted-foreground">Used for headings, titles, and important UI elements</p>
              </div>
              <div className="space-y-2">
                <p className="text-2xl">DM Sans - Body</p>
                <p className="text-sm text-muted-foreground">Used for body text, descriptions, and general content</p>
              </div>
              <div className="space-y-2">
                <p className="font-mono text-xl">JetBrains Mono - Data</p>
                <p className="text-sm text-muted-foreground">Used for numbers, percentages, and data displays</p>
              </div>
            </div>
          </section>

          {/* Components */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                <Layout className="w-5 h-5 text-success" />
              </div>
              <h3 className="font-display text-2xl">Component Patterns</h3>
            </div>
            <div className="glass-card p-6 rounded-xl space-y-4">
              <ul className="space-y-3 text-muted-foreground">
                <li>• <strong>Glass Cards:</strong> Semi-transparent backgrounds with subtle borders and blur</li>
                <li>• <strong>Action Cards:</strong> Deck-based system with category colors (Government, Party, Media, Economy)</li>
                <li>• <strong>Resource Bars:</strong> Color-coded progress indicators with semantic meanings</li>
                <li>• <strong>Poll Charts:</strong> Line-based trend visualization with party colors</li>
              </ul>
            </div>
          </section>

          {/* Accessibility */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center">
                <Accessibility className="w-5 h-5 text-warning" />
              </div>
              <h3 className="font-display text-2xl">Accessibility</h3>
            </div>
            <div className="glass-card p-6 rounded-xl space-y-4">
              <ul className="space-y-3 text-muted-foreground">
                <li>• WCAG 2.1 AA contrast ratios for all text</li>
                <li>• Keyboard navigation support throughout</li>
                <li>• Clear focus indicators on interactive elements</li>
                <li>• Screen reader friendly semantic markup</li>
              </ul>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
