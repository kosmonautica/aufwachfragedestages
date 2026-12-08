/* Metakategorien und unscharfe Suche für die Aufwachfragen.
 *
 * Jede Kategorie besteht aus Synonymgruppen. Ein Begriff ist ein Wortanfang
 * (Präfix), z. B. "führ" trifft führen, Führung, Führungskraft. Endet ein
 * Begriff auf "!", muss das Wort genau so lauten (plus übliche Endungen wie
 * -e, -en, -er, -s), damit z. B. "mut!" nicht bei "Mutter" anschlägt.
 *
 * Die Suche erweitert jedes Suchwort um die Synonymgruppe, in die es fällt
 * ("führen" → Leader, Leadership, Chef, Management …), und toleriert kleine
 * Tippfehler über den Wortschatz aller Fragen (Levenshtein-Abstand 1–2).
 *
 * Die Auswahl der 20 Kategorien beruht auf einer Auswertung aller Fragen
 * (Häufigkeit der Begriffe, Abdeckung je Kategorie).
 */
const KAT = (() => {
    const KATEGORIEN = [
        { id: 'fuehrung', name: 'Leadership & Chef*innen', gruppen: [
            ['führ', 'leader', 'leadership', 'lead!', 'leading', 'servantlead', 'servant lead', 'chef', 'boss', 'vorgesetzt', 'manager', 'management', 'managen', 'hierarch', 'micromanag', 'mikromanag'],
        ] },
        { id: 'team', name: 'Team & Kolleg*innen', gruppen: [
            ['team', 'kolleg', 'colleague', 'zusammenarbeit', 'zusammen arbeit', 'collaborat', 'mitarbeit', 'employee'],
        ] },
        { id: 'agil', name: '#Agile & Scrum', gruppen: [
            ['agil', 'scrum', 'kanban', 'sprint', 'retro', 'retrospektiv', 'daily', 'okr', 'productowner', 'product owner', 'safe!', 'lean!', 'kaizen', 'coach', 'liberatingstructures', 'openspace', 'open space', 'barcamp'],
        ] },
        { id: 'arbeitsalltag', name: 'Meetings & #RemoteWork', gruppen: [
            ['meeting', 'besprechung', 'konferenz', 'workshop', 'termin', 'kalender', 'calendar', 'session'],
            ['homeoffice', 'home office', 'remote', 'hybrid', 'präsenz', 'videocall', 'videokonferenz', 'zoom!', 'büro', 'office'],
            ['e-mail', 'email', 'mail!', 'mails!', 'slack', 'chat!'],
        ] },
        { id: 'karriere', name: 'Job & Berufsleben', gruppen: [
            ['karriere', 'career', 'beruf', 'job', 'bewerb', 'gehalt', 'salary', 'arbeitgeber', 'employer', 'kündig', 'titel', 'title!', 'promotion', 'befördert', 'beförder'],
        ] },
        { id: 'organisation', name: '#Firmenkultur & #NewWork', gruppen: [
            ['unternehm', 'firma', 'firmen', 'company', 'companies', 'organisation', 'organization', 'konzern', 'startup', 'corporate'],
            ['kultur', 'culture', 'newwork', 'new work', 'culturehacking', 'betriebsrat', 'regeln', 'policy', 'silo', 'strategie', 'strategy', 'transformation', 'bürokrat', 'bureaucra', 'prozess', 'process'],
        ] },
        { id: 'lernen', name: 'Lernen & #Mentor', gruppen: [
            ['lern', 'learn', 'workingoutloud', 'wol!', 'wissen', 'knowledge', 'weiterbild', 'schule', 'studi', 'universit', 'ausbildung', 'training', 'mentor', 'lehrer', 'teacher'],
        ] },
        { id: 'buecher', name: '#Nervennahrung: Bücher & Podcasts', gruppen: [
            ['buch', 'bücher', 'book', 'lese', 'lies', 'gelesen', 'read!', 'reading', 'roman', 'autor'],
            ['podcast', 'ted!', 'ted-talk', 'tedtalk', 'nervennahrung', 'storytelling', 'storycubes', 'film', 'serie', 'movie', 'song', 'musik', 'music', 'lied', 'zitat', 'quote', 'talk!', 'talks!', 'vortrag', 'netflix', 'youtube'],
        ] },
        { id: 'fehler', name: 'Fehler & #Scheitern', gruppen: [
            ['fehler', 'scheiter', 'irrtum', 'irrtümer', 'lektion', 'lesson', 'fuckup', 'fuck-up', 'kulturschulden', 'technischeschulden', 'cargocult', 'cargo cult', 'versag', 'mistake', 'fail', 'misserfolg', 'falsch', 'wrong', 'schiefgeh', 'schief gegangen', 'vermassel', 'bereu', 'regret'],
        ] },
        { id: 'mut', name: '#Mut, #Angst & #Komfortzone', gruppen: [
            ['mut!', 'mutig', 'courage', 'brave', 'wagst', 'wagt!', 'gewagt', 'wage!', 'trau!', 'traust', 'getraut', 'herangetraut', 'komfortzone', 'comfortzone', 'comfort zone', 'risiko', 'risk'],
            ['angst', 'ängst', 'fear', 'afraid', 'furcht', 'fürcht', 'sorge', 'sorgen', 'wovor', 'unsicher', 'panik', 'scared'],
        ] },
        { id: 'glueck', name: 'Glück, Freude & Dankbarkeit', gruppen: [
            ['glück', 'hoffnung', 'hoffen', 'zufrieden', 'happy', 'happiness', 'freude', 'freust', 'freut', 'freuen', 'gefreut', 'spaß', 'spass', 'fun!', 'froh', 'lach', 'laugh', 'genieß', 'genies', 'enjoy', 'begeister', 'enthusias', 'dankbar', 'grateful', 'gratitude'],
        ] },
        { id: 'gefuehle', name: 'Gefühlslage', gruppen: [
            ['gefühl', 'fühl', 'emotion', 'feel', 'stimmung', 'mood', 'laune'],
            ['wut', 'wütend', 'ärger', 'ärgert', 'angry', 'traurig', 'trauer', 'sad!', 'hass', 'hate', 'neid', 'stolz', 'proud', 'scham', 'schäm', 'peinlich', 'einsam', 'lonely', 'enttäusch', 'frust', 'verletz', 'sarkasmus'],
        ] },
        { id: 'werte', name: '#Demut, #Respekt & #Vergebung', gruppen: [
            ['wert!', 'werte!', 'werten!', 'value', 'haltung', 'prinzip', 'principle', 'moral', 'ethi', 'gewissen'],
            ['demut', 'demüt', 'bescheiden', 'anstand', 'höflich', 'empathi', 'wertschätz', 'gerechtigkeit', 'humble', 'humility', 'respekt', 'respect', 'vertrau', 'trust', 'ehrlich', 'honest', 'integrität', 'integrity', 'fair', 'toleran', 'vergeb', 'verzeih', 'forgiv'],
        ] },
        { id: 'sinn', name: 'Das große Wofür', gruppen: [
            ['sinn!', 'sinnvoll', 'sinnhaft', 'purpose', 'meaning', 'berufung', 'calling', 'lebensziel', 'lebenswerk', 'vermächtnis', 'legacy', 'wofür', 'wozu', 'erfüll'],
            ['erfolg', 'success', 'ziel', 'goal', 'traum', 'träum', 'dream', 'wunsch', 'wünsch', 'wish', 'ambition'],
        ] },
        { id: 'beziehungen', name: 'Familie & Freund*innen', gruppen: [
            ['freund', 'friend', 'freundschaft', 'friendship'],
            ['familie', 'family', 'eltern', 'parent', 'mutter', 'vater', 'mother', 'father', 'mama', 'papa', 'kind', 'kinder', 'child', 'kids', 'tochter', 'sohn', 'geschwister', 'oma!', 'opa!', 'großeltern'],
            ['partner', 'liebe', 'lieb!', 'love', 'beziehung', 'relationship', 'ehe!', 'heirat', 'verliebt'],
        ] },
        { id: 'kommunikation', name: '#Feedback & Gespräche', gruppen: [
            ['feedback', 'kritik', 'critic', 'lob!', 'loben', 'gelobt', 'praise', 'kompliment', 'compliment'],
            ['kommunik', 'communicat', 'gespräch', 'conversation', 'zuhör', 'listen', 'dialog', 'diskussion', 'discuss', 'small talk', 'smalltalk', 'präsentation', 'presentation', 'sprache', 'language'],
            ['konflikt', 'conflict', 'streit', 'argument', 'meinung', 'opinion', 'widerspr', 'nein sag'],
        ] },
        { id: 'gewohnheiten', name: 'Rituale, Routinen & #Flow', gruppen: [
            ['gewohnheit', 'habit', 'routine', 'ritual', 'puffer', 'neujahrsvorsatz', 'vorsatz', 'vorsätze', 'sabbatical', 'alltag', 'morgen!', 'morgens', 'morning', 'abend', 'wochenende', 'weekend', 'feierabend'],
            ['zeit!', 'time!', 'pause', 'break!', 'urlaub', 'vacation', 'holiday', 'ferien', 'produktiv', 'productiv', 'prokrastin', 'procrastin', 'aufschieb', 'to-do', 'todo', 'fokus', 'focus', 'flow!'],
        ] },
        { id: 'gesundheit', name: 'Akku & Energievampire', gruppen: [
            ['gesund', 'health', 'krank', 'sick', 'sport', 'joggen', 'fitness', 'schlaf', 'sleep', 'müde', 'tired'],
            ['stress', 'burnout', 'burn-out', 'erschöpf', 'energie', 'energy', 'energievampir', 'entspann', 'relax', 'meditat', 'achtsam', 'mindful', 'resilien'],
            ['kaffee', 'coffee', 'tee!', 'essen!', 'food', 'frühstück', 'breakfast', 'kochen', 'cook'],
        ] },
        { id: 'zukunft', name: 'Wandel & #Innovation', gruppen: [
            ['zukunft', 'zukünft', 'future', 'morgen von', 'in zehn jahren', 'in 10 jahren', 'vision', 'utopi'],
            ['veränder', 'change', 'wandel', 'neuanfang', 'neu anfang', 'innovation', 'innovat', 'disrupt', 'experiment'],
        ] },
        { id: 'technik', name: '#SocialMedia & #Dreckstools', gruppen: [
            ['digital', 'technik', 'technolog', 'tech!', 'software', 'computer', 'internet', 'online', 'app!', 'apps!', 'smartphone', 'handy', 'ki!', 'künstliche intelligenz', 'ai!', 'chatgpt', 'roboter', 'robot', 'automatis', 'algorithm', 'daten', 'data'],
            ['social media', 'socialmedia', 'dreckstool', 'tool!', 'tools!', 'screenshot', 'wikipedia', 'twitter', 'linkedin', 'instagram', 'facebook', 'tiktok', 'mastodon', 'blog'],
        ] },
        { id: 'gesellschaft', name: 'Weltgeschehen & #Corona', gruppen: [
            ['gesellschaft', 'society', 'politik', 'politi', 'demokrat', 'democra', 'wahl!', 'wahlen', 'election', 'deutschland', 'germany', 'europa', 'trump', 'welt!', 'world'],
            ['corona', 'covid', 'pandemi', 'lockdown', 'socialdistancing', 'brexit', 'frieden', 'heimat', 'krise', 'crisis', 'krieg', 'klima', 'climate', 'umwelt', 'nachhaltig', 'sustainab'],
        ] },
        { id: 'gedankenspiele', name: 'Was wäre, wenn …?', gruppen: [
            ['superkraft', 'superpower', 'superheld', 'superhero', 'zauber', 'magic', 'magisch', 'fee!', 'zeitmaschine', 'time machine', 'zeitreise', 'insel', 'island', 'lotto', 'millionär', 'million'],
            ['stell dir vor', 'imagine', 'angenommen', 'gesetzt den fall', 'was wäre', 'what if', 'hättest du', 'wärst du', 'if you could'],
        ] },
        { id: 'erinnerung', name: 'Damals & Kindheit', gruppen: [
            ['erinner', 'remember', 'memory', 'memories', 'kindheit', 'childhood', 'jugend', 'früher', 'damals', 'jünger', 'younger', 'nostalg', 'vergangen', 'erstes mal', 'ersten mal', 'first time'],
        ] },
    ];

    // Umlaute falten, Länge bleibt gleich (wichtig für das Markieren der Treffer)
    const falten = s => s.toLowerCase().replace(/[äàáâ]/g, 'a').replace(/[öòóô]/g, 'o').replace(/[üùúû]/g, 'u').replace(/ß/g, 's').replace(/[éèê]/g, 'e');
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const ENDUNGEN = '(?:e|en|er|ern|es|s|n|st|t|te|ten|ung)?';

    // Begriff → Regex-Fragment (auf gefaltetem Text)
    function fragment(begriff) {
        const voll = begriff.endsWith('!');
        const b = esc(falten(voll ? begriff.slice(0, -1) : begriff)).replace(/ /g, '[\\s#-]*');
        return voll ? b + ENDUNGEN + '(?!\\p{L})' : b;
    }
    const regexAus = begriffe => new RegExp('(?<!\\p{L})(?:' + begriffe.map(fragment).join('|') + ')', 'giu');

    KATEGORIEN.forEach((k, i) => {
        // Gut unterscheidbare Farben: Farbton im Goldenen Winkel verteilt
        k.farbe = `hsl(${Math.round((i * 137.508 + 12) % 360)}, 72%, 52%)`;
        k.begriffe = k.gruppen.flat();
        k.regex = regexAus(k.begriffe);
    });
    const ALLE_GRUPPEN = KATEGORIEN.flatMap(k => k.gruppen);

    // Fragen den Kategorien zuordnen (mehrere möglich) und Wortschatz für die Tippfehler-Toleranz aufbauen
    let wortschatz = [], alleFragen = [];
    function zuordnen(fragen) {
        alleFragen = fragen;
        const ws = new Set();
        for (const f of fragen) {
            f.gefaltet = falten(f.text);
            f.kategorien = KATEGORIEN.filter(k => { k.regex.lastIndex = 0; return k.regex.test(f.gefaltet); }).map(k => k.id);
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
                    const bf = falten(b.replace('!', ''));
                    if (bf.includes(' ')) return false;
                    if (b.endsWith('!')) return st === bf || w === bf || stamm(bf) === st;
                    // Suchwort beginnt mit dem Begriff (führungskraft → führ) oder ist dessen gebeugte Form (kinder ↔ kind)
                    return (bf.length >= 3 && w.startsWith(bf)) || (st.length >= 4 && bf.startsWith(st) && bf.length - st.length <= 3);
                });
                if (treffer) g.forEach(b => { begriffe.add(b); auch.add(b.replace('!', '')); });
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

    return { KATEGORIEN, QUERBEET, kategorie, zuordnen, suche, kategorieFilter, top, falten };
})();
if (typeof module !== 'undefined') module.exports = KAT;
