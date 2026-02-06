import { ElectionManifesto } from '../modules/ElectionTypes';

export const ELECTION_2025_MANIFESTOS: Record<string, ElectionManifesto> = {
    "SPD": {
        partyId: "SPD",
        year: 2025,
        slogan: "Soziale Politik für Dich",
        sourceUrl: "https://mehr.spd.de/custom-static-assets/documents/Regierungsprogramm.pdf",
        positions: {
            "Arbeit und Wirtschaft": {
                topic: "Arbeit und Wirtschaft",
                summary: "Fordert einen Deutschlandfonds mit 100 Mrd. € zur Mobilisierung von öffentlichem und privatem Kapital für Investitionen (Strom, Wasserstoff, Wohnungsbau). Setzt auf schrittweise Erhöhung des Mindestlohns auf 15 €, mehr Tarifbindung und die Umwandlung von Mini-Jobs in sozial abgesicherte Arbeit."
            },
            "Klima und Energie": {
                topic: "Klima und Energie",
                summary: "Hält an Klimazielen 2045 fest. Setzt auf massiven Ausbau von Windkraft und Photovoltaik sowie Fernwärmenetzen. Will soziale Wärmepumpen-Leasingmodelle und eine Preisaufsicht für Fernwärme einführen."
            },
            "Wohnen": {
                topic: "Wohnen",
                summary: "Will die Mietpreisbremse entfristen und verschärfen (max. 6% Steigerung in 3 Jahren). Setzt auf Neubau durch den Deutschlandfonds und Förderung von Wohneigentum für junge Familien."
            },
            "Migration": {
                topic: "Migration",
                summary: "Setzt auf Steuerung durch das EU-Asylsystem (GEAS) mit humanitären Standards. Will Asylverfahren auf 6 Monate beschleunigen und Familiennachzug beibehalten."
            },
            "Verteidigung": {
                topic: "Verteidigung",
                summary: "Verteidigungsbudget von dauerhaft 2% des BIP. Unterstützung der Ukraine 'so lange wie nötig', aber mit Besonnenheit (keine Lieferung von Taurus)."
            }
        }
    },
    "CDU/CSU": {
        partyId: "CDU/CSU",
        year: 2025,
        slogan: "Für Deutschland.",
        sourceUrl: "https://www.politikwechsel.cdu.de/sites/www.politikwechsel.cdu.de/files/docs/politikwechsel-fuer-deutschland-wahlprogramm-von-cdu-csu-1.pdf",
        positions: {
            "Arbeit und Wirtschaft": {
                topic: "Arbeit und Wirtschaft",
                summary: "Will Einkommensteuer schrittweise senken und Grundfreibetrag erhöhen. Überstundenzuschläge bei Vollzeit sollen steuerfrei werden. Setzt auf Fachkräfteoffensive und schnellere Anerkennung ausländischer Berufsabschlüsse durch eine digitale Bundesagentur."
            },
            "Klima und Energie": {
                topic: "Klima und Energie",
                summary: "Will alle klimafreundlichen Kapazitäten nutzen, inklusive Kernkraft-Forschung und Prüfung der Wiederinbetriebnahme abgeschalteter Reaktoren. Setzt auf Technologieoffenheit und lehnt das pauschale Verbrenner-Verbot ab."
            },
            "Wohnen": {
                topic: "Wohnen",
                summary: "Fokus auf 'Bauen, Bauen, Bauen' durch Beschleunigung von Genehmigungen und Senkung von Standards. Will die Grunderwerbsteuer für das erste Eigenheim senken."
            },
            "Migration": {
                topic: "Migration",
                summary: "Fordert konsequente Zurückweisungen an den Grenzen und Durchführung von Asylverfahren in Drittstaaten (Ruanda-Modell). Will Sozialleistungen für Ausreisepflichtige kürzen."
            },
            "Verteidigung": {
                topic: "Verteidigung",
                summary: "Will Bundeswehr massiv stärken und Truppenstärke auf 203.000 erhöhen. Fordert Lieferung von weitreichenden Waffen (Taurus) an die Ukraine und Wiedereinführung der Wehrpflicht (Gesellschaftsjahr)."
            }
        }
    },
    "Grüne": {
        partyId: "Grüne",
        year: 2025,
        slogan: "Bereit, weil ihr es seid.",
        sourceUrl: "https://cms.gruene.de/uploads/assets/20250205_Regierungsprogramm_DIGITAL_DINA5.pdf",
        positions: {
            "Arbeit und Wirtschaft": {
                topic: "Arbeit und Wirtschaft",
                summary: "Plant eine unbürokratische Investitionsprämie von 10% für Unternehmen. Fordert Mindestlohn von 15 € und eine Reform des Ehegattensplittings hin zu einer individuellen Besteuerung. Setzt auf eine starke europäische Industriepolitik."
            },
            "Klima und Energie": {
                topic: "Klima und Energie",
                summary: "Kernziel ist Klimaneutralität durch Ausbau erneuerbarer Energien und CO2-Bepreisung als Leitinstrument. Fordert Clean Industrial Deal auf EU-Ebene und Unterstützung für arme Haushalte beim Klimaschutz."
            },
            "Wohnen": {
                topic: "Wohnen",
                summary: "Will Mietpreisbremse verschärfen und Schlupflöcher (Möblierung) schließen. Setzt auf gemeinnützigen Wohnungsbau und klimaverträglichen Umbau des Bestands."
            },
            "Migration": {
                topic: "Migration",
                summary: "Bekennt sich zum individuellen Grundrecht auf Asyl. Will Integration durch schnellere Arbeitserlaubnisse fördern und lehnt Auslagerung von Verfahren in Drittstaaten ab."
            },
            "Verteidigung": {
                topic: "Verteidigung",
                summary: "Unterstützt 2%-Ziel der NATO und Waffenlieferungen an die Ukraine (inkl. Taurus). Will Bundeswehr materiell und personell besser ausstatten ohne Wehrpflicht."
            }
        }
    },
    "FDP": {
        partyId: "FDP",
        year: 2025,
        slogan: "Es ist Zeit.",
        sourceUrl: "https://www.fdp.de/sites/default/files/2024-12/fdp-wahlprogramm_2025.pdf",
        positions: {
            "Arbeit und Wirtschaft": {
                topic: "Arbeit und Wirtschaft",
                summary: "Will das Arbeitszeitgesetz flexibilisieren (Wochen- statt Tageshöchstzeit). Reform des Bürgergelds hin zu mehr Aktivierung ('Arbeit statt Bürgergeld'). Fordert mehr Freihandelsabkommen und lehnt staatliche Eingriffe in die Lohnfindung ab."
            },
            "Klima und Energie": {
                topic: "Klima und Energie",
                summary: "Setzt primär auf den europäischen Emissionshandel als Leitinstrument. Will Stromsteuer auf EU-Minimum senken und nationale Sonderziele im Klimaschutzgesetz durch europäische Ziele (2050) ersetzen."
            },
            "Wohnen": {
                topic: "Wohnen",
                summary: "Lehnt Mietpreisbremse und Deckel ab; will sie auslaufen lassen. Setzt auf steuerliche Anreize für Bauherren und Deregulierung des Baurechts (Gebäudetyp E)."
            },
            "Migration": {
                topic: "Migration",
                summary: "Will Einwanderung in den Arbeitsmarkt erleichtern, aber irreguläre Migration durch Verfahren in Drittstaaten und konsequente Abschiebungen (Zentralisierung beim Bund) begrenzen."
            },
            "Verteidigung": {
                topic: "Verteidigung",
                summary: "Fordert Taurus-Lieferungen und Aufbau einer europäischen Armee. Will eine nationale Datenbank zur Erfassung Wehrpflichtiger, lehnt aber Dienstpflicht ab."
            }
        }
    },
    "AfD": {
        partyId: "AfD",
        year: 2025,
        slogan: "Deutschland zuerst.",
        sourceUrl: "https://www.afd.de/wp-content/uploads/2025/02/AfD_Bundestagswahlprogramm2025_web.pdf",
        positions: {
            "Arbeit und Wirtschaft": {
                topic: "Arbeit und Wirtschaft",
                summary: "Will Steuer- und Abgabenlast drastisch senken (z. B. Abschaffung der CO2-Steuer). Fordert Einhaltung der Schuldenbremse und Reduzierung staatlicher Eingriffe. Fachkräftemangel soll primär durch bessere inländische Rahmenbedingungen gelöst werden."
            },
            "Klima und Energie": {
                topic: "Klima und Energie",
                summary: "Lehnt das Pariser Klimaabkommen und die CO2-Steuer ab. Fordert Rückkehr zur Kernkraft und Ausbau konventioneller Kraftwerke. Bestreitet den menschengemachten Klimawandel als Grundlage für Politik."
            },
            "Wohnen": {
                topic: "Wohnen",
                summary: "Fordert Abschaffung der Grundsteuer und Grunderwerbsteuer für Selbstnutzer. Lehnt Mietpreisbremse ab und will Wohngeld statt sozialem Wohnungsbau stärken."
            },
            "Migration": {
                topic: "Migration",
                summary: "Fordert 'Remigration' und vollständige Schließung der Grenzen für illegale Migranten. Will das individuelle Asylrecht abschaffen und durch eine institutionelle Garantie ersetzen."
            },
            "Verteidigung": {
                topic: "Verteidigung",
                summary: "Fordert Ende der Waffenlieferungen an die Ukraine und diplomatische Lösung unter Einbeziehung Russlands. Will keine US-Mittelstreckenraketen in Deutschland."
            }
        }
    },
    "Die Linke": {
        partyId: "Die Linke",
        year: 2025,
        slogan: "Gerechtigkeit verbindet.",
        sourceUrl: "https://www.die-linke.de/fileadmin/user_upload/Wahlprogramm_Langfassung_Linke-BTW25_01.pdf",
        positions: {
            "Arbeit und Wirtschaft": {
                topic: "Arbeit und Wirtschaft",
                summary: "Fordert Mindestlohn von 15 € (2025) bzw. 16 € (2026) und Abschaffung von Leiharbeit und sachgrundlosen Befristungen. Will hohe Einkommen stärker besteuern und niedrige entlasten. Setzt auf einen ökologischen Umbau der Industrie."
            },
            "Klima und Energie": {
                topic: "Klima und Energie",
                summary: "Fordert Kohleausstieg bis 2030 und Atomausstieg europaweit. Will massive Investitionen in Katastrophenschutz und Klimaanpassung sowie eine gerechte Verteilung der Lasten (Klimageld)."
            },
            "Wohnen": {
                topic: "Wohnen",
                summary: "Fordert bundesweiten Mietendeckel und Vergesellschaftung großer Immobilienkonzerne. Will jährlich 20 Mrd. € in den sozialen Wohnungsbau investieren."
            },
            "Migration": {
                topic: "Migration",
                summary: "Fordert offene Grenzen und uneingeschränktes Bleiberecht nach 5 Jahren. Lehnt Abschiebungen ab und will das Wahlrecht für alle dauerhaft hier Lebenden."
            },
            "Verteidigung": {
                topic: "Verteidigung",
                summary: "Fordert Stopp aller Rüstungsexporte und Abzug aller US-Atomwaffen. Will Bundeswehr in eine reine Verteidigungsarmee umbauen und aus Auslandseinsätzen abziehen."
            }
        }
    },
    "BSW": {
        partyId: "BSW",
        year: 2025,
        slogan: "Vernunft und Gerechtigkeit.",
        sourceUrl: "https://bsw-vg.de/wp-content/themes/bsw/assets/downloads/BSW%20Wahlprogramm%202025.pdf",
        positions: {
            "Arbeit und Wirtschaft": {
                topic: "Arbeit und Wirtschaft",
                summary: "Fordert aktive Industriepolitik und Schutz von Schlüsselbranchen. Will Mindestlohn auf 15 € anheben und das Bürgergeld durch eine leistungsgerechtere Arbeitslosenversicherung ersetzen. Setzt auf regionale Wirtschaftskreisläufe."
            },
            "Klima und Energie": {
                topic: "Klima und Energie",
                summary: "Fordert Rücknahme des Heizungsgesetzes und des Verbrenner-Verbots. Will wieder günstiges Erdgas aus Russland (über Nord Stream) beziehen und lehnt den CO2-Preis in seiner jetzigen Form ab."
            },
            "Wohnen": {
                topic: "Wohnen",
                summary: "Will gemeinnützigen Wohnungsbau massiv stärken und fordert einen bundesweiten Mietendeckel sowie ein Einfrieren von Mieten in Ballungsgebieten."
            },
            "Migration": {
                topic: "Migration",
                summary: "Fordert Ende der unkontrollierten Einwanderung und Durchführung von Asylverfahren an den EU-Außengrenzen oder in Drittstaaten. Will Job-Turbo für Geflüchtete mit Schutzstatus."
            },
            "Verteidigung": {
                topic: "Verteidigung",
                summary: "Positioniert sich als 'Friedenspartei'; fordert sofortigen Stopp von Waffenlieferungen an Ukraine und Israel. Will Entspannungspolitik mit Russland und lehnt US-Raketen ab."
            }
        }
    }
};
