// Gemeinsame Datenschicht für die drei Visualisierungs-Prototypen.
// Lädt die Aufwachfragen live aus dem GitHub-README und bereitet sie auf.
const AWF = (() => {
    const GITHUB_URL = 'https://raw.githubusercontent.com/kosmonautica/Aufwachfrage/main/README.md';

    // Themen werden automatisch über Stichwort-Anfänge zugeordnet (eine Frage kann mehrere haben).
    const THEMEN = [
        { id: 'arbeit', name: 'Arbeit & Führung', farbe: '#ff5a36',
          woerter: 'job arbeit firma firmen chef führung führungskr führen team organisation meeting büro kolleg kunde homeoffice hybridwork agil scrum projekt beruf karriere unternehm manager management work boss leader company mitarbeit feierabend leistung produktiv remote office bewerb gehalt innovation zusammenarbeit konferenz präsentation e-mail email hierarch kanban retro workshop coach berater consult micromanag business vertrieb' },
        { id: 'gefuehle', name: 'Gefühle', farbe: '#ff3d8b',
          woerter: 'gefühl angst ängst wut wütend traurig trauer freude freust freut emotion stress ärger neid scham schäm feel fear happy liebe gänsehaut euphor glück einsam sorge nervös gelassen zufrieden verletzlich lach lächeln grinsen weinen langeweile langweil enttäusch stolz mut feig frust hoffnung dankbar schwelg ekel peinlich hass ruhe fomo nerv vanity soul seele' },
        { id: 'wachstum', name: 'Lernen & Wachsen', farbe: '#16b88a',
          woerter: 'lern wachs gewohnheit stärke schwäche ziel veränder entwickl ritual superpower learn grow habit change fehler scheiter erfolg verbesser vorsatz vorsätze motivation disziplin talent resilien selbst aufgeben aufgegeben unlearn entlern reflex reflekt mindset potenzial ausprobier prokrastin opinion meinung' },
        { id: 'miteinander', name: 'Miteinander', farbe: '#2f7bff',
          woerter: 'freund familie kind eltern partner menschen mensch gesellschaft vertrau respekt hilfe helf gespräch other people friend nachbar beziehung anderen fremd streit konflikt feedback zuhör kommunik social community wertschätz lob kritik vergeb forgiv linkedin influencer' },
        { id: 'zeit', name: 'Zeit & Erinnerung', farbe: '#ffb020',
          woerter: 'erinner früher kindheit zukunft vergangen pubertät remember future weihnacht urlaub sommer winter frühling herbst wochenende alter jugend ostern silvester pause schlaf jahresw neujahr nostalg damals gestern foto younger jünger' },
        { id: 'sinn', name: 'Sinn & Werte', farbe: '#8b5cf6',
          woerter: 'sinn wert glaub leben welt menschheit demut wichtig bedeut purpose meaning value life wahrheit freiheit gerecht moral ethik religion tod sterben universum verantwort natur politi demokratie klima climate macht ideal' },
        { id: 'fantasie', name: 'Was wäre wenn', farbe: '#00b8d9',
          woerter: 'wäre wären würdest hättest könntest dürftest superheld zirkus tier film buch bücher musik song lied farbe essen lieblings magazin glückskeks zauber märchen spiel kunst traum träum fantasie erfind roboter' }
    ];
    const QUERBEET = { id: 'querbeet', name: 'Querbeet', farbe: '#6b7280' };

    // Reguläre Ausdrücke vorbereiten: Treffer nur am Wortanfang (Unicode-fähig wegen Umlauten)
    THEMEN.forEach(t => {
        t.regex = new RegExp('(?<![\\p{L}])(' + t.woerter.split(' ').join('|') + ')', 'iu');
    });

    function parseThreadLink(column) {
        if (!column) return null;
        const match = column.match(/\[([^\]]*)\]\(\s*([^)\s]+)\s*\)/);
        if (!match) return null;
        const url = match[2].replace(/^h+ttp/i, 'http');
        if (!/^https?:\/\//i.test(url)) return null;
        const isLinkedIn = /linkedin|lnkd\.in/i.test(url) || /linkedin/i.test(match[1]);
        return { url, label: isLinkedIn ? 'LinkedIn' : 'Twitter' };
    }

    // Markdown-Tabelle parsen: | Datum | Aufwachfrage | Thread |
    function parse(markdown) {
        const fragen = [];
        for (const line of markdown.split('\n')) {
            const m = line.trim().match(/^\|\s*(\d{2})\.(\d{2})\.(\d{4})\s*\|(.*)\|\s*$/);
            if (!m) continue;
            const spalten = m[4].split('|').map(s => s.trim());
            const roh = spalten[0];
            if (!roh) continue;
            const frage = roh.replace(/\s*<br\s*\/?>\s*/gi, '\n');
            // Hashtag-Präfix nur optisch abtrennen, der Wortlaut bleibt unverändert
            const pm = frage.match(/^(#Aufwachfrage|#WakeUpQuestion)\s*:?\s*/i);
            const tag = +m[1], monat = +m[2], jahr = +m[3];
            fragen.push({
                datum: `${m[1]}.${m[2]}.${m[3]}`,
                tag, monat, jahr,
                zeit: new Date(jahr, monat - 1, tag).getTime(),
                frage,
                praefix: pm ? frage.slice(0, pm[0].length).trim() : '',
                text: pm ? frage.slice(pm[0].length) : frage,
                thread: parseThreadLink(spalten[1])
            });
        }
        fragen.sort((a, b) => a.zeit - b.zeit);
        fragen.forEach((f, i) => {
            f.nr = i;
            f.themen = THEMEN.filter(t => t.regex.test(f.text)).map(t => t.id);
            if (!f.themen.length) f.themen = [QUERBEET.id];
        });
        return fragen;
    }

    async function laden() {
        const res = await fetch(GITHUB_URL);
        if (!res.ok) throw new Error('GitHub nicht erreichbar');
        const fragen = parse(await res.text());
        if (!fragen.length) throw new Error('Keine Fragen gefunden');
        return fragen;
    }

    // Farbverlauf über die Jahre: Cyan (alt) → Blau → Violett → Magenta → Amber (neu)
    function jahresFarbe(jahr, minJahr, maxJahr) {
        const t = maxJahr === minJahr ? 1 : (jahr - minJahr) / (maxJahr - minJahr);
        const h = (190 + t * 210) % 360;
        return `hsl(${h.toFixed(0)}, 95%, ${(62 + 6 * Math.sin(t * Math.PI)).toFixed(0)}%)`;
    }

    const zufall = arr => arr[Math.floor(Math.random() * arr.length)];
    const zahl = n => n.toLocaleString('de-DE');
    const thema = id => THEMEN.find(t => t.id === id) || QUERBEET;

    // Zähler hochlaufen lassen
    function hochzaehlen(el, ziel, dauer = 1600) {
        const start = performance.now();
        const schritt = jetzt => {
            const p = Math.min((jetzt - start) / dauer, 1);
            el.textContent = zahl(Math.round(ziel * (1 - Math.pow(1 - p, 3))));
            if (p < 1) requestAnimationFrame(schritt);
        };
        requestAnimationFrame(schritt);
    }

    const wenigBewegung = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    return { laden, parse, THEMEN, QUERBEET, thema, jahresFarbe, zufall, zahl, hochzaehlen, wenigBewegung };
})();
