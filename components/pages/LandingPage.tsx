"use client";

import { Button } from '@/components/ui/button';
import { Play, Info, ChevronRight, RotateCcw } from 'lucide-react';
import { useGameStore } from '@/lib/store/gameStore';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { useTranslations } from 'next-intl';
import { CAMPAIGN_END_ROUND } from '@/lib/game-engine/Campaign';

interface LandingPageProps {
  onStartGame: () => void;
  onShowDocs: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onStartGame, onShowDocs }) => {
  const t = useTranslations('LandingPage');
  const tDash = useTranslations('GameDashboard'); // Access shared keys if needed
  const { resetGame } = useGameStore();

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 bg-gradient-hero" />
      <div className="absolute inset-0">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-german-gold/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-german-gold/3 rounded-full blur-3xl" style={{ animationDelay: '1s' }} />
      </div>

      {/* Grid pattern overlay */}
      <div
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: `linear-gradient(hsl(var(--foreground)) 1px, transparent 1px),
                            linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)`,
          backgroundSize: '50px 50px',
        }}
      />

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <header className="container px-4 sm:px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-german-dark flex items-center justify-center">
                <span className="font-display text-xl text-german-gold font-bold">🏛️</span>
              </div>
              <span className="font-display text-lg text-foreground hidden sm:block">Politik Sandbox</span>
            </div>
            <nav className="flex items-center gap-1 sm:gap-2">
              {/* Icons only on phones, so that every control stays reachable. */}
              <Button variant="ghost" size="sm" onClick={resetGame} aria-label={tDash('reset')}>
                <RotateCcw className="w-4 h-4 sm:mr-2" aria-hidden="true" />
                <span className="hidden sm:inline">{tDash('reset')}</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={onShowDocs} aria-label="About & Docs">
                <Info className="w-4 h-4 sm:mr-2" aria-hidden="true" />
                <span className="hidden sm:inline">About &amp; Docs</span>
              </Button>
              {process.env.NODE_ENV === 'development' && (
                <Button variant="ghost" size="sm" onClick={() => useGameStore.getState().devSkipToDashboard()}>
                  Dev: Skip
                </Button>
              )}
              <LanguageSwitcher />
            </nav>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 container px-4 sm:px-6 flex items-center">
          <div className="grid lg:grid-cols-2 gap-12 items-center w-full min-w-0 [&>*]:min-w-0">
            {/* Left side - Title and CTA */}
            <div className="space-y-8 animate-slide-in-up">
              {/* Tagline */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-german-dark/5 border border-german-dark/10">
                <span className="w-2 h-2 rounded-full bg-german-gold animate-pulse" />
                <span className="text-sm text-german-dark font-medium">{t('tagline')}</span>
              </div>

              {/* Title */}
              <div className="space-y-4">
                <h1 className="font-display text-5xl sm:text-6xl lg:text-8xl tracking-tight leading-none break-words">
                  <span className="text-foreground">{t('titleLine1')}</span>
                  <br />
                  <span className="text-german-gold">{t('titleLine2')}</span>
                  <br />
                  <span className="text-foreground">{t('titleLine3')}</span>
                </h1>
                <p className="text-xl text-muted-foreground max-w-lg">
                  {t('subtitle')}
                </p>
              </div>

              {/* CTAs */}
              <div className="flex flex-wrap items-center gap-4">
                <Button
                  variant="power"
                  size="xl"
                  onClick={onStartGame}
                  className="group"
                >
                  <Play className="w-5 h-5 mr-2" />
                  {t('startSimulation')}
                  <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
                <Button variant="outline" size="xl" onClick={onShowDocs}>
                  <Info className="w-5 h-5 mr-2" />
                  {t('learnMore')}
                </Button>
              </div>

              {/* Stats */}
              <div className="flex flex-wrap items-center gap-x-8 gap-y-4 pt-8 border-t border-border">
                <div>
                  <p className="font-display text-3xl text-foreground">{CAMPAIGN_END_ROUND}</p>
                  <p className="text-sm text-muted-foreground">Rounds</p>
                </div>
                <div>
                  <p className="font-display text-3xl text-foreground">2025-2029</p>
                  <p className="text-sm text-muted-foreground">{t('timeline')}</p>
                </div>
                <div>
                  <p className="font-display text-3xl text-german-gold">6</p>
                  <p className="text-sm text-muted-foreground">{t('agentTypes')}</p>
                </div>
              </div>
            </div>

            {/* Right side - Visual preview */}
            <div className="relative animate-fade-in delay-300">
              {/* Main card preview */}
              <div className="relative">
                <div className="glass-card rounded-2xl p-6 space-y-6 border-t-4 border-t-german-gold/50">
                  {/* Mini timeline */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-german-dark/10 flex items-center justify-center">
                        <span className="font-display text-lg text-german-dark">1</span>
                      </div>
                      <span className="text-sm text-muted-foreground">Round</span>
                    </div>
                    <span className="text-sm font-display text-german-gold">COALITION FORMATION</span>
                  </div>

                  {/* Mini poll bars */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-sm bg-party-cdu" />
                      <div className="flex-1 h-2 rounded-full bg-muted">
                        <div className="h-full w-[65%] rounded-full bg-party-cdu" />
                      </div>
                      <span className="font-mono text-sm">31.5%</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-sm bg-party-afd" />
                      <div className="flex-1 h-2 rounded-full bg-muted">
                        <div className="h-full w-[44%] rounded-full bg-party-afd" />
                      </div>
                      <span className="font-mono text-sm">21.3%</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-sm bg-party-spd" />
                      <div className="flex-1 h-2 rounded-full bg-muted">
                        <div className="h-full w-[33%] rounded-full bg-party-spd" />
                      </div>
                      <span className="font-mono text-sm">15.8%</span>
                    </div>
                  </div>

                  {/* Mini resource indicators */}
                  <div className="grid grid-cols-4 gap-3">
                    {[
                      { label: 'Capital', value: 100, color: 'bg-primary' },
                      { label: 'Trust', value: 65, color: 'bg-success' },
                      { label: 'Media', value: 80, color: 'bg-info' },
                      { label: 'Unity', value: 75, color: 'bg-warning' },
                    ].map((stat) => (
                      <div key={stat.label} className="text-center">
                        <div className="w-full h-1 rounded-full bg-muted mb-1">
                          <div
                            className={`h-full rounded-full ${stat.color}`}
                            style={{ width: `${stat.value}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground">{stat.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Floating elements */}
                <div className="absolute -top-4 -right-4 glass-card rounded-lg p-3 animate-float">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
                    <span className="text-xs">Live Simulation</span>
                  </div>
                </div>

                <div className="absolute -bottom-4 -left-4 glass-card rounded-lg p-3 animate-float" style={{ animationDelay: '0.5s' }}>
                  <span className="text-xs text-muted-foreground">Bundestagswahl 2029</span>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="container px-6 py-6">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{t('footer')}</span>
            <span>{t('poweredBy')}</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
