/**
 * Exogenous shocks of the 2025 scenario. A shock only raises a problem stock
 * and puts the story into the media; every consequence flows through the
 * mechanics (vision 11.2, shortcut 3).
 */
import type { ShockTemplate } from '@/lib/types/world';

export const SHOCKS: ShockTemplate[] = [
  { id: 'energy-spike', issue: 'climate_energy', weight: 1.2, title: 'Energiepreise ziehen sprunghaft an', description: 'Ein Engpass auf den Gasmärkten treibt Strom- und Heizkosten nach oben.', persistent: { variable: 'energy.price', by: 40 } },
  // L6: the United States raise tariffs on EU goods; the level fades only as talks bring it down (April 2025: a 10 % baseline, later 15 %).
  { id: 'us-tariffs', issue: 'economy_industry', weight: 0.8, title: 'USA erheben neue Zölle auf EU-Waren', description: 'Washington verhängt Strafzölle auf Autos, Maschinen und Stahl aus Europa; die Exportwirtschaft schlägt Alarm.', persistent: { variable: 'trade.usTariff', by: 15 } },
  { id: 'plant-closures', issue: 'economy_industry', weight: 1.4, title: 'Welle von Werksschließungen', description: 'Mehrere Industriekonzerne kündigen den Abbau tausender Stellen an.' },
  { id: 'rent-report', issue: 'housing', weight: 1, title: 'Neuer Mietenrekord in den Großstädten', description: 'Angebotsmieten steigen schneller als erwartet; Wohnungssuchende finden kaum noch etwas.' },
  { id: 'bridge-closure', issue: 'infrastructure', weight: 1, title: 'Wichtige Autobahnbrücke gesperrt', description: 'Eine marode Brücke muss überraschend gesperrt werden; Pendler und Logistik stehen im Stau.' },
  { id: 'care-scandal', issue: 'care_health', weight: 0.8, title: 'Missstände in Pflegeheimen aufgedeckt', description: 'Recherchen zeigen gravierende Personalnot in mehreren Einrichtungen.' },
  { id: 'arrivals-rise', issue: 'migration', weight: 1, title: 'Steigende Ankunftszahlen', description: 'Kommunen melden Überlastung bei Unterbringung und Integration.' },
  { id: 'security-incident', issue: 'security_defence', weight: 0.8, title: 'Schwerer Sicherheitsvorfall', description: 'Ein Angriff erschüttert das Land und entfacht eine Debatte über Sicherheit.' },
  { id: 'pension-gap', issue: 'pensions_social', weight: 0.7, title: 'Gutachten warnt vor Rentenlücke', description: 'Neue Berechnungen zeigen wachsende Finanzierungslücken der Rentenversicherung.' },
  { id: 'school-study', issue: 'education', weight: 0.6, title: 'Bildungsstudie: Deutschland fällt zurück', description: 'Schülerinnen und Schüler schneiden schlechter ab als je zuvor.' },
  { id: 'tax-estimate', issue: 'budget_taxes', weight: 0.8, title: 'Steuerschätzung reißt Lücke in den Haushalt', description: 'Die Einnahmen bleiben deutlich hinter den Planungen zurück.' },
  { id: 'extremism', issue: 'democracy_society', weight: 0.6, title: 'Angriffe auf Kommunalpolitiker nehmen zu', description: 'Bedrohungen und Übergriffe verunsichern Ehrenamtliche im ganzen Land.' },
];
