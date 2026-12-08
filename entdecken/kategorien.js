/* Metakategorien und unscharfe Suche für die Aufwachfragen.
 *
 * Grundlage ist die gemeinsame Begriffs-Datenbank (konzepte.js): rund 120 Konzepte,
 * je Konzept alle Wörter, die dasselbe meinen. Jede der Kategorien setzt sich aus
 * Konzepten zusammen; eine Frage gehört zu einer Kategorie, wenn eines ihrer
 * Konzepte darin vorkommt.
 *
 * Die Suche erweitert jedes Suchwort um das Konzept, in das es fällt
 * ("führen" → Leader, Leadership, Chef, Management …), und toleriert kleine
 * Tippfehler über den Wortschatz aller Fragen (Levenshtein-Abstand 1–2).
 *
 * Namen und Auswahl der Kategorien beruhen auf einer Auswertung aller Fragen
 * (Häufigkeit, Abdeckung, eigene Tonalität und Hashtags).
 */
const KAT = (() => {
    const KDB = typeof KONZEPTE !== 'undefined' ? KONZEPTE : require('./konzepte.js');
    const { falten, regexAus } = KDB;

    const KATEGORIEN = [
        { id: 'fuehrung', name: 'Leadership & Chef*innen', konzepte: ['fuehrung', 'macht', 'entscheidung'] },
        { id: 'team', name: 'Team & Kolleg*innen', konzepte: ['team', 'kollegen', 'mitarbeitende', 'vertrauen'] },
        { id: 'agil', name: 'Agile & Scrum', konzepte: ['agil', 'agilcoach', 'experiment'] },
        { id: 'arbeitsalltag', name: 'Meetings & Remote Work', konzepte: ['meetings', 'remote', 'buero', 'netzwerk'] },
        { id: 'karriere', name: 'Job & Berufsleben', konzepte: ['job', 'karriere', 'arbeitgeber', 'talente'] },
        { id: 'organisation', name: 'Firmenkultur & New Work', konzepte: ['organisation', 'kultur', 'regeln', 'kunden', 'qualitaet'] },
        { id: 'lernen', name: 'Lernen & Mentor', konzepte: ['lernen', 'schule', 'neugier', 'fragenstellen', 'spielen'] },
        { id: 'buecher', name: 'Nervennahrung: Bücher & Podcasts', konzepte: ['buecher', 'medien', 'musik', 'geschichten'] },
        { id: 'fehler', name: 'Fehler & Scheitern', konzepte: ['fehler', 'scheitern', 'resilienz'] },
        { id: 'mut', name: 'Mut, Angst & Komfortzone', konzepte: ['mut', 'angst', 'komfortzone', 'risiko', 'unsicherheit'] },
        { id: 'glueck', name: 'Glück, Freude & Dankbarkeit', konzepte: ['glueck', 'dankbarkeit', 'humor', 'trost', 'genuss'] },
        { id: 'gefuehle', name: 'Gefühlslage', konzepte: ['gefuehle', 'wut', 'trauer', 'scham', 'neid', 'einsamkeit', 'intuition'] },
        { id: 'werte', name: 'Demut, Respekt & Vergebung', konzepte: ['werte', 'moral', 'respekt', 'toleranz', 'vergebung', 'ehrlichkeit', 'ego', 'empathie', 'verantwortung', 'freiheit', 'wahrheit'] },
        { id: 'sinn', name: 'Das große Wofür', konzepte: ['sinn', 'ziele', 'erfolg', 'leidenschaft', 'anspruch', 'glaube', 'tod', 'vergaenglichkeit'] },
        { id: 'beziehungen', name: 'Familie & Freund*innen', konzepte: ['beziehungen', 'freundschaft', 'familie', 'kinder', 'liebe', 'erziehung'] },
        { id: 'kommunikation', name: 'Feedback & Gespräche', konzepte: ['kommunikation', 'feedback', 'konflikt', 'meinung', 'sprache', 'wirkung'] },
        { id: 'gewohnheiten', name: 'Rituale, Routinen & Flow', konzepte: ['gewohnheiten', 'morgen', 'produktivitaet', 'flow', 'zeit', 'pause', 'balance', 'feiertage', 'rueckblick'] },
        { id: 'gesundheit', name: 'Akku & Energievampire', konzepte: ['gesundheit', 'energie', 'stress', 'leichtigkeit', 'schlaf', 'geduld', 'sport'] },
        { id: 'zukunft', name: 'Wandel & Innovation', konzepte: ['zukunft', 'veraenderung', 'innovation', 'kreativitaet'] },
        { id: 'technik', name: 'Social Media & Tool-Wahnsinn', konzepte: ['technik', 'socialmedia'] },
        { id: 'gesellschaft', name: 'Weltgeschehen', konzepte: ['gesellschaft', 'politik', 'krieg', 'corona', 'umwelt', 'geld', 'mobilitaet'] },
        { id: 'gedankenspiele', name: 'Was wäre, wenn …?', konzepte: ['gedankenspiel', 'entweder'] },
        { id: 'erinnerung', name: 'Damals & Kindheit', konzepte: ['erinnerung', 'kindheit'] },
    ];

    KATEGORIEN.forEach((k, i) => {
        // Gut unterscheidbare Farben: Farbton im Goldenen Winkel verteilt
        k.farbe = `hsl(${Math.round((i * 137.508 + 12) % 360)}, 72%, 52%)`;
        k.konzepte.forEach(id => { if (!KDB.konzept(id)) console.warn('Unbekanntes Konzept in Kategorie', k.id, id); });
        k.begriffe = k.konzepte.flatMap(id => KDB.konzept(id).b);
        k.regex = regexAus(k.begriffe);   // zum Markieren der Treffer
    });
    // Synonymgruppen für die Suche = die Konzepte der Begriffs-Datenbank
    const ALLE_GRUPPEN = KDB.liste.map(k => k.b);

    // Fragen Konzepten und Kategorien zuordnen (mehrere möglich) und Wortschatz für die Tippfehler-Toleranz aufbauen
    let wortschatz = [], alleFragen = [];
    function zuordnen(fragen) {
        alleFragen = fragen;
        const ws = new Set();
        for (const f of fragen) {
            f.gefaltet = falten(f.text);
            f.konzepte = KDB.erkennen(f.text);
            f.kategorien = KATEGORIEN.filter(k => k.konzepte.some(id => f.konzepte.includes(id))).map(k => k.id);
            for (const w of f.gefaltet.match(/\p{L}{4,}/gu) || []) ws.add(w);
        }
        KATEGORIEN.forEach(k => { k.anzahl = fragen.filter(f => f.kategorien.includes(k.id)).length; });
        wortschatz = [...ws];
        return fragen;
    }

    // Levenshtein-Abstand mit frühem Abbruch
    function abstand(a, b, max) {
        if (Math.abs(a.length - b.length) > max) return max + 1;
        let vor = Array.from({ length: b.length + 1 }, (_, i) => i);
        for (let i = 1; i <= a.length; i++) {
            const akt = [i]; let min = i;
            for (let j = 1; j <= b.length; j++) {
                akt[j] = Math.min(vor[j] + 1, akt[j - 1] + 1, vor[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
                if (akt[j] < min) min = akt[j];
            }
            if (min > max) return max + 1;
            vor = akt;
        }
        return vor[b.length];
    }

    // Grober Wortstamm: übliche deutsche/englische Endungen abschneiden
    function stamm(w) {
        for (const e of ['ungen', 'ung', 'ern', 'en', 'er', 'es', 'ing', 'st', 'e', 's', 'n', 't']) {
            if (w.length - e.length >= 4 && w.endsWith(e)) return w.slice(0, -e.length);
        }
        return w;
    }

    /* Suchanfrage auswerten. Liefert
     *  - passt(f): ob eine Frage alle Suchwörter (inkl. Synonyme/Tippfehler) enthält
     *  - regex: zum Markieren der Treffer im gefalteten Text
     *  - auch: zusätzlich gesuchte Begriffe (zur Anzeige) */
    function suche(eingabe) {
        const woerter = falten(eingabe).split(/[^\p{L}\d-]+/u).filter(w => w.length >= 2);
        if (!woerter.length) return null;
        const auch = new Set();

        // Suchwort + Synonymgruppen, in die es fällt
        function erweitern(w) {
            const st = stamm(w);
            const begriffe = new Set([w.length < 4 ? w + '!' : st]);
            if (w.length >= 3) for (const g of ALLE_GRUPPEN) {
                const treffer = g.some(b => {
                    const bf = falten(b.replace(/[!=]$/, ''));
                    if (bf.includes(' ')) return false;
                    if (/[!=]$/.test(b)) return st === bf || w === bf || stamm(bf) === st;
                    // Suchwort beginnt mit dem Begriff (führungskraft → führ) oder ist dessen gebeugte Form (kinder ↔ kind)
                    return (bf.length >= 3 && w.startsWith(bf)) || (st.length >= 4 && bf.startsWith(st) && bf.length - st.length <= 3);
                });
                if (treffer) g.forEach(b => { begriffe.add(b); if (!b.includes(' ')) auch.add(b.replace(/[!=]$/, '')); });
            }
            return begriffe;
        }
        const anzahlTreffer = r => alleFragen.reduce((n, f) => { r.lastIndex = 0; return n + (r.test(f.gefaltet) ? 1 : 0); }, 0);

        const muster = woerter.map(w => {
            const begriffe = erweitern(w);
            let r = regexAus([...begriffe]);
            // Kein Treffer? Dann Tippfehler annehmen und ähnliche Wörter aus dem Wortschatz nehmen
            if (w.length >= 4 && anzahlTreffer(r) === 0) {
                const max = w.length >= 8 ? 2 : 1;
                const kandidaten = [];
                for (const v of wortschatz) {
                    let d = abstand(w, v, max);
                    for (let l = w.length - 1; l <= w.length + 1 && d > max; l++) if (v.length > l) d = Math.min(d, abstand(w, v.slice(0, l), max));
                    if (d <= max) kandidaten.push([d, v]);
                }
                kandidaten.sort((a, b) => a[0] - b[0]).slice(0, 6).forEach(([, v]) => {
                    auch.add(v);
                    erweitern(v).forEach(b => begriffe.add(b));
                });
                r = regexAus([...begriffe]);
            }
            return r;
        });
        woerter.forEach(w => { auch.delete(w); auch.delete(stamm(w)); });
        return {
            passt: f => muster.every(r => { r.lastIndex = 0; return r.test(f.gefaltet); }),
            regex: new RegExp(muster.map(r => r.source).join('|'), 'giu'),
            auch: [...auch]
        };
    }

    // Filter für eine Kategorie (gleiche Schnittstelle wie suche())
    function kategorieFilter(id) {
        const k = KATEGORIEN.find(x => x.id === id);
        if (!k) return { passt: f => !f.kategorien.length, regex: null, auch: [] }; // Querbeet
        return { passt: f => f.kategorien.includes(id), regex: new RegExp(k.regex.source, 'giu'), auch: [] };
    }

    // Die n Kategorien mit den meisten Fragen (nach zuordnen() aufrufen)
    const top = n => [...KATEGORIEN].sort((a, b) => b.anzahl - a.anzahl).slice(0, n);

    const QUERBEET = { id: 'querbeet', name: 'Querbeet', farbe: 'hsl(220, 9%, 46%)' };
    const kategorie = id => KATEGORIEN.find(k => k.id === id) || QUERBEET;

    /* Rubriken-Leiste auf schmalen Bildschirmen einklappen: Die Leiste bricht um, aber nur die
     * ersten `sichtbar` Knöpfe sind zu sehen; der Rest erscheint per "+N weitere". Der aktive
     * Knopf bleibt immer sichtbar. Auf breiten Bildschirmen ist alles offen. */
    function einklappen(nav, sichtbar, breite = 700) {
        // Auf schmalen Bildschirmen steht zugeklappt nur noch ein Knopf „Kategorien ▾“ da
        // (plus die gerade gewählte Kategorie), damit oben mehr Platz für die Fragen bleibt.
        // `sichtbar` gilt nur noch für mittlere Breiten oberhalb von 520px.
        if (!document.getElementById('einklappen-stil')) {
            const st = document.createElement('style'); st.id = 'einklappen-stil';
            st.textContent = `.rubrik-mehr { display: none !important; }
                @media (max-width: ${breite}px) {
                    .rubriken-zu .rubrik-weg:not(.aktiv) { display: none !important; }
                    .rubrik-mehr { display: inline-flex !important; align-items: center; gap: 5px; font-weight: 700 !important; }
                    .rubrik-mehr .rubrik-mehr-lang { display: none; }
                }
                @media (max-width: 520px) {
                    .rubriken-zu > button:not(.rubrik-mehr):not(.aktiv),
                    .rubriken-zu > button.aktiv[data-alle], .rubriken-zu > button.aktiv[data-id=""] { display: none !important; }
                    .rubrik-mehr .rubrik-mehr-lang { display: inline; }
                    .rubrik-mehr .rubrik-mehr-kurz { display: none; }
                }`;
            document.head.appendChild(st);
        }
        const knoepfe = [...nav.querySelectorAll('button')];
        knoepfe.slice(sichtbar).forEach(b => b.classList.add('rubrik-weg'));
        const mehr = document.createElement('button');
        mehr.type = 'button'; mehr.className = 'rubrik-mehr';
        mehr.setAttribute('aria-expanded', 'false');
        const weitere = knoepfe.length - sichtbar;
        const beschriften = () => {
            const zu = nav.classList.contains('rubriken-zu');
            mehr.setAttribute('aria-expanded', String(!zu));
            mehr.innerHTML = zu
                ? `<span class="rubrik-mehr-kurz">+${weitere} weitere ▾</span><span class="rubrik-mehr-lang">Kategorien ▾</span>`
                : 'weniger ▴';
        };
        mehr.addEventListener('click', e => { e.stopPropagation(); nav.classList.toggle('rubriken-zu'); beschriften(); });
        // Nach der Wahl einer Kategorie klappt die Liste wieder zu
        nav.addEventListener('click', e => {
            const b = e.target.closest('button');
            if (!b || b === mehr || nav.classList.contains('rubriken-zu')) return;
            nav.classList.add('rubriken-zu'); beschriften();
        });
        nav.classList.add('rubriken-zu'); beschriften();
        nav.appendChild(mehr);
    }

    /* "auch gesucht: …" mit allen zusätzlich gesuchten Begriffen. Auf schmalen Bildschirmen
     * stehen zuerst nur die ersten `zuerst` Begriffe da, der Rest per "+N" (Tooltip zeigt alle). */
    function auchGesucht(auch, zuerst = 8, breite = 700) {
        if (!document.getElementById('auch-stil')) {
            const st = document.createElement('style'); st.id = 'auch-stil';
            st.textContent = `.auch-gesucht { white-space: normal; overflow-wrap: anywhere; }
                .auch-gesucht .auch-mehr { display: none; font: inherit; font-weight: 700; color: inherit; background: none; border: 1px dashed currentColor; border-radius: 999px; padding: 0 7px; margin-left: 4px; cursor: pointer; }
                @media (max-width: ${breite}px) {
                    .auch-gesucht:not(.offen) .auch-rest { display: none; }
                    .auch-gesucht .auch-mehr { display: inline; }
                }`;
            document.head.appendChild(st);
        }
        const el = document.createElement('span'); el.className = 'auch-gesucht';
        if (!auch.length) return el;
        el.title = 'Auch gesucht: ' + auch.join(', ');
        el.append('auch gesucht: ' + auch.slice(0, zuerst).join(', '));
        if (auch.length > zuerst) {
            const rest = document.createElement('span'); rest.className = 'auch-rest';
            rest.textContent = ', ' + auch.slice(zuerst).join(', ');
            const mehr = document.createElement('button'); mehr.type = 'button'; mehr.className = 'auch-mehr';
            const beschriften = () => { mehr.textContent = el.classList.contains('offen') ? 'weniger' : `+${auch.length - zuerst}`; };
            mehr.addEventListener('click', e => { e.stopPropagation(); el.classList.toggle('offen'); beschriften(); });
            beschriften();
            el.append(rest, mehr);
        }
        return el;
    }

    return { KATEGORIEN, QUERBEET, kategorie, zuordnen, suche, kategorieFilter, top, falten, einklappen, auchGesucht };
})();
if (typeof module !== 'undefined') module.exports = KAT;
