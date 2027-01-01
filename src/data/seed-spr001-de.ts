/**
 * Idiomatic German (DE) localization for the built-in Old Nintendo 3DS XL (SPR-001)
 * Lower LCD Replacement guide. Applied dynamically when locale === 'de'.
 */
export const SPR001_DE_TRANSLATION: {
  title: string;
  summary: string;
  estimatedTime: string;
  device: {
    name: string;
    modelId: string;
    category: string;
    notes: string;
  };
  sources: { title: string; notes: string }[];
  parts: Record<string, { name: string; description?: string; schematicNote?: string }>;
  screwGroups: Record<string, string>;
  screwNotes: Record<string, string>;
  hiddenUnder: Record<string, string>;
  hotspots: Record<string, { label: string; note: string }>;
  steps: Record<
    string,
    {
      phase: string;
      title: string;
      instructions: string[];
      reassemblyNotes: string[];
      tools: string[];
      warnings: string[];
      sourceLabel?: string;
    }
  >;
} = {
  title: 'Old Nintendo 3DS XL (SPR-001) — Unteres LCD tauschen',
  summary:
    'Vollständige Zerlegungs- und Zusammenbau-Anleitung zum Austausch des unteren LCD-Displays (inkl. optionalem Trennen des Touch-Digitizers) beim ursprünglichen Nintendo 3DS XL von 2012 (Modell SPR-001, NICHT New 3DS XL). Die interaktive 3D-Ansicht markiert unverlierbare Schrauben, versteckte Gummipuffer-Schrauben, empfindliche ZIF-Klappen sowie Schultertasten- und Scharnier-Flachbandkabel.',
  estimatedTime: '1 – 3 Stunden',
  device: {
    name: 'Old Nintendo 3DS XL',
    modelId: 'SPR-001 (NICHT New 3DS XL / RED-001)',
    category: 'Handheld-Konsole',
    notes:
      'Originaler 3DS XL (2012). Verwendet JIS #00 / Phillips #00 Kreuzschlitzschrauben. Schematisches 3D-Modell (~156×93 mm) liegt mit der Displayseite nach unten und dem Spielkartenslot oben (-Z).',
  },
  sources: [
    {
      title: 'iFixit: Nintendo 3DS XL Lower LCD Replacement (Anleitung #25071)',
      notes: 'Primärquelle für Schrittfolge, Schraubenlängen/-anzahlen und ZIF-Verriegelungsrichtungen.',
    },
    {
      title: 'iFixit: Nintendo 3DS XL Motherboard Replacement (Anleitung #25399)',
      notes: 'Vorbereitende Referenz für Mainboard-Flachbandkabel und das unterseitige Scharnierkabel.',
    },
    {
      title: 'ConsoleMods / Community-Reparaturhinweise (SPR-001)',
      notes: 'JIS #00 Schraubendreher-Empfehlung sowie Prüfung der Kapton-Isolierfolie auf der LCD-Rückseite.',
    },
  ],
  parts: {
    part_upper_lid: {
      name: 'Oberer Gehäusedeckel (Referenz)',
      description: 'Oberer 3D-Bildschirmdeckel, liegt mit der Außenseite auf der Matte und bleibt über das Scharnier verbunden.',
      schematicNote: 'Schematisches Sculta-Gehäuse (~156×93 mm) zur räumlichen Orientierung.',
    },
    part_front_frame: {
      name: 'Unterer Frontrahmen (Chassis)',
      description: 'Vordere Unterschale mit Tasten, Steuerkreuz und dem Ausschnitt für das untere LCD samt Digitizer.',
      schematicNote: 'Schematischer Sculta-Frontrahmen mit LCD-Fenster.',
    },
    part_digitizer: {
      name: 'Touch-Digitizer-Glas (unten)',
      description: 'Resistive Touch-Glasscheibe, mit schmalem doppelseitigem Kleberahmen auf das untere LCD geklebt.',
      schematicNote: 'Transluzentes Glasschicht-Modell mit bernsteinfarbenem Flachbandkabel.',
    },
    part_lower_lcd: {
      name: 'Unteres LCD-Modul (4,18″ Display)',
      description: 'Unteres LCD-Panel im gebürsteten Metallrahmen inkl. rückseitiger Isolierfolie gegen Kurzschlüsse am Mainboard.',
      schematicNote: 'Schematisches Sculta-LCD-Modul (~92×70 mm).',
    },
    part_lcd_insulation: {
      name: 'LCD-Rückseiten-Isolierfolie (Kapton)',
      description: 'Dünne bernsteinfarbene Isolierschicht auf der Rückseite des unteren LCDs. Muss beim Ersatzdisplay zwingend vorhanden sein.',
      schematicNote: 'Elektrische Schutzfolie auf dem LCD-Metallrücken.',
    },
    part_motherboard: {
      name: 'Hauptplatine / Mainboard (SPR-CPU-01)',
      description: 'Grünes Nintendo-Mainboard mit Spielkartenslot, SoC, SD-Kartenleser sowie ZIF-Anschlüssen auf Ober- und Unterseite.',
      schematicNote: 'Schematische Hauptplatine mit Leitungsstruktur und Abschirmblechen.',
    },
    part_circle_pad: {
      name: 'Schiebepad-Einheit (Circle Pad)',
      description: 'Analoges Schiebepad rechts (von hinten betrachtet), befestigt mit zwei 7,5-mm-Schrauben und einer dünnen losen Kunststoff-Gleitscheibe darunter.',
      schematicNote: 'Flaches Schiebepad-Gehäuse mit Gummikappe und Flexkabel.',
    },
    part_ir_board: {
      name: 'Infrarot-Platine (IR-Modul)',
      description: 'Kleine Infrarot-Tochterplatine rechts oben am Spielkartenslot. Ausrichtung vor dem Abheben unbedingt merken!',
      schematicNote: 'Aufgesteckte IR-Tochterplatine.',
    },
    part_wifi_board: {
      name: 'WLAN-Modul & Koaxkabel',
      description: 'Aufgestecktes WLAN-Modul mit dünnem Antennen-Koaxialkabel. Vorsichtig abheben und ohne Abstecken der Antenne zur Seite klappen.',
      schematicNote: 'WLAN-Tochterplatine mit HF-Abschirmung.',
    },
    part_volume_board: {
      name: 'Lautstärkeregler-Platine',
      description: 'Kleine Platine für den Lautstärkeschieber neben dem Schiebepad; nach Öffnen des ZIF-Clips mit Pinzette herausnehmen.',
      schematicNote: 'Schmale Schieberegler-Platine.',
    },
    part_corner_left: {
      name: 'Schwarzes Eckstück (unten links)',
      description: 'Loses schwarzes Kunststoff-Eckteil unten links im Gehäuse. Fällt beim Kippen leicht heraus.',
      schematicNote: 'Loses Kunststoff-Passstück.',
    },
    part_corner_right: {
      name: 'Schwarzes Eckstück (unten rechts)',
      description: 'Loses schwarzes Kunststoff-Eckteil unten rechts im Gehäuse. Sicher auf der Matte ablegen.',
      schematicNote: 'Loses Kunststoff-Passstück.',
    },
    part_lower_shell: {
      name: 'Untere Gehäuserückseite (Mittelschale)',
      description: 'Rückwärtige Gehäusehälfte mit L-/R-Schultertasten, Spielkartenausschnitt, Stylus-Schacht und Akkufach.',
      schematicNote: 'Schematische Sculta-Unterschale.',
    },
    part_bumper_left: {
      name: 'Linker oberer Gummipuffer',
      description: 'Kleine Gummiabdeckung links neben dem Spielkartenslot; verdeckt eine 6,2-mm-Gehäuseschraube.',
      schematicNote: 'Gummi-Schraubenabdeckung.',
    },
    part_bumper_right: {
      name: 'Rechter oberer Gummipuffer',
      description: 'Kleine Gummiabdeckung rechts neben dem Spielkartenslot; verdeckt eine 6,2-mm-Gehäuseschraube.',
      schematicNote: 'Gummi-Schraubenabdeckung.',
    },
    part_battery: {
      name: 'SPR-003 Li-Ion-Akku (1750 mAh)',
      description: '3,7 V / 1750 mAh Lithium-Ionen-Akku (Modell SPR-003). Immer zuerst entnehmen, bevor interne Kabel oder Schrauben berührt werden.',
      schematicNote: 'Schematischer SPR-003 Akkupack mit Goldkontakten.',
    },
    part_battery_cover: {
      name: 'Akkudeckel (Rückwand)',
      description: 'Äußere Rückabdeckung mit zwei unverlierbaren 4,2-mm-JIS-#00-Schrauben und umlaufenden Kunststoffclips.',
      schematicNote: 'Schematischer Sculta-Akkudeckel.',
    },
    ribbon_l_shoulder: {
      name: 'Flachbandkabel L-Schultertaste',
      description: 'Verbindet die linke Schultertaste in der Unterschale mit dem Mainboard. Gerade nach oben vom Steckverbinder abhebeln.',
    },
    ribbon_r_shoulder: {
      name: 'Flachbandkabel R-Schultertaste',
      description: 'Verbindet die rechte Schultertaste in der Unterschale mit dem Mainboard. Schale erst nach dem Trennen abnehmen!',
    },
    ribbon_circle_pad: {
      name: 'Schiebepad-Flachbandkabel & ZIF',
      description: 'Kurzes Flexkabel vom Schiebepad zum Mainboard-ZIF-Stecker. Verriegelungsklappe sanft mit flachem Spudger anheben.',
    },
    ribbon_volume_board: {
      name: 'Lautstärkeplatinen-Flachbandkabel & ZIF',
      description: 'Verbindet die Lautstärkeplatine mit dem rechten Rand der Hauptplatine.',
    },
    ribbon_small_tr: {
      name: 'Kleines ZIF-Kabel oben rechts (Beleuchtung/Aux)',
      description: 'Kleiner, sehr empfindlicher ZIF-Stecker oben rechts auf dem Mainboard. Nur mit flachem Kunststoff-Spudger öffnen.',
    },
    ribbon_small_br: {
      name: 'Kleines ZIF-Kabel unten rechts (Touch-Digitizer)',
      description: 'Schmales 4-poliges Touch-Digitizer-Flachbandkabel unten rechts. Extrem filigrane ZIF-Klappe!',
    },
    ribbon_wide_white_latch: {
      name: 'Breite Display-/Sub-Kabel (Weiße Seite)',
      description: 'Breite Flachbandanschlüsse auf der Mainboard-Oberseite. ZIF-Klappen strikt von der WEISSEN Seite her aufklappen.',
    },
    ribbon_wide_black_stripe: {
      name: 'Breites Kabel mit schwarzem Streifen (Schwarze Seite)',
      description: 'Breites Flachbandkabel mit schwarzem Streifen. Klappe von der SCHWARZEN Seite anheben; beim Zusammenbau liegt es oben auf.',
    },
    ribbon_underside_hinge: {
      name: 'Unterseitiges breites Kabel oben rechts (Scharnier/LCD)',
      description: 'KRITISCH: Sitzt auf der UNTERSEITE rechts oben am Mainboard. Platine vorsichtig nach oben klappen, ZIF-Klappe von der WEISSEN Seite öffnen und Kabel herausziehen.',
    },
  },
  screwGroups: {
    '4.2 mm Captive (JIS #00)': '4,2 mm Unverlierbar (JIS #00)',
    '6.2 mm Lower Case (PH00)': '6,2 mm Unterschale (PH00)',
    '2.3 mm Short Cart Slot (PH00)': '2,3 mm Kurz – Kartenslot (PH00)',
    '7.5 mm Circle Pad (PH00)': '7,5 mm Schiebepad (PH00)',
    '3.0 mm Motherboard (PH00)': '3,0 mm Hauptplatine (PH00)',
  },
  screwNotes: {
    scr_bc_1: 'Unverlierbare Sicherungsscheibe — nur lösen, bis sie frei klickt; nicht heraushebeln.',
    scr_bc_2: 'Unverlierbare Sicherungsscheibe — bleibt im Akkudeckel.',
    scr_lc_1: 'Versteckt unter dem linken oberen Gummipuffer.',
    scr_lc_2: 'Versteckt unter dem rechten oberen Gummipuffer.',
    scr_cart_1: 'Sehr kurze 2,3-mm-Schraube über dem Spielkartenslot. NICHT mit 6,2-mm-Schrauben verwechseln!',
    scr_cp_1: 'Obere linke Ecke der Schiebepad-Einheit.',
    scr_cp_2: 'Untere rechte Ecke der Schiebepad-Einheit.',
  },
  hiddenUnder: {
    'Left top rubber bumper': 'Linker oberer Gummipuffer',
    'Right top rubber bumper': 'Rechter oberer Gummipuffer',
  },
  hotspots: {
    hs_sd_card: {
      label: 'SD-Karte zuerst entnehmen',
      note: 'Prüfen, dass SD-Karte und Stylus vor dem Öffnen der Unterschale entfernt wurden.',
    },
    hs_lr_cables: {
      label: 'L/R-Kabel-Abrissgefahr',
      note: 'Unterschale langsam wie ein Buch öffnen – L- & R-Flachbandkabel bleiben noch eingesteckt.',
    },
    hs_ir_orient: {
      label: 'IR-Ausrichtung merken',
      note: 'Ein falsch herum eingebautes IR-Modul verhindert das Einschalten des 3DS XL.',
    },
    hs_underside_zif: {
      label: 'Unterseiten-ZIF (Scharnier)',
      note: 'Mainboard vorsichtig zur Oberkante klappen; weiße ZIF-Klappe lösen, bevor die Platine entnommen wird.',
    },
  },
  steps: {
    step_01_back_cover: {
      phase: 'Außengehäuse',
      title: 'Akkudeckel-Schrauben lösen & Deckel abnehmen',
      instructions: [
        'Schalte den Old 3DS XL (SPR-001) vollständig aus, entferne die Spielkarte und lege ihn mit dem Spielkartenslot nach oben (-Z) auf die Matte.',
        'Löse die beiden unverlierbaren 4,2-mm-Schrauben an der Oberkante des Akkudeckels mit einem JIS-#00- (oder Phillips-#00-) Schraubendreher.',
        'Setze ein Kunststoff-Öffnungswerkzeug an den oberen Ecken an und löse vorsichtig die umlaufenden Halteclips, ohne dass sie wieder einschnappen.',
        'Hebe den Akkudeckel vollständig ab und lege ihn beiseite.',
      ],
      reassemblyNotes: [
        'Zuerst die unteren Clips des Akkudeckels ansetzen, rundum bündig einklipsen und anschließend die beiden 4,2-mm-Schrauben handfest anziehen.',
      ],
      tools: ['JIS #00 / Phillips #00', 'Kunststoff-Öffnungswerkzeug'],
      warnings: [
        'Die beiden 4,2-mm-Schrauben besitzen Sicherungsscheiben und verbleiben im Deckel. Aufhören zu drehen, sobald sie frei klicken – Scheiben nicht abhebeln.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 1–2',
    },
    step_02_battery: {
      phase: 'Außengehäuse',
      title: 'SPR-003 Akku entnehmen & SD-Karte auswerfen',
      instructions: [
        'Setze das Kunststoff-Öffnungswerkzeug in die kleine Aussparung rechts neben dem SPR-003 Akkupack an.',
        'Hebe den Akku gerade nach oben aus dem Fach, um die Konsole vollständig stromlos zu machen.',
        'Vergewissere dich, dass SD-Karte (seitlicher Slot) und Stylus entnommen sind, damit nichts an der Unterschale verhakt.',
      ],
      reassemblyNotes: [
        'Goldkontakte des Akkus exakt an den Federkontakten im Fach ausrichten und plan eindrücken, bevor der Akkudeckel montiert wird.',
      ],
      tools: ['Kunststoff-Öffnungswerkzeug'],
      warnings: [
        'Niemals Metallwerkzeuge zum Heraushebeln eines Li-Ion-Akkus verwenden! Vor dem Öffnen des Gehäuses stets prüfen, ob die SD-Karte entfernt ist.',
      ],
      sourceLabel: 'iFixit #25071 Schritt 3 & Hinweis 7',
    },
    step_03_case_screws: {
      phase: 'Außengehäuse',
      title: 'Gummipuffer abziehen & 7 Gehäuseschrauben entfernen',
      instructions: [
        'Hebe mit einer feinen Pinzette die beiden kleinen Gummipuffer an der Oberkante links und rechts neben dem Spielkartenslot heraus.',
        'Entferne mit dem Phillips-#00- / JIS-#00-Dreher die sechs 6,2-mm-Gehäuseschrauben (zwei unter den Gummipuffern, zwei seitlich in der Mitte, zwei an den unteren Ecken).',
        'Drehe die einzelne sehr kurze 2,3-mm-Schraube mittig direkt über dem Spielkartenslot heraus und lege sie auf ihr separates Feld der Magnetmatte.',
      ],
      reassemblyNotes: [
        'SCHRAUBENLÄNGEN PRÜFEN! Über dem Spielkartenslot darf ausschließlich die kurze 2,3-mm-Schraube eingesetzt werden – eine 6,2-mm-Schraube durchstößt sonst die Frontblende.',
        'Nach dem Festziehen der 6,2-mm-Schrauben beide Gummipuffer wieder bündig in die oberen Aussparungen drücken.',
      ],
      tools: ['Feine Pinzette', 'Phillips #00 / JIS #00'],
      warnings: [
        'Zwei 6,2-mm-Schrauben sind unter den oberen Gummipuffern neben dem Kartenslot versteckt, und die mittlere Schraube ist nur 2,3 mm kurz. Jede Schraube sauber auf der Matte sortieren.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 4–6',
    },
    step_04_lower_shell_ribbons: {
      phase: 'Unterschale & Schulterkabel',
      title: 'Unterschale abheben & L-/R-Schulterkabel trennen',
      instructions: [
        'Beginne an der Unterkante und löse die untere Gehäuserückseite rundum vorsichtig mit dem Kunststoff-Öffnungswerkzeug.',
        'NICHT ruckartig abziehen! Klappe die Unterschale vorsichtig wie ein Buch zur Oberkante auf – die L- und R-Flachbandkabel verbinden sie noch mit dem Mainboard.',
        'Hebele beide Steckverbinder der linken (L) und rechten (R) Schultertaste mit dem Kunststoffwerkzeug gerade nach oben von der Platine ab.',
        'Sobald beide Kabel getrennt sind, kannst du die Unterschale komplett abnehmen und beiseitelegen.',
      ],
      reassemblyNotes: [
        'Beide L- und R-Schultertasten-Stecker gerade und spürbar auf das Mainboard drücken, bevor die Unterschale zugeklappt wird. Sitz der L-/R-Federn kontrollieren.',
      ],
      tools: ['Kunststoff-Öffnungswerkzeug'],
      warnings: [
        'ABRISSGEFAHR: Zwei empfindliche L- & R-Schultertasten-Flachbandkabel verbinden die Rückschale mit dem Mainboard. Zu weites Aufklappen reißt sie sofort ab.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 7–8',
    },
    step_05_circle_pad: {
      phase: 'Module & Tochterplatinen',
      title: 'Schiebepad-Schrauben, Gleitscheibe & ZIF-Kabel lösen',
      instructions: [
        'Mit dem Spielkartenslot oben liegt die Schiebepad-Einheit (Circle Pad) rechts auf der Platine.',
        'Entferne die beiden 7,5-mm-Phillips-#00-Schrauben oben links und unten rechts am Schiebepad-Gehäuse.',
        'Hebe das Schiebepad vorsichtig mit dem Kunststoffwerkzeug an, ohne am angeschlossenen Flachbandkabel zu ziehen.',
        'Öffne mit der flachen Spitze eines Spudgers die ZIF-Klappe am Mainboard, ziehe das Kabel heraus und sichere die dünne lose Kunststoff-Gleitscheibe unter dem Pad.',
      ],
      reassemblyNotes: [
        'Die dünne Kunststoff-Gleitscheibe zwischen Schiebepad-Kappe und Mechanik nicht vergessen! Flexkabel gerade in den ZIF-Slot schieben, Klappe schließen und beide 7,5-mm-Schrauben eindrehen.',
      ],
      tools: ['Phillips #00 / JIS #00', 'Kunststoff-Öffnungswerkzeug', 'Spudger'],
      warnings: [
        'Zwischen der Schiebepad-Mechanik und der Kappe liegt eine sehr dünne, lose Kunststoff-Gleitscheibe. Sicher ablegen, damit sie nicht verloren geht.',
        'Die ZIF-Verriegelung immer behutsam mit einem flachen Kunststoff-Spudger anheben, bevor das Kabel herausgezogen wird.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 9–11',
    },
    step_06_daughterboards: {
      phase: 'Module & Tochterplatinen',
      title: 'IR-Platine abnehmen, WLAN wegklappen & Lautstärkeplatine lösen',
      instructions: [
        'Merke dir zuerst exakt die Ausrichtung der IR-Platine oben rechts am Mainboard und hebele sie anschließend gerade nach oben vom Steckkontakt ab.',
        'Hebele das WLAN-Modul oben links sanft ab und klappe es zur Seite – es bleibt über sein dünnes Antennen-Koaxkabel verbunden und muss nicht komplett getrennt werden.',
        'Hebe die Lautstärkeplatine mit einer Pinzette aus dem rechten Rahmen, öffne ihre ZIF-Klappe mit dem Spudger, ziehe das Kabel heraus und lege die Platine ab.',
      ],
      reassemblyNotes: [
        'WICHTIG: Die IR-Platine exakt in der ursprünglichen Ausrichtung wieder aufstecken – verkehrt herum eingebaut startet der 3DS XL nicht.',
        'Prüfen, dass das WLAN-Modul sauber auf dem Mainboard einrastet und das Koaxialkabel frei von Schraubdomen verläuft.',
      ],
      tools: ['Kunststoff-Öffnungswerkzeug', 'Feine Pinzette', 'Spudger'],
      warnings: [
        'AUSRICHTUNGSWARNUNG: Vor dem Abnehmen genau festhalten, wie herum die IR-Platine sitzt! Ein umgedrehter Einbau verhindert den Start des 3DS XL.',
        'Das WLAN-Koaxialkabel angesteckt lassen und das Modul lediglich behutsam zur Seite legen.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 12–15',
    },
    step_07_corner_pieces: {
      phase: 'Module & Tochterplatinen',
      title: 'Schwarze Eckstücke unten links & rechts entnehmen',
      instructions: [
        'Nimm mit Pinzette oder Fingern die beiden kleinen schwarzen Kunststoff-Eckstücke aus der linken und rechten unteren Gehäuseecke heraus.',
        'Lege beide Teile sicher auf der Magnetmatte ab – sie sind nicht verschraubt und fallen beim Hantieren oder Umdrehen sofort heraus.',
      ],
      reassemblyNotes: [
        'Beide schwarzen Eckstücke wieder in die unteren linken und rechten Aussparungen einsetzen, bevor die Unterschale geschlossen wird.',
      ],
      tools: ['Feine Pinzette'],
      warnings: [
        'Die beiden Eckstücke liegen lose im Gehäuse und gehen beim Kippen der Konsole sehr leicht verloren.',
      ],
      sourceLabel: 'iFixit #25071 Schritt 16',
    },
    step_08_top_zif_ribbons: {
      phase: 'Mainboard-Flachbandkabel',
      title: 'Obere Mainboard-ZIF-Kabel lösen (schmal & breit)',
      instructions: [
        'Öffne mit der flachen Seite eines Kunststoff-Spudgers vorsichtig die beiden kleinen ZIF-Klappen oben rechts und unten rechts (inkl. schmalem Touch-Digitizer-Kabel) und ziehe die Kabel heraus.',
        'Entriegele danach die breiten ZIF-Anschlüsse links/mittig – bei diesen breiten Steckern die Klappe strikt von der WEISSEN Seite her aufklappen und Kabel herausziehen.',
        'Suche zuletzt das breite Flachbandkabel mit dem SCHWARZEN STREIFEN: Hier die ZIF-Klappe von der SCHWARZEN Seite her anheben und das Kabel vorsichtig herausgleiten lassen.',
      ],
      reassemblyNotes: [
        'ZUSAMMENBAU-CHECK: Das breite Kabel mit dem SCHWARZEN STREIFEN gehört beim Zusammenbau auf die OBERE (sichtbare) Seite der Hauptplatine.',
        'Alle Flachbandkabel gerade bis zur Markierung einschieben, bevor jede ZIF-Klappe sanft zugeklappt wird – niemals an der Scharnierseite drücken.',
      ],
      tools: ['Spudger', 'Feine Pinzette'],
      warnings: [
        'EXTREM EMPFINDLICHE ZIF-KLAPPEN: Breite weiße Klappen von der WEISSEN Seite anheben, das Kabel mit schwarzem Streifen von der SCHWARZEN Seite. Abgebrochene 3DS-XL-Klappen erfordern Mikrolöten.',
        'Flachbandkabel mit stumpfer Pinzette immer gerade in Einschubrichtung herausziehen – niemals knicken oder seitlich reißen.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 17–19',
    },
    step_09_mb_screws: {
      phase: 'Mainboard-Ausbau',
      title: 'Zehn 3,0-mm-Mainboard-Schrauben entfernen',
      instructions: [
        'Entferne mit dem Phillips-#00- / JIS-#00-Dreher alle zehn 3,0-mm-Schrauben rund um die Hauptplatine.',
        'Hake alle 10 cyanfarbenen Schraubenfelder (MB-01 bis MB-10) auf der Magnetmatte ab, bevor du versuchst, die Platine anzuheben.',
      ],
      reassemblyNotes: [
        'Vor dem Eindrehen der zehn 3,0-mm-Schrauben prüfen, dass kein Flachbandkabel unter dem Mainboard eingeklemmt ist und das unterseitige Scharnierkabel bereits verriegelt wurde.',
      ],
      tools: ['Phillips #00 / JIS #00'],
      warnings: [
        'Sicherstellen, dass wirklich alle 10 Schrauben draußen sind – klemmt die Platine, besonders an den Ecken des Kartenslots und am Akkufach nachprüfen.',
      ],
      sourceLabel: 'iFixit #25071 Schritt 20',
    },
    step_10_mb_flip_underside: {
      phase: 'Mainboard-Ausbau',
      title: 'Mainboard umklappen & unterseitiges Kabel lösen',
      instructions: [
        'Mainboard NICHT einfach herausreißen – an der Unterseite oben rechts hängt noch ein breites Flachbandkabel!',
        'Hebe die Platine gerade so weit an, dass sie über die beiden Kunststoff-Führungsstifte am Kartenslot gleitet, und klappe sie behutsam Richtung Oberkante um.',
        'Öffne mit der flachen Spitze des Spudgers die unterseitige ZIF-Klappe oben rechts von der WEISSEN Seite her.',
        'Ziehe das breite Flachbandkabel behutsam heraus, hebe die Hauptplatine vollständig ab und lege sie ESD-sicher ab.',
      ],
      reassemblyNotes: [
        'Mainboard schräg nahe der Oberkante halten, das unterseitige Kabel gerade in den Sockel schieben, WEISSE Klappe schließen und die Platine über die Führungsstifte absenken.',
      ],
      tools: ['Spudger'],
      warnings: [
        'HÖCHSTES ABRISSRISIKO: Die Hauptplatine ist an der Unterseite rechts oben noch verbunden. Ohne Zug umklappen und ZIF-Klappe strikt von der WEISSEN Seite lösen.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 21–22',
    },
    step_11_extract_lcd_assembly: {
      phase: 'Unteres LCD & Digitizer',
      title: 'Unteres LCD- & Digitizer-Modul aus dem Rahmen drücken',
      instructions: [
        'Öffne das Scharnier des 3DS XL vorsichtig ein Stück, sodass die Vorderseite des unteren Bildschirms zugänglich ist.',
        'Drücke von vorn sanft und gleichmäßig gegen den unteren Touchscreen, bis sich das LCD- samt Digitizer-Modul aus dem Frontrahmen löst.',
        'Führe Display- und Touch-Flachbandkabel knickfrei durch den Gehäuseschlitz.',
        'Wenn du ein bereits vormontiertes LCD+Digitizer-Modul einsetzt, kannst du hier direkt in den Zusammenbau-Modus wechseln.',
      ],
      reassemblyNotes: [
        'Unbedingt prüfen, ob auf der Rückseite des neuen unteren LCDs die orange/bernsteinfarbene Isolierfolie klebt! Ohne sie entsteht ein Kurzschluss am Mainboard (Konsole schaltet sofort ab).',
        'Beide Flachbandkabel sauber durch die Rahmenöffnung fädeln, bevor das Display eingesetzt wird.',
      ],
      tools: ['Sauberes Mikrofasertuch'],
      warnings: [
        'ISOLATIONSPRÜFUNG: Das Ersatz-LCD MUSS rückseitig eine Kapton-/Schaum-Isolierfolie über dem Metallrahmen tragen, sonst schließt das Mainboard kurz und der 3DS XL geht beim Start sofort wieder aus.',
      ],
      sourceLabel: 'iFixit #25071 Schritt 23',
    },
    step_12_separate_digitizer: {
      phase: 'Unteres LCD & Digitizer',
      title: 'Touch-Digitizer vom unteren LCD-Rahmen trennen',
      instructions: [
        'Schiebe die flache Kante eines Kunststoff-Spudgers zuerst an der unteren rechten Ecke zwischen Touch-Digitizer-Glas und Metallrahmen des LCDs und hebele behutsam nach oben.',
        'Wiederhole dieses vorsichtige Anheben an der oberen rechten Ecke und anschließend an den beiden linken Ecken, bis der schmale Kleberand nachgibt.',
        'Hebe das Touch-Digitizer-Glas gerade nach oben vom unteren LCD ab, achte auf das schmale Flexkabel und entferne vor dem Neukleben jeden Staubkorn vom neuen LCD.',
      ],
      reassemblyNotes: [
        'Wird der alte Digitizer wiederverwendet, rund um den LCD-Metallrahmen schmales doppelseitiges Klebeband anbringen, Display staubfrei reinigen und den Digitizer plan auflegen.',
        'Vor dem Einsetzen in den Frontrahmen nochmals die rückseitige Isolierfolie am LCD kontrollieren.',
      ],
      tools: ['Spudger', 'Schmales Doppelklebeband (Zusammenbau)'],
      warnings: [
        'Den Spudger NICHT an den Kanten entlang durchziehen – sonst verheddert sich der schwache Klebestreifen oder das Digitizer-Flachbandkabel wird durchtrennt. Immer nur sanft an den vier Ecken anheben.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 24–26',
    },
  },
};
