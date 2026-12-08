// Gemeinsame Datenschicht aller Ansichten (Kosmos, Archiv, Express, Netz, Gedankenblasen).
// Lädt die Aufwachfragen live aus dem GitHub-README und bereitet sie auf.
const AWF = (() => {
    const GITHUB_URL = 'https://raw.githubusercontent.com/kosmonautica/Aufwachfrage/main/README.md';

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
        fragen.forEach((f, i) => { f.nr = i; });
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

    return { laden, parse, jahresFarbe, zufall, zahl, hochzaehlen, wenigBewegung };
})();
