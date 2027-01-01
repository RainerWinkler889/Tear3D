import { SPR001_DEVICE_DE } from './rigs/spr001-rig';

export interface StepTranslationDe {
  phase: string;
  title: string;
  instructions: string[];
  reassemblyNotes: string[];
  tools: string[];
  warnings: string[];
  sourceLabel?: string;
}

export interface GuideMetaDe {
  title: string;
  summary: string;
  estimatedTime: string;
  sources?: { title: string; notes: string }[];
}

/**
 * Shared idiomatic German (DE) localization dictionary for the complete
 * Old Nintendo 3DS XL (SPR-001) multi-guide library.
 */
export const SPR001_DE_TRANSLATION: {
  device: typeof SPR001_DEVICE_DE;
  guides: Record<string, GuideMetaDe>;
  parts: Record<string, { name: string; description?: string; schematicNote?: string }>;
  screwGroups: Record<string, string>;
  screwNotes: Record<string, string>;
  hiddenUnder: Record<string, string>;
  hotspots: Record<string, { label: string; note: string }>;
  steps: Record<string, StepTranslationDe>;
} = {
  device: SPR001_DEVICE_DE,
  guides: {
    'spr001-lower-lcd-replacement': {
      title: 'Unteres LCD & Touch-Digitizer tauschen',
      summary:
        'Vollständige Zerlegungs- und Zusammenbau-Anleitung zum Austausch des unteren LCDs inkl. Trennen des Touch-Digitizers beim originalen Nintendo 3DS XL (Modell SPR-001, NICHT New 3DS XL). Abgeglichen mit iFixit #25071.',
      estimatedTime: '1 – 3 Stunden',
      sources: [
        {
          title: 'iFixit: Nintendo 3DS XL Lower LCD Replacement (Anleitung #25071)',
          notes: 'Primärquelle für Schrittfolge, Schraubenlängen, ZIF-Verriegelungen und Referenzfotos.',
        },
        {
          title: 'iFixit: Nintendo 3DS XL Motherboard Replacement (Anleitung #25399)',
          notes: 'Referenz für Mainboard-Flachbandkabel und unterseitiges Scharnierkabel.',
        },
        {
          title: 'ConsoleMods / Community-Reparaturhinweise (SPR-001)',
          notes: 'JIS-#00-Empfehlung sowie Prüfung der rückseitigen LCD-Kapton-Isolierfolie.',
        },
      ],
    },
    'spr001-battery-replacement': {
      title: 'Akku (SPR-003) tauschen',
      summary:
        'Schneller, anfängerfreundlicher Austausch des 3,7-V-1750-mAh-Li-Ion-Akkus (SPR-003) beim Old Nintendo 3DS XL (SPR-001). Basiert auf iFixit-Anleitung #25068.',
      estimatedTime: '5 Minuten',
      sources: [
        {
          title: 'iFixit: Nintendo 3DS XL Battery Replacement (Anleitung #25068)',
          notes: 'Offizielle iFixit-Schrittfolge für unverlierbare 4,2-mm-Schrauben und Akku-Entnahme.',
        },
      ],
    },
    'spr001-circle-pad-replacement': {
      title: 'Schiebepad (Circle Pad) tauschen',
      summary:
        'Austausch eines driftenden, klemmenden oder abgebrochenen analogen Schiebepads beim Old Nintendo 3DS XL (SPR-001) ohne Mainboard-Ausbau. Basiert auf iFixit #25074.',
      estimatedTime: '15 – 30 Minuten',
      sources: [
        {
          title: 'iFixit: Nintendo 3DS XL Circle Pad Replacement (Anleitung #25074)',
          notes: 'Primärquelle für 7,5-mm-Schrauben, Gleitscheiben-Hinweis und ZIF-Verriegelung.',
        },
      ],
    },
    'spr001-shoulder-buttons-replacement': {
      title: 'L- & R-Schultertasten tauschen',
      summary:
        'Austausch defekter L-/R-Mikroschalter, gerissener Schultertasten-Flexkabel oder gebrochener Rückstellfedern in der unteren Rückschale des Old 3DS XL (SPR-001).',
      estimatedTime: '25 – 45 Minuten',
      sources: [
        {
          title: 'iFixit: Nintendo 3DS XL Left Bumper Replacement (Anleitung #145933)',
          notes: 'Referenz für Schultertasten-Halterung, Torsionsfeder und Flexschalter-Tausch.',
        },
        {
          title: 'iFixit: Nintendo 3DS XL Lower LCD Replacement (#25071 Schritte 7–8)',
          notes: 'Buchartiges Aufklappen der Unterschale & Trennen der L-/R-Steckverbinder.',
        },
      ],
    },
    'spr001-wifi-ir-replacement': {
      title: 'WLAN-Modul & IR-Platine tauschen',
      summary:
        'Wartung oder Austausch des aufgesteckten WLAN-Moduls (bei Abstürzen / Blackscreen) sowie der Infrarot-Platine (IR) beim Old Nintendo 3DS XL (SPR-001). Basiert auf iFixit #25078.',
      estimatedTime: '15 – 25 Minuten',
      sources: [
        {
          title: 'iFixit: Nintendo 3DS XL IR Board Replacement (Anleitung #25078)',
          notes: 'Kritische IR-Ausrichtungswarnung und schrittweiser Ausbau.',
        },
        {
          title: 'iFixit: Nintendo 3DS XL Motherboard Replacement (#25399 Schritt 13)',
          notes: 'Abhebeln des WLAN-Moduls und Umgang mit dem grünen Antennen-Koaxkabel.',
        },
      ],
    },
    'spr001-motherboard-replacement': {
      title: 'Hauptplatine (Motherboard) tauschen',
      summary:
        'Vollständiger 10-Schritte-Ausbau der C/SPR-CPU-01-Hauptplatine beim Old 3DS XL (SPR-001) inkl. aller 21 Schrauben, 5 oberen ZIF-Kabeln und unterseitigem Scharnier-ZIF. Basiert auf iFixit #25399.',
      estimatedTime: '30 – 60 Minuten',
      sources: [
        {
          title: 'iFixit: Nintendo 3DS XL Motherboard Replacement (Anleitung #25399)',
          notes: 'Primärquelle für den kompletten Ausbau der SPR-CPU-01-Hauptplatine.',
        },
      ],
    },
    'spr001-upper-lcd-replacement': {
      title: 'Oberes 3D-LCD / Displayeinheit tauschen',
      summary:
        'Fortgeschrittene Komplettzerlegung zum Austausch des 4,88″-3D-Oberbildschirms beim Old 3DS XL (SPR-001) inkl. Deckel-Abdeckung, Lautsprecher-/Kamera-Flex und Scharnier-Durchführung. Basiert auf iFixit #25070.',
      estimatedTime: '2 – 4 Stunden',
      sources: [
        {
          title: 'iFixit: Nintendo 3DS XL Upper LCD Display Replacement (Anleitung #25070)',
          notes: 'Primärquelle für 4× 4,3-mm-Deckelschrauben, 2-mm-Schiebedeckel und Scharnier-Kabelrolle.',
        },
      ],
    },
    'spr001-power-abxy-charging-replacement': {
      title: 'Power-Taste, ABXY-Matten & Ladebuchse',
      summary:
        'Austausch von Power-Taste & Gummikappe, Reinigung/Tausch der ABXY-/Steuerkreuz-Silikonmatten sowie Prüfung der 2-Pin-Ladebuchse beim Old 3DS XL (SPR-001). Basiert auf iFixit #25069.',
      estimatedTime: '30 – 50 Minuten',
      sources: [
        {
          title: 'iFixit: Nintendo 3DS XL Power Button Replacement (Anleitung #25069)',
          notes: 'Primärquelle für Power-Tasten-Gummikappe und Taster unter dem Mainboard.',
        },
      ],
    },
  },
  parts: {
    part_upper_lid: {
      name: 'Oberer Gehäusedeckel (Referenz)',
      description: 'Oberer 3D-Bildschirmdeckel mit Scharnier, liegt face-down auf der Matte.',
    },
    part_upper_cover: {
      name: 'Äußere Oberschalen-Abdeckung',
      description: 'Äußere Deckelschale; wird nach Entfernen der 4 Display-Schrauben ca. 2 mm vom Scharnier weggeschoben.',
    },
    part_upper_bezel_pads: {
      name: 'Obere Display-Gummiabdeckungen (×4)',
      description: 'Vier kleine quadratische Gummipads in den vier Ecken rund um den oberen 3D-Bildschirm.',
    },
    part_upper_lcd: {
      name: 'Oberes 3D-Widescreen-LCD (4,88″)',
      description: 'Parallaxenbarriere-3D-Display mit langem, durch das rechte Scharnier gerolltem Flachbandkabel.',
    },
    part_speakers_flex: {
      name: 'Stereolautsprecher & 3D-Regler-Flex',
      description: 'Linker & rechter Lautsprecher mit durchgehendem Flexkabel und 3D-Tiefenregler.',
    },
    part_camera_flex: {
      name: 'Dual-3D-Außen- & Innenkamera-Flex',
      description: 'Dreifach-Kameramodul, flach im oberen Gehäusedeckel verklebt.',
    },
    part_front_frame: {
      name: 'Unterer Frontrahmen (Chassis)',
      description: 'Vordere Unterschale mit Tasten, Steuerkreuz, Power-Taste und LCD-Fenster.',
    },
    part_power_button_assy: {
      name: 'Power-Taste & Silikon-Gummikappe',
      description: 'Gummidome und Kunststoff-Power-Taste in der unteren linken Ecke unter dem Mainboard.',
    },
    part_abxy_dpad_membranes: {
      name: 'ABXY- & Steuerkreuz-Silikonmatten',
      description: 'Leitfähige Elastomer-Kontaktmatten zwischen Fronttasten und Mainboard-Goldkontakten.',
    },
    part_charging_port: {
      name: '2-Pin-Ladebuchse (DC-Anschluss)',
      description: 'Proprietäre Nintendo-Ladebuchse links oben am Rand der Hauptplatine.',
    },
    part_digitizer: {
      name: 'Touch-Digitizer-Glas (unten)',
      description: 'Resistive Touch-Glasscheibe mit schmalem Kleberand auf dem unteren LCD.',
    },
    part_lower_lcd: {
      name: 'Unteres LCD-Modul (4,18″ Display)',
      description: 'Unteres LCD mit gebürstetem Stahlrücken, Schaumdichtung, Isolierfolie und Backlight-Flex.',
    },
    part_lcd_insulation: {
      name: 'LCD-Isolierfolie & Schaumdichtung',
      description: 'Gold-bernsteinfarbene Isolierschicht mit schwarzer Schaumstoff-Randdichtung und Seriennummer.',
    },
    part_motherboard: {
      name: 'Hauptplatine / Mainboard (C/SPR-CPU-01)',
      description: 'Originales grünes Nintendo-Mainboard mit Molex-Kartenslot, C291-SD-Käfig, Toshiba-NAND und ZIF-Buchsen.',
    },
    part_circle_pad: {
      name: 'Schiebepad-Einheit (Circle Pad)',
      description: 'Weißes Schiebepad-Gehäuse rechts (Rückansicht) mit zwei 7,5-mm-Schrauben und loser Gleitscheibe.',
    },
    part_ir_board: {
      name: 'Infrarot-Platine (IR-Modul)',
      description: 'Kleine IR-Tochterplatine rechts neben dem Spielkartenslot. Ausrichtung unbedingt merken!',
    },
    part_wifi_board: {
      name: 'WLAN-Modul & grünes Koaxkabel',
      description: 'Aufgestecktes WLAN-Modul links vom Spielkartenslot mit HF-Abschirmblech und grünem Koaxkabel.',
    },
    part_volume_board: {
      name: 'Lautstärkeregler-Platine',
      description: 'Schmale vertikale Platine rechts direkt neben dem Schiebepad.',
    },
    part_corner_left: {
      name: 'Schwarzes Eckstück (unten links)',
      description: 'Loses schwarzes Eck-Passstück unten links um den Schraubdom.',
    },
    part_corner_right: {
      name: 'Schwarzes Eckstück (unten rechts)',
      description: 'Loses schwarzes Eck-Passstück unten rechts neben der Kopfhörerbuchse.',
    },
    part_l_bumper_assy: {
      name: 'L-Schultertaste, Feder & Schalter-Halterung',
      description: 'Linke Schultertastenkappe, Torsionsfeder, Metallstift und Mikroschalter-Flex.',
    },
    part_r_bumper_assy: {
      name: 'R-Schultertaste, Feder & Schalter-Halterung',
      description: 'Rechte Schultertastenkappe, Torsionsfeder, Metallstift und Mikroschalter-Flex.',
    },
    part_lower_shell: {
      name: 'Untere Gehäuserückseite (Mittelschale)',
      description: 'Rückwärtige Schale mit L-/R-Schultertasten, Akkufach, SD-Slot und Stylus-Schacht.',
    },
    part_bumper_left: {
      name: 'Linker oberer Gummipuffer',
      description: 'Gummiabdeckung links neben dem Spielkartenslot über einer 6,2-mm-Schraube.',
    },
    part_bumper_right: {
      name: 'Rechter oberer Gummipuffer',
      description: 'Gummiabdeckung rechts neben dem Spielkartenslot über einer 6,2-mm-Schraube.',
    },
    part_battery: {
      name: 'SPR-003 Li-Ion-Akku (1750 mAh)',
      description: '3,7-V-Akku (SPR-003) mit Goldkontakten links und Hebelkerbe an der rechten Kante.',
    },
    part_sd_card: {
      name: 'SD-Speicherkarte (Seitenslot)',
      description: 'Standard-SD-Karte im seitlichen Slot – vor dem Öffnen der Unterschale vollständig herausschieben.',
    },
    part_battery_cover: {
      name: 'Akkudeckel (Rückwand)',
      description: 'Äußere Rückabdeckung mit zwei unverlierbaren 4,2-mm-JIS-#00-Schrauben.',
    },
    ribbon_l_shoulder: {
      name: 'Flachbandkabel L-Schultertaste',
      description: 'Verbindet die linke Schultertaste in der aufgeklappten Unterschale mit dem Mainboard oben links.',
    },
    ribbon_r_shoulder: {
      name: 'Flachbandkabel R-Schultertaste',
      description: 'Verbindet die rechte Schultertaste in der aufgeklappten Unterschale mit dem Mainboard rechts oben.',
    },
    ribbon_circle_pad: {
      name: 'Schiebepad-Flachbandkabel & ZIF',
      description: 'Kurzes Flexkabel vom Schiebepad in die Mainboard-ZIF-Buchse.',
    },
    ribbon_volume_board: {
      name: 'Lautstärkeplatinen-Flachbandkabel & ZIF',
      description: 'Verbindet die Lautstärkeplatine rechts mit dem Mainboard.',
    },
    ribbon_small_tr: {
      name: 'Kleines ZIF oben mittig-rechts (P23 Mikro/Aux)',
      description: 'Schmaler ZIF-Anschluss (P23) rechts neben der oberen Ecke des Spielkartenslots.',
    },
    ribbon_small_br: {
      name: 'Kleines ZIF unten rechts (P12 Touch-Digitizer)',
      description: 'Winziger 4-Pin-Touch-Digitizer-ZIF-Stecker (P12) direkt neben der Kopfhörerbuchse.',
    },
    ribbon_wide_tr_white: {
      name: 'Breites ZIF oben rechts (P7 Kamera/Aux – Weiße Seite)',
      description: 'Vertikaler breiter ZIF-Stecker (P7) rechts oben; Klappe strikt von der WEISSEN Seite öffnen.',
    },
    ribbon_wide_br_white: {
      name: 'Breites ZIF unten rechts (P10 Unteres LCD – Weiße Seite)',
      description: 'Breites unteres LCD-Flachbandkabel (P10) links neben der Kopfhörerbuchse; WEISSE Seite öffnen.',
    },
    ribbon_wide_black_stripe: {
      name: 'Breites ZIF mit schwarzem Streifen (P9 – Schwarze Seite)',
      description: 'Breites Kabel mit schwarzem Streifen oben rechts über dem Schiebepad (P9). Klappe von der SCHWARZEN Seite anheben!',
    },
    ribbon_underside_hinge: {
      name: 'Unterseitiges breites Kabel oben rechts (Scharnier/LCD)',
      description: 'KRITISCH: Sitzt auf der UNTERSEITE rechts oben am Mainboard. Platine hochklappen & WEISSE Klappe lösen.',
    },
  },
  screwGroups: {
    '4.2 mm Captive (JIS #00)': '4,2 mm Unverlierbar (JIS #00)',
    '6.2 mm Lower Case (PH00)': '6,2 mm Unterschale (PH00)',
    '2.3 mm Short Cart Slot (PH00)': '2,3 mm Kurz – Kartenslot (PH00)',
    '7.5 mm Circle Pad (PH00)': '7,5 mm Schiebepad (PH00)',
    '3.0 mm Motherboard (PH00)': '3,0 mm Hauptplatine (PH00)',
    '2.8 mm L/R Bumper Bracket (PH00)': '2,8 mm L-/R-Schulterhalterung (PH00)',
    '4.3 mm Upper Lid Bezel (PH00)': '4,3 mm Oberer Displayrahmen (PH00)',
  },
  screwNotes: {
    scr_bc_1: 'Unverlierbare Sicherungsscheibe — nur lösen, bis sie frei klickt.',
    scr_bc_2: 'Unverlierbare Sicherungsscheibe — bleibt im Akkudeckel.',
    scr_lc_1: 'Versteckt unter dem linken oberen Gummipuffer.',
    scr_lc_2: 'Versteckt unter dem rechten oberen Gummipuffer.',
    scr_cart_1: 'Sehr kurze 2,3-mm-Schraube über dem Kartenslot. NICHT mit 6,2-mm-Schrauben verwechseln!',
    scr_cp_1: 'Obere linke Ecke der Schiebepad-Einheit.',
    scr_cp_2: 'Untere rechte Ecke der Schiebepad-Einheit.',
  },
  hiddenUnder: {
    'Left top rubber bumper': 'Linker oberer Gummipuffer',
    'Right top rubber bumper': 'Rechter oberer Gummipuffer',
    'Upper-left rubber bezel pad': 'Oberes linkes Display-Gummipad',
    'Upper-right rubber bezel pad': 'Oberes rechtes Display-Gummipad',
    'Lower-left rubber bezel pad': 'Unteres linkes Display-Gummipad',
    'Lower-right rubber bezel pad': 'Unteres rechtes Display-Gummipad',
  },
  hotspots: {
    hs_sd_card: {
      label: 'SD-Karte zuerst herausschieben',
      note: 'SD-Karte aus dem Seitenslot ziehen, bevor die Unterschale gelöst wird.',
    },
    hs_lr_cables: {
      label: 'L/R-Kabel-Abrissgefahr',
      note: 'Unterschale wie ein Buch (~110°) aufklappen – L- & R-Flexkabel bleiben noch verbunden.',
    },
    hs_ir_orient: {
      label: 'IR-Ausrichtung merken',
      note: 'Ein verkehrt herum eingebautes IR-Modul verhindert das Einschalten.',
    },
    hs_underside_zif: {
      label: 'Unterseiten-ZIF (Scharnier)',
      note: 'Mainboard zur Oberkante klappen; weiße ZIF-Klappe lösen, bevor es abgehoben wird.',
    },
    hs_bat_notch: {
      label: 'Hebelkerbe rechts',
      note: 'Kunststoff-Öffnungswerkzeug rechts am Akku ansetzen – niemals Metall verwenden.',
    },
    hs_spring_fly: {
      label: 'Torsionsfeder sichern',
      note: 'Finger beim Lösen über den Stift halten – die kleine Feder springt sonst weg.',
    },
    hs_hinge_roll: {
      label: 'Gerollte Scharnierkabel',
      note: 'Drei empfindliche Flachbandkabel laufen gerollt durch das rechte Scharnier – niemals gewaltsam ziehen.',
    },
    hs_power_dome: {
      label: 'Power-Gummikappe',
      note: 'Silikonkappe mit Pinzette abheben; Goldkontakte mit 99 % IPA reinigen.',
    },
  },
  steps: {
    step_01_back_cover: {
      phase: 'Außengehäuse',
      title: 'Akkudeckel-Schrauben lösen & Deckel abnehmen',
      instructions: [
        'Old 3DS XL (SPR-001) komplett ausschalten, Spielkarte entfernen und mit Scharnier/Kartenslot oben (-Z) face-down ablegen.',
        'Beide unverlierbaren 4,2-mm-Schrauben an der Oberkante mit JIS #00 / Phillips #00 lösen, bis sie frei klicken.',
        'Kunststoff-Öffnungswerkzeug an den oberen Ecken ansetzen und die umlaufenden Clips rundum vorsichtig lösen.',
        'Akkudeckel komplett abheben und beiseitelegen.',
      ],
      reassemblyNotes: [
        'Untere Clips des Deckels zuerst ansetzen, rundum bündig einklipsen und beide 4,2-mm-Schrauben handfest anziehen.',
      ],
      tools: ['JIS #00 / Phillips #00', 'Kunststoff-Öffnungswerkzeug'],
      warnings: [
        'Die beiden 4,2-mm-Schrauben sitzen mit Sicherungsscheiben unverlierbar im Deckel – Scheiben nicht abhebeln.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 1–2',
    },
    step_02_battery: {
      phase: 'Außengehäuse',
      title: 'SPR-003 Akku hochhebeln & SD-Karte herausschieben',
      instructions: [
        'Kunststoff-Öffnungswerkzeug in die Aussparung an der RECHTEN Kante des SPR-003 Akkus einsetzen.',
        'Akku von rechts nach oben kippen und aus dem Fach entnehmen, um die Konsole vollständig stromlos zu machen.',
        'Seitliche SD-Karten-Klappe öffnen (in Rückansicht links), SD-Speicherkarte vollständig herausziehen und Stylus entnehmen.',
      ],
      reassemblyNotes: [
        'Goldkontakte links am Akku an den Federpins ausrichten und Akku plan eindrücken.',
        'SD-Karte wieder einrasten lassen und Abdeckklappe schließen.',
      ],
      tools: ['Kunststoff-Öffnungswerkzeug'],
      warnings: [
        'Niemals Metallwerkzeuge am Li-Ion-Akku verwenden! Vor dem Öffnen des Gehäuses stets prüfen, dass die SD-Karte entfernt ist.',
      ],
      sourceLabel: 'iFixit #25071 Schritt 3 & Hinweis 7',
    },
    step_03_case_screws: {
      phase: 'Außengehäuse',
      title: 'Gummipuffer abziehen & 7 Gehäuseschrauben entfernen',
      instructions: [
        'Mit einer feinen Pinzette beide oberen Gummipuffer links und rechts neben dem Spielkartenslot herausziehen.',
        'Sechs 6,2-mm-Gehäuseschrauben mit Phillips #00 / JIS #00 entfernen (2 unter den Gummipuffern, 2 oben seitlich, 2 unten an den Ecken).',
        'Einzelne kurze 2,3-mm-Schraube mittig direkt über dem Spielkartenslot entfernen und separat auf der Magnetmatte ablegen.',
      ],
      reassemblyNotes: [
        'SCHRAUBENLÄNGEN PRÜFEN! Über dem Kartenslot darf ausschließlich die kurze 2,3-mm-Schraube sitzen – eine 6,2-mm-Schraube beschädigt die Frontblende.',
        'Beide Gummipuffer nach dem Festziehen der 6,2-mm-Schrauben wieder bündig eindrücken.',
      ],
      tools: ['Feine Pinzette', 'Phillips #00 / JIS #00'],
      warnings: [
        'Zwei 6,2-mm-Schrauben verstecken sich unter den oberen Gummipuffern, und die mittlere Kartenslot-Schraube ist nur 2,3 mm kurz.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 4–6',
    },
    step_04_lower_shell_ribbons: {
      phase: 'Unterschale & Schulterkabel',
      title: 'Unterschale wie ein Buch aufklappen & L-/R-Kabel trennen',
      instructions: [
        'An der Unterkante beginnend die Unterschale rundum behutsam mit dem Kunststoff-Öffnungswerkzeug ausklipsen.',
        'NICHT ruckartig abziehen! Unterschale wie ein Buch (~110°) über die obere Scharnierkante aufklappen, damit die L- & R-Schulterkabel entspannt bleiben.',
        'Steckverbinder der linken (L, oben links) und rechten (R, oben rechts neben dem IR-Modul) Schultertaste gerade nach oben vom Mainboard abhebeln.',
        'Sobald beide Kabel gelöst sind, die Unterschale vollständig abnehmen.',
      ],
      reassemblyNotes: [
        'Unterschale an der Oberkante angewinkelt halten und beide L-/R-Stecker fühlbar auf das Mainboard drücken, bevor die Schale zugeklappt wird.',
      ],
      tools: ['Kunststoff-Öffnungswerkzeug'],
      warnings: [
        'ABRISSGEFAHR: Zwei empfindliche L-/R-Schultertasten-Flachbandkabel verbinden die aufgeklappte Rückschale mit dem Mainboard. Langsam aufklappen!',
      ],
      sourceLabel: 'iFixit #25071 Schritte 7–8',
    },
    step_05_circle_pad: {
      phase: 'Module & Tochterplatinen',
      title: 'Schiebepad-Schrauben, Gleitscheibe & ZIF-Kabel lösen',
      instructions: [
        'Mit dem Spielkartenslot oben liegt das weiße Schiebepad-Gehäuse rechts auf der Hauptplatine.',
        'Beide 7,5-mm-Phillips-#00-Schrauben oben links und unten rechts am Schiebepad entfernen.',
        'Schiebepad mit Kunststoffwerkzeug vorsichtig anheben, ohne am kurzen linken Flexkabel zu ziehen.',
        'ZIF-Verriegelung am Mainboard mit flachem Spudger hochklappen, Kabel herausziehen und die dünne lose Gleitscheibe darunter sichern.',
      ],
      reassemblyNotes: [
        'Dünne Kunststoff-Gleitscheibe nicht vergessen! Flexkabel gerade einschieben, ZIF-Klappe schließen und beide 7,5-mm-Schrauben eindrehen.',
      ],
      tools: ['Phillips #00 / JIS #00', 'Kunststoff-Öffnungswerkzeug', 'Spudger'],
      warnings: [
        'Unter der Schiebepad-Mechanik liegt eine dünne lose Kunststoff-Gleitscheibe – sicher aufbewahren.',
        'ZIF-Klappe stets behutsam mit einem Kunststoff-Spudger anheben.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 9–11',
    },
    step_06_daughterboards: {
      phase: 'Module & Tochterplatinen',
      title: 'IR-Platine abkippen, WLAN wegklappen & Lautstärkeplatine lösen',
      instructions: [
        'Ausrichtung der IR-Platine rechts neben dem Spielkartenslot genau merken, dann gerade nach oben vom Stecksockel abkippen.',
        'WLAN-Modul links neben dem Spielkartenslot abhebeln und vorsichtig zur Seite klappen – das dünne grüne Antennen-Koaxkabel bleibt verbunden.',
        'Schmale Lautstärkeplatine ganz rechts neben dem Schiebepad mit Pinzette herausheben, ZIF-Klappe öffnen und Flexkabel lösen.',
      ],
      reassemblyNotes: [
        'WICHTIG: IR-Platine exakt in ursprünglicher Ausrichtung wieder aufstecken – verkehrt herum eingebaut startet der 3DS XL nicht!',
        'WLAN-Modul sauber einrasten und das grüne Koaxkabel knickfrei entlang der Oberkante verlegen.',
      ],
      tools: ['Kunststoff-Öffnungswerkzeug', 'Feine Pinzette', 'Spudger'],
      warnings: [
        'AUSRICHTUNGSWARNUNG: IR-Platine niemals verkehrt herum einbauen – die Konsole startet sonst nicht mehr.',
        'Grünes WLAN-Koaxkabel möglichst angesteckt lassen und Modul vorsichtig über die Oberkante weglegen.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 12–15',
    },
    step_07_corner_pieces: {
      phase: 'Module & Tochterplatinen',
      title: 'Schwarze Eckstücke unten links & rechts entnehmen',
      instructions: [
        'Die beiden gebogenen schwarzen Kunststoff-Eckstücke unten links und unten rechts mit Pinzette oder Fingern nach oben herausheben.',
        'Sicher auf der Magnetmatte ablegen – sie sind nicht verschraubt und fallen beim Kippen sofort heraus.',
      ],
      reassemblyNotes: [
        'Beide schwarzen Eckstücke vor dem Aufsetzen der Unterschale wieder in die unteren Ecken einlegen.',
      ],
      tools: ['Feine Pinzette'],
      warnings: [
        'Beide Eckstücke liegen lose über den Schraubdomen und gehen beim Umdrehen des Gehäuses leicht verloren.',
      ],
      sourceLabel: 'iFixit #25071 Schritt 16',
    },
    step_08_top_zif_ribbons: {
      phase: 'Mainboard-Flachbandkabel',
      title: 'Alle 5 oberen Mainboard-ZIF-Kabel lösen',
      instructions: [
        'Mit flachem Kunststoff-Spudger zuerst die zwei kleinen ZIF-Klappen öffnen: Pin #1 (P23 oben neben dem Kartenslot) und Pin #2 (P12 schmales 4-Pin-Touch-Digitizer-Kabel neben der Kopfhörerbuchse) – Kabel gerade herausziehen.',
        'Danach die zwei breiten WEISSEN ZIF-Klappen öffnen: Pin #3 (P7 oben rechts vertikal) und Pin #4 (P10 breites unteres LCD-Kabel an der rechten Unterkante) – Klappen strikt von der WEISSEN Seite her anheben.',
        'Zuletzt Pin #5 (P9 breites Kabel mit SCHWARZEM STREIFEN ganz oben rechts über dem Schiebepad): Klappe strikt von der SCHWARZEN Seite anheben und Kabel herausziehen.',
      ],
      reassemblyNotes: [
        'ZUSAMMENBAU-CHECK: Pin #5 (Kabel mit SCHWARZEM STREIFEN) bleibt beim Zusammenbau auf der OBEREN sichtbaren Seite des Mainboards.',
        'Jedes Flachbandkabel gerade bis zur weißen Markierung einschieben, bevor die Klappe sanft geschlossen wird.',
      ],
      tools: ['Spudger', 'Feine Pinzette'],
      warnings: [
        'EXTREM EMPFINDLICHE ZIF-KLAPPEN: Pins #3 & #4 von der WEISSEN Seite öffnen, Pin #5 (schwarzer Streifen) strikt von der SCHWARZEN Seite! Abgebrochene Klappen erfordern Mikrolöten.',
        'Kabel immer gerade in Einschubrichtung herausgleiten lassen – niemals knicken.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 17–19',
    },
    step_09_mb_screws: {
      phase: 'Mainboard-Ausbau',
      title: 'Zehn 3,0-mm-Mainboard-Schrauben entfernen',
      instructions: [
        'Alle zehn 3,0-mm-Schrauben mit Phillips #00 / JIS #00 entfernen: 4 oben links über dem SD-Käfig, 2 mittig an der Unterkante und 4 im 2×2-Raster unten rechts unter dem Schiebepad.',
        'Alle 10 cyanfarbenen Schraubenfelder (MB-01 bis MB-10) auf der Magnetmatte abhaken, bevor die Platine angehoben wird.',
      ],
      reassemblyNotes: [
        'Vor dem Festziehen der zehn 3,0-mm-Schrauben prüfen, dass kein Kabel eingeklemmt ist und das unterseitige Scharnierkabel verriegelt sitzt.',
      ],
      tools: ['Phillips #00 / JIS #00'],
      warnings: [
        'Prüfen, ob wirklich alle 10 goldenen Schraubringe leer sind – klemmt die Platine, besonders die 4er-Gruppen links und rechts kontrollieren.',
      ],
      sourceLabel: 'iFixit #25071 Schritt 20',
    },
    step_10_mb_flip_underside: {
      phase: 'Mainboard-Ausbau',
      title: 'Mainboard umklappen & unterseitiges Kabel lösen',
      instructions: [
        'Mainboard NICHT herausreißen – an der Unterseite oben rechts hängt noch ein breites Scharnier-Flachbandkabel!',
        'Platine gerade über die zwei Führungsstifte am Kartenslot anheben und behutsam Richtung Oberkante (-Z) hochklappen.',
        'Unterseitige ZIF-Klappe oben rechts mit dem flachen Spudger strikt von der WEISSEN Seite her aufklappen.',
        'Breites Flachbandkabel vorsichtig herausziehen und Hauptplatine ESD-sicher ablegen.',
      ],
      reassemblyNotes: [
        'Mainboard angewinkelt an der Oberkante halten, unterseitiges Kabel gerade einführen, WEISSE Klappe schließen und Platine sanft absenken.',
      ],
      tools: ['Spudger'],
      warnings: [
        'HÖCHSTES ABRISSRISIKO: Mainboard ist rechts oben auf der Unterseite verbunden – spannungsfrei klappen und strikt von der WEISSEN Seite entriegeln.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 21–22',
    },
    step_11_extract_lcd_assembly: {
      phase: 'Unteres LCD & Digitizer',
      title: 'Unteres LCD- & Digitizer-Modul aus dem Rahmen drücken',
      instructions: [
        'Scharnier vorsichtig etwas öffnen, sodass die Vorderseite des unteren Bildschirms zugänglich ist.',
        'Von vorn gleichmäßig gegen den Touchscreen drücken, bis sich die komplette LCD-+Digitizer-Einheit aus dem Rahmen löst.',
        'Display- und Touch-Flachbandkabel knickfrei durch die Gehäuseöffnung führen.',
        'Bei einem vormontierten LCD+Digitizer-Ersatzmodul hier die goldene Rückseiten-Isolierfolie prüfen und in den Zusammenbau wechseln.',
      ],
      reassemblyNotes: [
        'WICHTIG: Gold-bernsteinfarbene Isolierfolie samt schwarzer Schaumdichtung auf der Rückseite des neuen LCDs prüfen! Ohne sie entsteht ein Kurzschluss am Mainboard.',
        'Beide Flachbandkabel sauber durch den Rahmen fädeln, bevor das Display plan eingesetzt wird.',
      ],
      tools: ['Sauberes Mikrofasertuch'],
      warnings: [
        'ISOLATIONSPRÜFUNG: Das Ersatz-LCD MUSS rückseitig eine intakte Kapton-Isolierfolie samt Schaumdichtung tragen, sonst schaltet der 3DS XL beim Einschalten sofort ab.',
      ],
      sourceLabel: 'iFixit #25071 Schritt 23',
    },
    step_12_separate_digitizer: {
      phase: 'Unteres LCD & Digitizer',
      title: 'Touch-Digitizer vom unteren LCD-Rahmen trennen',
      instructions: [
        'Flache Spudger-Kante zuerst unten rechts zwischen Touch-Digitizer-Glas und gebürstetem Metallrahmen ansetzen und sanft anheben.',
        'An der oberen rechten Ecke und den beiden linken Ecken wiederholen, bis der schwache Randkleber nachgibt.',
        'Touch-Digitizer gerade nach oben abheben, schmales Flexkabel schützen und das neue LCD staubfrei reinigen.',
      ],
      reassemblyNotes: [
        'Schmales doppelseitiges Klebeband rund um den LCD-Rand anbringen, Staub vollständig entfernen und Digitizer plan aufdrücken.',
      ],
      tools: ['Spudger', 'Schmales Doppelklebeband (Zusammenbau)'],
      warnings: [
        'Spudger NICHT an den Kanten entlang durchziehen – sonst verklebt die Dichtung oder das Touch-Flexkabel wird zerschnitten. Nur an den vier Ecken sanft anheben.',
      ],
      sourceLabel: 'iFixit #25071 Schritte 24–26',
    },
    // Battery Guide #25068 steps
    bat_step_01_screws: {
      phase: 'Akkudeckel',
      title: 'Zwei unverlierbare 4,2-mm-Deckelschrauben lösen',
      instructions: [
        'Old Nintendo 3DS XL vollständig ausschalten und mit dem Scharnier nach oben face-down auf eine ESD-Matte legen.',
        'Die beiden 4,2-mm-Schrauben an der Oberkante des Akkudeckels mit JIS #00 oder Phillips #00 lösen.',
        'Aufhören zu drehen, sobald sie frei klicken – Sicherungsscheiben halten sie unverlierbar im Deckel.',
      ],
      reassemblyNotes: ['Beide 4,2-mm-Schrauben handfest anziehen, ohne die Kunststoffgewinde zu überdrehen.'],
      tools: ['JIS #00 / Phillips #00'],
      warnings: ['Die unverlierbaren Sicherungsscheiben im Deckel belassen – Schrauben nicht herausreißen.'],
      sourceLabel: 'iFixit #25068 Schritt 1',
    },
    bat_step_02_cover: {
      phase: 'Akkudeckel',
      title: 'Akkudeckel ausklipsen & abheben',
      instructions: [
        'Kunststoff-Öffnungswerkzeug an den oberen Ecken ansetzen und die Halteclips rundum vorsichtig lösen.',
        'Deckel mit den Fingern leicht angehoben halten, damit die Clips nicht wieder einrasten.',
        'Rückdeckel vollständig abnehmen, um den SPR-003 Akku freizulegen.',
      ],
      reassemblyNotes: ['Untere Kante zuerst einhängen und anschließend alle Clips rundum bündig eindrücken.'],
      tools: ['Kunststoff-Öffnungswerkzeug'],
      warnings: [],
      sourceLabel: 'iFixit #25068 Schritt 2',
    },
    bat_step_03_lift: {
      phase: 'Akkupack',
      title: 'SPR-003 Akku an der rechten Kerbe hochhebeln & tauschen',
      instructions: [
        'Kunststoff-Öffnungswerkzeug in die Hebelkerbe an der RECHTEN Kante des SPR-003 Akkus setzen.',
        'Akku nach oben kippen und sauber aus dem Fach entnehmen.',
        'Die drei Goldkontakte links auf Korrosion prüfen und den neuen SPR-003 Akku einsetzen.',
      ],
      reassemblyNotes: ['Die drei Goldkontakte links bündig an den Federpins ausrichten und Akku flach eindrücken.'],
      tools: ['Kunststoff-Öffnungswerkzeug'],
      warnings: ['Niemals mit Metallwerkzeugen hebeln oder einen aufgeblähten Li-Ion-Akku beschädigen.'],
      sourceLabel: 'iFixit #25068 Schritt 3',
    },
    // Circle Pad Guide #25074 unique steps
    cp_step_05_screws: {
      phase: 'Schiebepad-Einheit',
      title: 'Zwei 7,5-mm-Schiebepad-Schrauben entfernen',
      instructions: [
        'Konsole mit Spielkartenslot oben (-Z) ausrichten – das weiße Schiebepad sitzt rechts.',
        'Die beiden 7,5-mm-Phillips-#00-Schrauben oben links und unten rechts am Schiebepad entfernen.',
      ],
      reassemblyNotes: ['Nach dem Festziehen der beiden 7,5-mm-Schrauben prüfen, dass sich das Schiebepad in alle 360° leichtgängig bewegt.'],
      tools: ['Phillips #00 / JIS #00'],
      warnings: ['Diese beiden 7,5-mm-Schrauben sind die längsten im Gerät – unbedingt getrennt auf der Matte lagern.'],
      sourceLabel: 'iFixit #25074 Schritt 9',
    },
    cp_step_06_zif_washer: {
      phase: 'Schiebepad-Einheit',
      title: 'ZIF-Klappe öffnen, Schiebepad abheben & Gleitscheibe sichern',
      instructions: [
        'Schiebepad mit dem Kunststoffwerkzeug sanft anheben, ohne Zug auf das kurze Flexkabel auszuüben.',
        'ZIF-Verriegelung am Mainboard mit dem flachen Spudger hochklappen und das Flachbandkabel herausziehen.',
        'Die dünne lose Kunststoff-Gleitscheibe unter der Mechanik herausnehmen und beim neuen Pad wieder einsetzen.',
      ],
      reassemblyNotes: ['Schiebepad-Stift durch den Frontrahmen führen, Gleitscheibe plan auflegen, Kabel in den ZIF-Slot schieben und verriegeln.'],
      tools: ['Kunststoff-Öffnungswerkzeug', 'Spudger'],
      warnings: [
        'Die dünne Kunststoff-Gleitscheibe darf nicht verloren gehen – ohne sie kratzt das Pad am Gehäuse.',
        'Die winzige ZIF-Klappe nur mit einem Kunststoff-Spudger öffnen.',
      ],
      sourceLabel: 'iFixit #25074 Schritte 10–11',
    },
    // Shoulder Buttons Guide #145933 unique steps
    sh_step_05_bracket_screws: {
      phase: 'Schultertasten-Baugruppen',
      title: 'L- & R-Halterungsschrauben in der Unterschale entfernen',
      instructions: [
        'Abgenommene Unterschale mit der Innenseite nach oben auf die Werkbank legen.',
        'Die drei 2,8-mm-Phillips-#00-Schrauben der linken (und/oder rechten) Schultertasten-Halterung entfernen.',
        'Beim Lösen der letzten Schraube leicht einen Finger auf die Taste legen, damit die Torsionsfeder nicht wegspringt.',
      ],
      reassemblyNotes: ['Neues Schulter-Flexkabel sauber in den Führungskanal einlegen, bevor die drei 2,8-mm-Schrauben angezogen werden.'],
      tools: ['Phillips #00 / JIS #00', 'Feine Pinzette'],
      warnings: ['Jede Schultertaste enthält eine kleine Torsionsfeder und einen Metallstift, die leicht herausspringen.'],
      sourceLabel: 'iFixit #145933 Schritt 7',
    },
    sh_step_06_swap: {
      phase: 'Schultertasten-Baugruppen',
      title: 'Tastenkappe, Stift & Mikroschalter-Flexkabel tauschen',
      instructions: [
        'Metallstift aus dem Gelenk schieben und die Kunststoff-Schultertaste vorsichtig abheben.',
        'Position der Federbeinchen gegen Gehäusewand und Taste exakt merken.',
        'Defektes Mikroschalter-Flexkabel herausnehmen, neues Ersatzkabel auf die Passstifte setzen und Druckpunkt testen.',
      ],
      reassemblyNotes: ['Torsionsfeder korrekt auf dem Stift vorspannen, sauberen Rücklauf testen und L-/R-Stecker wieder auf dem Mainboard einrasten.'],
      tools: ['Spudger', 'Feine Pinzette'],
      warnings: ['Das dünne Schulter-Flexkabel beim Zuklappen der Unterschale nicht einklemmen oder knicken.'],
      sourceLabel: 'iFixit #145933 Schritte 8–9',
    },
    // Wi-Fi & IR Guide #25078 unique step
    wifi_ir_step_06: {
      phase: 'WLAN- & IR-Module',
      title: 'IR-Platine abkippen & WLAN-Modul inkl. Koaxstecker lösen',
      instructions: [
        'Ausrichtung der IR-Platine rechts neben dem Spielkartenslot markieren (optische Linsen zeigen zur Oberkante -Z) und gerade nach oben abhebeln.',
        'Kunststoffwerkzeug unter das WLAN-Modul links neben dem Spielkartenslot schieben und den rechten Platinenstecker lösen.',
        'Für einen WLAN-Tausch den winzigen goldenen U.FL-Koaxstecker mit einem Spudger gerade nach oben abhebeln – niemals am grünen Kabel ziehen.',
      ],
      reassemblyNotes: [
        'WICHTIG: IR-Platine exakt richtig herum einsetzen (Linsen nach -Z) – verkehrt herum startet der 3DS XL nicht.',
        'Goldenen U.FL-Koaxstecker plan aufdrücken, bis er spürbar klickt, danach WLAN-Modul fest auf das Mainboard drücken.',
      ],
      tools: ['Kunststoff-Öffnungswerkzeug', 'Spudger'],
      warnings: [
        'AUSRICHTUNGSWARNUNG: Ein falsch herum montiertes IR-Modul verhindert das Booten des Old 3DS XL.',
        'Ein lockeres WLAN-Modul führt beim 3DS XL sofort zu Blackscreen- oder „Ein Fehler ist aufgetreten“-Abstürzen.',
      ],
      sourceLabel: 'iFixit #25078 Schritt 12 & #25399 Schritt 13',
    },
    // Upper LCD Guide #25070 unique steps
    ul_step_11_bezel_screws: {
      phase: 'Oberer Bildschirmdeckel',
      title: '4 Display-Gummipads abziehen & 4,3-mm-Schrauben entfernen',
      instructions: [
        'Klappdeckel öffnen, sodass der obere 3D-Bildschirm sichtbar ist.',
        'Alle vier quadratischen Gummiabdeckungen in den Ecken des oberen Rahmens mit einer feinen Pinzette abheben.',
        'Die vier darunterliegenden 4,3-mm-Phillips-#00-Schrauben herausdrehen.',
      ],
      reassemblyNotes: ['Nach dem Festziehen der vier 4,3-mm-Schrauben alle Gummipads bündig wieder eindrücken.'],
      tools: ['Feine Pinzette', 'Phillips #00 / JIS #00'],
      warnings: ['Gummipads mit der Klebeseite nach oben ablegen, damit sie sauber wieder haften.'],
      sourceLabel: 'iFixit #25070 Schritte 23–24',
    },
    ul_step_12_slide_cover: {
      phase: 'Oberer Bildschirmdeckel',
      title: 'Äußere Oberschale ~2 mm abschieben & abnehmen',
      instructions: [
        'Scharnier schließen und Konsole umdrehen, sodass der äußere Deckel oben liegt.',
        'Daumen nahe dem Scharnier ansetzen und die Deckelschale ca. 2 mm nach unten vom Scharnier wegschieben, bis sie entriegelt.',
        'Gelösten Außendeckel nach oben abheben.',
      ],
      reassemblyNotes: ['Außendeckel ca. 2 mm unterhalb des Scharniers plan auflegen und nach oben einschieben, bis alle Clips einrasten.'],
      tools: ['Kunststoff-Öffnungswerkzeug'],
      warnings: ['Nur ca. 2 mm schieben – niemals direkt hochhebeln, sonst brechen die Kunststoffnasen ab.'],
      sourceLabel: 'iFixit #25070 Schritte 25–26',
    },
    ul_step_13_speakers_camera: {
      phase: 'Oberer Bildschirmdeckel',
      title: '3D-Regler, Stereolautsprecher & Kamera-Flex lösen',
      instructions: [
        'Kleine Schraube des 3D-Tiefenreglers rechts im oberen Deckel entfernen.',
        'Leicht verklebte Lautsprecher- und Kamera-Flachbandkabel vorsichtig von der Rückseite des oberen LCDs lösen.',
        'Die beiden kleinen schwarzen ZIF-Klappen oben links mit dem Spudger anheben und die schmalen Kabel herausziehen.',
      ],
      reassemblyNotes: ['Prüfen, dass die zwei kleinen Schaum-/Stoffrechtecke über den Lautsprecheröffnungen nicht herausgefallen sind.'],
      tools: ['Phillips #00 / JIS #00', 'Spudger', 'Feine Pinzette'],
      warnings: ['Lautsprecher- und Kamera-Flexkabel sind verklebt – langsam mit flachem Spudger lösen, um Risse zu vermeiden.'],
      sourceLabel: 'iFixit #25070 Schritte 27–28',
    },
    ul_step_14_extract_lcd: {
      phase: 'Oberer Bildschirmdeckel',
      title: 'Oberes 3D-LCD ausdrücken & Scharnierkabel ausfädeln',
      instructions: [
        'Scharnier leicht öffnen und das obere 3D-LCD behutsam mit den Fingern aus dem Innenrahmen drücken.',
        'Flachbandkabel vorsichtig durch das rechte Scharnier zurückfädeln (Ausbau der rechten Scharnierhülse erleichtert dies erheblich).',
        'Bei Bedarf die vordere Schutzscheibe ausschließlich mit Kunststoffwerkzeug oder Fingernagel auf das neue LCD übertragen.',
      ],
      reassemblyNotes: [
        'LCD-, Lautsprecher- und Kamerakabel sauber und straff zu einer Rolle formen, bevor sie durch das Scharnier geführt werden. Scharnierhülse bei letzter Raststufe vor ganz flach einsetzen.',
      ],
      tools: ['Spudger', 'Feine Pinzette', 'Sauberes Mikrofasertuch'],
      warnings: [
        'EMPFINDLICHSTER SCHRITT AM 3DS XL: Kabelrolle niemals mit Gewalt durch das Scharnier ziehen – schon eine winzige Kerbe zerstört Hintergrundbeleuchtung oder 3D-Bild.',
      ],
      sourceLabel: 'iFixit #25070 Schritt 29',
    },
    // Power / ABXY / Charging Port Guide #25069 unique step
    pwr_step_11_buttons: {
      phase: 'Fronttasten & Power-Schalter',
      title: 'Power-Gummikappe entnehmen & ABXY-Matten / Ladebuchse prüfen',
      instructions: [
        'Nach dem Abheben des Mainboards die graue Silikon-Gummikappe der Power-Taste unten links im Frontrahmen lokalisieren.',
        'Gummikappe mit feiner Pinzette abheben und den Kunststoff-Power-Taster herausziehen.',
        'ABXY- und Steuerkreuz-Silikonmatten herausnehmen, Carbonkontakte mit 99 % Isopropanol reinigen oder eingerissene Matten ersetzen.',
        'Bei ausgebautem Mainboard zusätzlich die Lötbeine und Kontakte der 2-Pin-Ladebuchse oben links auf Wackelkontakte prüfen.',
      ],
      reassemblyNotes: [
        'Alle Silikonmatten exakt plan über ihre Führungszapfen legen, bevor das Mainboard aufgesetzt wird – sonst klemmen Tasten.',
      ],
      tools: ['Feine Pinzette', '99 % Isopropanol & Wattestäbchen'],
      warnings: ['Power-Taster und Gummikappe zusammen aufbewahren – der Kunststofftaster passt nur in einer Ausrichtung.'],
      sourceLabel: 'iFixit #25069 Schritt 23',
    },
  },
};
