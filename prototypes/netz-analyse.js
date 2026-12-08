// Textanalyse für den Fragen-Graphen – komplett im Browser, ohne LLM.
//
// Vorgehen:
// 1. Jede Frage wird in Wörter zerlegt (Hashtags wie #HomeOffice werden in "home office" aufgespalten),
//    Füllwörter (Stoppwörter) fliegen raus, Umlaute werden vereinheitlicht und Wortendungen grob
//    abgeschnitten ("Ängste", "Angst" → "angst").
// 2. Ein kleines Begriffs-Wörterbuch fasst Synonyme und englische Wörter zusammen (boss/chef → "chef").
// 3. TF-IDF gewichtet seltene, aussagekräftige Wörter stärker als häufige.
// 4. Kosinus-Ähnlichkeit: Jede Frage wird mit ihren ähnlichsten Fragen verbunden (k nächste Nachbarn).
// 5. Label Propagation findet Gruppen (Cluster) im Netz; benannt werden sie nach ihren prägendsten Wörtern.
const NetzAnalyse = (() => {
    const STOPP = new Set(`
        aber alle allem allen aller alles als also am an ander andere anderem anderen anderer anderes anders auch auf aus bei beim bin bis bist bisschen bzw da dabei dadurch dafür dagegen daher dahin damals damit dann dar daran darauf daraus darf darfst darin darum darunter das dass dazu dein deine deinem deinen deiner deines dem den denen denn denkst der deren des dessen deswegen dich die dies diese diesem diesen dieser dieses dir doch dort du durch eher ein eine einem einen einer eines einfach einige einmal er es etwa etwas euch euer eure eurem euren eurer fragen frage für gab gar gehst geht gemacht genau gerade gern gerne gestern gibt gut habe haben hast hat hatte hattest heute hier hin hinter ich ihm ihn ihnen ihr ihre im immer in ins ist ja je jede jedem jeden jeder jedes jemand jemanden jetzt kann kannst kein keine keinem keinen keiner könnte könntest machen machst macht mag magst mal man manche manchmal mehr mein meine meinem meinen meiner meines mich mir mit möchte möchtest muss musst müsste nach nicht nichts noch nun nur ob oder ohne sehr sei seid sein seine seinem seinen seiner selber selbst sich sie sind so solche soll sollen sollte solltest sondern sonst statt über um und uns unser unsere unter viel viele vielleicht vom von vor wann war waren warst warum was weil welche welchem welchen welcher welches wem wen wenn wer werden wie wieder wieso will willst wir wird wirst wo wobei wodurch wofür woher wohin womit woran worauf woraus worin worüber wovon wozu würde würden würdest zu zum zur zwischen
        aufwachfrage aufwachfragen wakeupquestion danke inspiriert cc via https http www co amp bzw ca usw dh zb eigentlich typischen typische typisch dabei überhaupt wirklich ganz eben schon tun tust tut sagen sagst sag heutigen heute morgen lassen lässt gibst geben findest finden kommt kommst wäre wärst hättest hätte könnte bist sei gehen sein ersten erste letzte letzten zuletzt zuerst meisten besten mehrere neue neuen
        obwohl passieren passiert passiere oft öfter liebsten liebst merkst merken erkennst erkennen hältst halten kennst kennen siehst sehen fühlst denkst glaubst weißt wissen möchtest brauchst brauchen bekommst bekommen erlebt erlebst wünschst wünschen hilft helfen nutzt nutzen gehört hörst fällt fällt fallen dinge ding sache sachen art weise welt mensch leute warum wichtigsten wichtig letztes letzter letzte drei zwei fünf zehn prozent eher lieber besser schlecht schlechter wenig weniger viel mehr genug wohl mindestens momentan aktuell bisher bereits gerade stellen stellst bringt bringen hälst gehts gibts sind sagt wirkt wirken bedeutet bedeuten meisten häufig häufiger typischerweise üblicherweise grund gründe beispiel situation situationen moment momente tag tage woche jahr jahren jahre zeit
        a about after all am an and any are as at be been being but by can could did do does doing for from had has have how i if in into is it its just me more most my no not of on one or our out over so some than that the their them then there these they this to too up us was we were what when where which who whom why will with would you your yours yourself
    `.trim().split(/\s+/));

    // Synonyme und englische Begriffe auf einen deutschen Kernbegriff abbilden (nach Stammbildung)
    const BEGRIFFE = {
        boss: 'chef', chefin: 'chef', fuhrungskraft: 'chef', vorgesetzt: 'chef', manag: 'chef', leader: 'fuhrung', leadership: 'fuhrung', fuhr: 'fuhrung',
        job: 'arbeit', work: 'arbeit', arbeits: 'arbeit', beruf: 'arbeit', beruflich: 'arbeit', firma: 'organisation', unternehm: 'organisation', company: 'organisation', organization: 'organisation',
        fear: 'angst', angstlich: 'angst', furcht: 'angst', courag: 'mut', mutig: 'mut', brav: 'mut',
        happy: 'gluck', happi: 'gluck', glucklich: 'gluck', freud: 'gluck', joy: 'gluck',
        learn: 'lern', lernt: 'lern', gelernt: 'lern', team: 'team', kolleg: 'kolleg', colleagu: 'kolleg',
        friend: 'freund', freundschaft: 'freund', famili: 'famili', family: 'famili', child: 'kind', kinder: 'kind', kindheit: 'kind', children: 'kind',
        mistak: 'fehl', fehler: 'fehl', fail: 'scheit', failur: 'scheit', success: 'erfolg', erfolgreich: 'erfolg',
        tim: 'zeit', futur: 'zukunft', past: 'vergang', chang: 'veränder', verander: 'veränder',
        meet: 'meeting', meetings: 'meeting', emotion: 'gefuhl', feel: 'gefuhl', feeling: 'gefuhl', gefuhlt: 'gefuhl',
        lieb: 'lieb', lov: 'lieb', trust: 'vertrau', vertraut: 'vertrau', stress: 'stress', gestresst: 'stress',
        habit: 'gewohnheit', gewohnt: 'gewohnheit', book: 'buch', bucher: 'buch', music: 'musik', song: 'musik', lied: 'musik',
        homeoffic: 'homeoffic', remot: 'homeoffic', pandemi: 'corona', covid: 'corona', lockdown: 'corona',
        ag: 'agil', agil: 'agil', agility: 'agil', scrum: 'agil',
        sinn: 'sinn', sinnvoll: 'sinn', purpos: 'sinn', meaning: 'sinn', wert: 'wert', valu: 'wert'
    };

    // Schöne Anzeigeformen für zusammengeführte Kernbegriffe (die Stämme selbst sind keine echten Wörter)
    const ANZEIGE = {
        chef: 'Chef', fuhrung: 'Führung', organisation: 'Organisation', arbeit: 'Arbeit', angst: 'Angst', mut: 'Mut',
        gluck: 'Glück', gefuhl: 'Gefühle', homeoffic: 'Homeoffice', corona: 'Pandemie', agil: 'Agilität', kind: 'Kinder',
        famili: 'Familie', freund: 'Freunde', fehl: 'Fehler', scheit: 'Scheitern', erfolg: 'Erfolg', 'veränder': 'Veränderung',
        lern: 'Lernen', sinn: 'Sinn', wert: 'Werte', musik: 'Musik', buch: 'Bücher', vertrau: 'Vertrauen', meeting: 'Meetings',
        gewohnheit: 'Gewohnheiten', zukunft: 'Zukunft', vergang: 'Vergangenheit', stress: 'Stress', lieb: 'Liebe',
        kolleg: 'Kollegen', team: 'Team', zeit: 'Zeit'
    };
    // Wörter, die als Gruppenname nichts taugen (auch wenn sie in einer Gruppe häufig sind)
    const NAMEN_STOPP = new Set('thing things last day days question questions awake wake make way time year week good best new great really people person something anything everything frag aufwachfrag barelyawakequestion wakeupquestion hashtag tweet twitter linkedin link links post voll eins top egal gut gute neu wort satz statement antwort geworden heimlich funktioniert hinsicht fall definition begriff unterschied gelegenheit verteilung umgang tipp ende wochen woche thema situation prozent art weise frage fragen'.split(' '));

    // Umlaute vereinheitlichen, Endungen grob kappen (vereinfachter deutscher Stemmer)
    function stamm(w) {
        w = w.replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');
        if (w.length > 5) w = w.replace(/(ungen|heiten|keiten|innen|ern|en|er|es|em|st|ing|ed|ly|s|e|n)$/, '');
        else if (w.length > 4) w = w.replace(/(en|er|es|e|s|n)$/, '');
        return BEGRIFFE[w] || w;
    }

    // Liefert Wörter mit Hinweisen: Hashtag? Großgeschrieben (im Deutschen meist ein Substantiv)?
    function woerter(text) {
        const sauber = text
            .replace(/^#(Aufwachfrage|WakeUpQuestion):?/i, '')
            .replace(/https?:\/\/\S+/g, ' ')
            .replace(/@\w+/g, ' ')
            .replace(/(danke für die frage an|inspiriert durch|inspired by|cc ).*$/gim, ' ');
        const liste = [];
        // Hashtags in Wörter zerlegen: #HomeOffice → Home Office
        const teile = sauber.split(/(#[\p{L}\d_-]+)/u);
        teile.forEach(teil => {
            const istTag = teil.startsWith('#');
            const text2 = istTag ? teil.slice(1).replace(/([a-zäöüß])([A-ZÄÖÜ])/g, '$1 $2') : teil;
            // zusammengesetzte Hashtags (#HomeOffice) zusätzlich als Ganzes behalten
            if (istTag && /\s/.test(text2) && /^[\p{L}]+$/u.test(teil.slice(1))) {
                liste.push({ w: teil.slice(1).toLowerCase(), tag: true, gross: true, original: teil.slice(1) });
            }
            const re = /[\p{L}]+/gu;
            let m, erstes = true;
            while ((m = re.exec(text2))) {
                const w = m[0];
                // Satzanfang auch nach Zeilenumbruch, Klammer, Anführungszeichen oder Gedankenstrich
                const satzanfang = erstes || /(^|[.?!:\n(„“"'–-])\s*$/.test(text2.slice(0, m.index));
                // Teilstück eines zerlegten Hashtags (#HomeOffice → "Home", "Office")?
                const teilstueck = istTag && /\s/.test(text2);
                liste.push({ w: w.toLowerCase(), tag: istTag && !teilstueck, teilstueck, gross: !satzanfang && /^\p{Lu}/u.test(w), original: w });
                erstes = false;
            }
        });
        return liste;
    }

    // Louvain-Community-Erkennung (mehrstufig). Liefert für jeden Knoten eine Gruppen-Nummer.
    function louvain(n, kanten, gamma) {
        let knoten = n;
        let liste = kanten.map(e => [e.a, e.b, e.w]);
        let zuordnung = Array.from({ length: n }, (_, i) => i); // Originalknoten → aktueller Superknoten
        let seed = 11;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let stufe = 0; stufe < 10; stufe++) {
            const nb = Array.from({ length: knoten }, () => new Map());
            const grad = new Float64Array(knoten);
            let m2 = 0;
            for (const [a, b, w] of liste) {
                if (a === b) { grad[a] += 2 * w; m2 += 2 * w; nb[a].set(a, (nb[a].get(a) || 0) + 2 * w); continue; }
                nb[a].set(b, (nb[a].get(b) || 0) + w); nb[b].set(a, (nb[b].get(a) || 0) + w);
                grad[a] += w; grad[b] += w; m2 += 2 * w;
            }
            if (!m2) break;
            const gem = Array.from({ length: knoten }, (_, i) => i);
            const summe = Float64Array.from(grad);
            let bewegt = true, irgendwas = false, runden = 0;
            const order = Array.from({ length: knoten }, (_, i) => i);
            while (bewegt && runden++ < 20) {
                bewegt = false;
                for (let i = knoten - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
                for (const i of order) {
                    const alt = gem[i];
                    const gewichte = new Map();
                    for (const [j, w] of nb[i]) if (j !== i) gewichte.set(gem[j], (gewichte.get(gem[j]) || 0) + w);
                    summe[alt] -= grad[i];
                    let best = alt, bestGewinn = (gewichte.get(alt) || 0) - gamma * summe[alt] * grad[i] / m2;
                    for (const [c, w] of gewichte) {
                        const gewinn = w - gamma * summe[c] * grad[i] / m2;
                        if (gewinn > bestGewinn + 1e-12) { bestGewinn = gewinn; best = c; }
                    }
                    summe[best] += grad[i];
                    if (best !== alt) { gem[i] = best; bewegt = true; irgendwas = true; }
                }
            }
            if (!irgendwas) break;
            // Gruppen zu Superknoten zusammenfassen
            const neu = {}; let z = 0;
            gem.forEach(c => { if (!(c in neu)) neu[c] = z++; });
            zuordnung = zuordnung.map(k => neu[gem[k]]);
            const agg = new Map();
            for (const [a, b, w] of liste) {
                const x = neu[gem[a]], y = neu[gem[b]];
                const key = x < y ? x + ',' + y : y + ',' + x;
                agg.set(key, (agg.get(key) || 0) + w);
            }
            liste = [...agg].map(([k, w]) => { const [x, y] = k.split(',').map(Number); return [x, y, w]; });
            knoten = z;
        }
        return zuordnung;
    }

    function analysieren(fragen, optionen = {}) {
        const k = optionen.nachbarn || 4;
        const minAehnlichkeit = optionen.minAehnlichkeit || 0.1;
        const n = fragen.length;

        // 1.–2. Wörter → Stämme, häufigste Originalform je Stamm merken (für lesbare Namen)
        const formen = {}, substantiv = {}, gesamt = {}, teilstuecke = {};
        const docs = fragen.map(f => {
            const tf = {};
            for (const { w, tag, gross, original, teilstueck: stueck } of woerter(f.text)) {
                if (w.length < 3 || STOPP.has(w)) continue;
                const s = stamm(w);
                if (s.length < 3 || STOPP.has(s)) continue;
                // Hashtags und Substantive tragen das Thema – sie zählen mehr als Verben/Adjektive
                tf[s] = (tf[s] || 0) + (tag ? 2 : stueck ? 1.2 : gross ? 1.6 : 0.7);
                if (stueck) teilstuecke[s] = (teilstuecke[s] || 0) + 1;
                // Originalschreibweise merken – großgeschriebene Formen (Substantive) zählen doppelt
                (formen[s] = formen[s] || {})[original] = (formen[s][original] || 0) + (gross || tag ? 2 : 1);
                gesamt[s] = (gesamt[s] || 0) + 1;
                if (gross || tag) substantiv[s] = (substantiv[s] || 0) + 1;
            }
            return tf;
        });

        // 3. Dokumenthäufigkeit und IDF; zu seltene und zu häufige Stämme ignorieren
        const df = {};
        docs.forEach(d => Object.keys(d).forEach(s => df[s] = (df[s] || 0) + 1));
        const maxDf = n * 0.06;
        const vektoren = docs.map(d => {
            const v = {};
            let norm = 0;
            for (const s in d) {
                if (df[s] < 2 || df[s] > maxDf) continue;
                const w = Math.sqrt(d[s]) * Math.log(n / df[s]);
                v[s] = w; norm += w * w;
            }
            norm = Math.sqrt(norm) || 1;
            for (const s in v) v[s] /= norm;
            return v;
        });

        // 4. Ähnlichkeiten über einen invertierten Index berechnen (nur Paare mit gemeinsamen Wörtern)
        const index = {};
        vektoren.forEach((v, i) => { for (const s in v) (index[s] = index[s] || []).push(i); });
        const kantenMap = new Map();
        const nachbarn = vektoren.map((v, i) => {
            const summe = new Map();
            for (const s in v) for (const j of index[s]) {
                if (j !== i) summe.set(j, (summe.get(j) || 0) + v[s] * vektoren[j][s]);
            }
            return [...summe].filter(([, w]) => w >= minAehnlichkeit).sort((a, b) => b[1] - a[1]).slice(0, k);
        });
        nachbarn.forEach((liste, i) => liste.forEach(([j, w]) => {
            const key = i < j ? i + '-' + j : j + '-' + i;
            if (!kantenMap.has(key)) kantenMap.set(key, { a: Math.min(i, j), b: Math.max(i, j), w });
        }));
        const kanten = [...kantenMap.values()];
        const adj = Array.from({ length: n }, () => []);
        kanten.forEach(e => { adj[e.a].push([e.b, e.w, e]); adj[e.b].push([e.a, e.w, e]); });

        // Gemeinsame Begriffe einer Kante (erklärt, warum zwei Fragen verbunden sind)
        kanten.forEach(e => {
            const va = vektoren[e.a], vb = vektoren[e.b];
            e.begriffe = Object.keys(va).filter(s => s in vb).sort((x, y) => va[y] * vb[y] - va[x] * vb[x]).slice(0, 3);
        });

        // 5. Cluster mit dem Louvain-Verfahren (maximiert die "Modularität": viele Verbindungen
        //    innerhalb einer Gruppe, wenige zwischen Gruppen)
        const label = louvain(n, kanten, optionen.aufloesung || 1.2);

        // Kleine Gruppen in die Nachbargruppe mit der stärksten Verbindung verschmelzen
        const minGroesse = optionen.minCluster || 12;
        for (let runde = 0; runde < 5; runde++) {
            const gr = {};
            label.forEach(l => gr[l] = (gr[l] || 0) + 1);
            let verschmolzen = 0;
            Object.keys(gr).filter(l => gr[l] < minGroesse).forEach(l => {
                const zu = {};
                label.forEach((li, i) => { if (li == l) for (const [j, w] of adj[i]) if (label[j] != l) zu[label[j]] = (zu[label[j]] || 0) + w; });
                const ziel = Object.keys(zu).sort((x, y) => zu[y] - zu[x])[0];
                if (ziel === undefined) return;
                label.forEach((li, i) => { if (li == l) label[i] = +ziel; });
                verschmolzen++;
            });
            if (!verschmolzen) break;
        }
        const groessen = {};
        label.forEach(l => groessen[l] = (groessen[l] || 0) + 1);
        const gueltig = Object.keys(groessen).filter(l => groessen[l] >= minGroesse).sort((a, b) => groessen[b] - groessen[a]);
        const nummer = {};
        gueltig.forEach((l, i) => nummer[l] = i);
        const cluster = label.map(l => l in nummer ? nummer[l] : -1);

        // Cluster benennen: bevorzugt Substantive und Hashtags, die in vielen Fragen der Gruppe
        // vorkommen, im übrigen Archiv aber selten sind
        const lesbar = st => {
            if (ANZEIGE[st]) return ANZEIGE[st];
            const f = formen[st] || {};
            const w = Object.keys(f).sort((a, b) => f[b] - f[a])[0] || st;
            return w.charAt(0).toUpperCase() + w.slice(1);
        };
        const istSubstantiv = st => ANZEIGE[st] || (substantiv[st] || 0) / gesamt[st] >= .7;
        // Für Namen nur Substantive/ganze Hashtags, keine Hashtag-Bruchstücke
        const namenstauglich = st => istSubstantiv(st) && (teilstuecke[st] || 0) / gesamt[st] < .5;
        const gruppen = gueltig.map((_, c) => {
            const mitglieder = cluster.reduce((acc, ci, i) => (ci === c && acc.push(i), acc), []);
            const anzahl = {};
            mitglieder.forEach(i => { for (const st in vektoren[i]) anzahl[st] = (anzahl[st] || 0) + 1; });
            const wertung = st => anzahl[st] * Math.log(n / df[st]) * (anzahl[st] / df[st]);
            const passend = (minAnzahl, nurSubstantive) => Object.keys(anzahl)
                .filter(st => anzahl[st] >= minAnzahl && (!nurSubstantive || namenstauglich(st)) && !NAMEN_STOPP.has(st) && !NAMEN_STOPP.has(lesbar(st).toLowerCase()))
                .sort((x, y) => wertung(y) - wertung(x));
            // streng zuerst; findet sich nichts, mit gelockerten Regeln
            let kandidaten = passend(3, true);
            if (!kandidaten.length) kandidaten = passend(2, true);
            if (!kandidaten.length) kandidaten = passend(2, false);
            // keine zwei Begriffe, die nur Teile desselben Hashtags sind (z. B. "Home" und "Office" neben "HomeOffice")
            const top = [];
            for (const st of kandidaten) {
                const name = lesbar(st).toLowerCase();
                if (top.some(t => { const n2 = lesbar(t).toLowerCase(); return n2.includes(name) || name.includes(n2); })) continue;
                top.push(st);
                if (top.length === 3) break;
            }
            const name = top.slice(0, 2).map(lesbar).join(' & ') || 'Vermischtes';
            return { id: c, name, begriffe: top, groesse: mitglieder.length, mitglieder };
        });

        return { kanten, adj, cluster, gruppen, vektoren, lesbar, grad: adj.map(a => a.length) };
    }

    const api = { analysieren, woerter, stamm };
    if (typeof module !== 'undefined') module.exports = api;
    return api;
})();
