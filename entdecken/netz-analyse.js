// Textanalyse für den Fragen-Graphen – komplett im Browser, ohne LLM.
//
// Vorgehen:
// 1. Begriffs-Datenbank (konzepte.js, gemeinsam mit Kategorien und Suche): rund 120 Konzepte mit ihren Wörtern (deutsch/englisch/Hashtags)
//    und Verwandtschaften untereinander (Angst ↔ Mut ↔ Komfortzone).
// 2. Jede Frage bekommt ihre Konzepte; seltene Konzepte wiegen mehr (IDF), Frageformen weniger.
// 3. Zwei Fragen sind ähnlich, wenn sie Konzepte teilen oder verwandte Konzepte haben; eine kleine
//    Wort-Ähnlichkeit (TF-IDF) sortiert innerhalb eines Konzepts fein. Jede Frage wird mit ihren
//    ähnlichsten Fragen verbunden (k nächste Nachbarn); jede Kante kennt ihren Grund.
// 4. Fragen ohne erkanntes Konzept verbinden sich nur über deutlich gemeinsame Substantive/Hashtags.
// 5. Louvain findet Gruppen (Gedankenwelten), benannt nach ihren prägendsten Konzepten.
const NetzAnalyse = (() => {
    const STOPP = new Set(`
        aber alle allem allen aller alles als also am an ander andere anderem anderen anderer anderes anders auch auf aus bei beim bin bis bist bisschen bzw da dabei dadurch dafür dagegen daher dahin damals damit dann dar daran darauf daraus darf darfst darin darum darunter das dass dazu dein deine deinem deinen deiner deines dem den denen denn denkst der deren des dessen deswegen dich die dies diese diesem diesen dieser dieses dir doch dort du durch eher ein eine einem einen einer eines einfach einige einmal er es etwa etwas euch euer eure eurem euren eurer fragen frage für gab gar gehst geht gemacht genau gerade gern gerne gestern gibt gut habe haben hast hat hatte hattest heute hier hin hinter ich ihm ihn ihnen ihr ihre im immer in ins ist ja je jede jedem jeden jeder jedes jemand jemanden jetzt kann kannst kein keine keinem keinen keiner könnte könntest machen machst macht mag magst mal man manche manchmal mehr mein meine meinem meinen meiner meines mich mir mit möchte möchtest muss musst müsste nach nicht nichts noch nun nur ob oder ohne sehr sei seid sein seine seinem seinen seiner selber selbst sich sie sind so solche soll sollen sollte solltest sondern sonst statt über um und uns unser unsere unter viel viele vielleicht vom von vor wann war waren warst warum was weil welche welchem welchen welcher welches wem wen wenn wer werden wie wieder wieso will willst wir wird wirst wo wobei wodurch wofür woher wohin womit woran worauf woraus worin worüber wovon wozu würde würden würdest zu zum zur zwischen
        aufwachfrage aufwachfragen wakeupquestion danke inspiriert cc via https http www co amp bzw ca usw dh zb eigentlich typischen typische typisch dabei überhaupt wirklich ganz eben schon tun tust tut sagen sagst sag heutigen heute morgen lassen lässt gibst geben findest finden kommt kommst wäre wärst hättest hätte könnte bist sei gehen sein ersten erste letzte letzten zuletzt zuerst meisten besten mehrere neue neuen
        obwohl passieren passiert passiere oft öfter liebsten liebst merkst merken erkennst erkennen hältst halten kennst kennen siehst sehen fühlst denkst glaubst weißt wissen möchtest brauchst brauchen bekommst bekommen erlebt erlebst wünschst wünschen hilft helfen nutzt nutzen gehört hörst fällt fällt fallen dinge ding sache sachen art weise welt mensch leute warum wichtigsten wichtig letztes letzter letzte drei zwei fünf zehn prozent eher lieber besser schlecht schlechter wenig weniger viel mehr genug wohl mindestens momentan aktuell bisher bereits gerade stellen stellst bringt bringen hälst gehts gibts sind sagt wirkt wirken bedeutet bedeuten meisten häufig häufiger typischerweise üblicherweise grund gründe beispiel situation situationen moment momente tag tage woche jahr jahren jahre zeit
        a about after all am an and any are as at be been being but by can could did do does doing for from had has have how i if in into is it its just me more most my no not of on one or our out over so some than that the their them then there these they this to too up us was we were what when where which who whom why will with would you your yours yourself
    `.trim().split(/\s+/));

    // Umlaute vereinheitlichen, Endungen grob kappen (vereinfachter deutscher Stemmer)
    function stamm(w) {
        w = w.replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');
        if (w.length > 5) w = w.replace(/(ungen|heiten|keiten|innen|ern|en|er|es|em|st|ing|ed|ly|s|e|n)$/, '');
        else if (w.length > 4) w = w.replace(/(en|er|es|e|s|n)$/, '');
        return w;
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

    // Begriffs-Datenbank (konzepte.js) – dieselbe wie für Kategorien und Suche
    const KDB = typeof KONZEPTE !== 'undefined' ? KONZEPTE : require('./konzepte.js');
    const KONZEPT = {};
    KDB.liste.forEach(k => KONZEPT[k.id] = k);
    const VERWANDT = .4;        // Gewicht einer Verbindung über verwandte (nicht gleiche) Konzepte
    const WORTANTEIL = .2;      // Anteil der Wort-Ähnlichkeit (feine Unterschiede innerhalb eines Konzepts)

    function analysieren(fragen, optionen = {}) {
        const k = optionen.nachbarn || 4;
        const minAehnlichkeit = optionen.minAehnlichkeit || 0.12;
        const n = fragen.length;

        // 1. Konzepte je Frage erkennen
        // (kategorien.js hat sie beim Zuordnen schon erkannt; sonst hier erkennen)
        const konzepte = fragen.map(f => f.konzepte || KDB.erkennen(f.text));
        const kdf = {};
        konzepte.forEach(l => l.forEach(c => kdf[c] = (kdf[c] || 0) + 1));
        KDB.liste.forEach(kz => kz.anzahl = kdf[kz.id] || 0);
        // Gewicht = Seltenheit (IDF) × Konzeptgewicht; Frageformen (Gedankenspiel, Skala …) zählen weniger
        const vektoren = konzepte.map(l => {
            const v = {};
            l.forEach(c => v[c] = KONZEPT[c].gewicht * Math.log(n / kdf[c]));
            return v;
        });
        const normen = vektoren.map(v => Math.sqrt(Object.values(v).reduce((s, x) => s + x * x, 0)) || 1);

        // 2. Wort-Vektoren (TF-IDF) als Feinabstimmung und als Rückfall für Fragen ohne Konzept
        const formen = {}, substantiv = {}, gesamt = {}, teilstuecke = {};
        const docs = fragen.map(f => {
            const tf = {};
            for (const { w, tag, gross, original, teilstueck: stueck } of woerter(f.text)) {
                if (w.length < 3 || STOPP.has(w)) continue;
                const s = stamm(w);
                if (s.length < 3 || STOPP.has(s)) continue;
                tf[s] = (tf[s] || 0) + (tag ? 2 : stueck ? 1.2 : gross ? 1.6 : 0.7);
                if (stueck) teilstuecke[s] = (teilstuecke[s] || 0) + 1;
                (formen[s] = formen[s] || {})[original] = (formen[s][original] || 0) + (gross || tag ? 2 : 1);
                gesamt[s] = (gesamt[s] || 0) + 1;
                if (gross || tag) substantiv[s] = (substantiv[s] || 0) + 1;
            }
            return tf;
        });
        const df = {};
        docs.forEach(d => Object.keys(d).forEach(s => df[s] = (df[s] || 0) + 1));
        const wortVektoren = docs.map(d => {
            const v = {}; let norm = 0;
            for (const s in d) {
                if (df[s] < 2 || df[s] > n * 0.06) continue;
                const w = Math.sqrt(d[s]) * Math.log(n / df[s]);
                v[s] = w; norm += w * w;
            }
            norm = Math.sqrt(norm) || 1;
            for (const s in v) v[s] /= norm;
            return v;
        });
        const wortAehnlichkeit = (a, b) => {
            let s = 0; const va = wortVektoren[a], vb = wortVektoren[b];
            for (const w in va) if (w in vb) s += va[w] * vb[w];
            return s;
        };

        // 3. Kandidaten über gleiche oder verwandte Konzepte finden und bewerten
        const index = {};
        konzepte.forEach((l, i) => l.forEach(c => (index[c] = index[c] || []).push(i)));
        const nachbarn = konzepte.map((li, i) => {
            if (!li.length) return [];
            const kandidaten = new Set();
            li.forEach(c => {
                (index[c] || []).forEach(j => kandidaten.add(j));
                KONZEPT[c].verwandt.forEach(d => (index[d] || []).forEach(j => kandidaten.add(j)));
            });
            kandidaten.delete(i);
            const vi = vektoren[i], erg = [];
            for (const j of kandidaten) {
                const vj = vektoren[j];
                let gleich = 0, verwandt = 0;
                const gemeinsam = [], paare = [];
                for (const c in vi) {
                    if (c in vj) { gleich += vi[c] * vj[c]; gemeinsam.push([c, vi[c] * vj[c]]); continue; }
                    for (const d of KONZEPT[c].verwandt) if (d in vj && !(d in vi)) {
                        const w = VERWANDT * vi[c] * vj[d];
                        verwandt += w; paare.push([c + '~' + d, w]);
                    }
                }
                // Nur Frageform gemeinsam (z. B. beides Gedankenspiele)? Das ist keine inhaltliche Nähe.
                const inhaltlich = gemeinsam.some(([c]) => KONZEPT[c].gewicht === 1) || paare.length;
                if (!inhaltlich) continue;
                const sim = (1 - WORTANTEIL) * (gleich + verwandt) / (normen[i] * normen[j]) + WORTANTEIL * wortAehnlichkeit(i, j);
                if (sim < minAehnlichkeit) continue;
                const begriffe = [...gemeinsam, ...paare].sort((a, b) => b[1] - a[1]).map(x => x[0])
                    .filter(c => !KONZEPT[c] || KONZEPT[c].gewicht === 1 || !gemeinsam.length).slice(0, 3);
                erg.push([j, sim, begriffe]);
            }
            return erg.sort((a, b) => b[1] - a[1]).slice(0, k);
        });

        // Rückfall: Fragen ganz ohne erkanntes Konzept nur bei deutlicher Wort-Übereinstimmung verbinden
        // (nur über gemeinsame Substantive/Hashtags, nicht über Allerweltswörter wie "kaum" oder "können")
        const substantivisch = st => (substantiv[st] || 0) / gesamt[st] >= .7 && (teilstuecke[st] || 0) / gesamt[st] < .5;
        konzepte.forEach((li, i) => {
            if (li.length) return;
            const erg = [];
            const vi = wortVektoren[i];
            for (let j = 0; j < n; j++) {
                if (j === i) continue;
                const vj = wortVektoren[j];
                const gemeinsam = Object.keys(vi).filter(s => s in vj && substantivisch(s)).sort((x, y) => vi[y] * vj[y] - vi[x] * vj[x]);
                if (!gemeinsam.length) continue;
                const sim = gemeinsam.reduce((s, w) => s + vi[w] * vj[w], 0);
                if (sim >= .3) erg.push([j, sim * .8, gemeinsam.slice(0, 2)]);
            }
            nachbarn[i] = erg.sort((a, b) => b[1] - a[1]).slice(0, 2);
        });

        const kantenMap = new Map();
        nachbarn.forEach((liste, i) => liste.forEach(([j, w, begriffe]) => {
            const key = i < j ? i + '-' + j : j + '-' + i;
            if (!kantenMap.has(key)) kantenMap.set(key, { a: Math.min(i, j), b: Math.max(i, j), w, begriffe });
        }));
        const kanten = [...kantenMap.values()];
        const adj = Array.from({ length: n }, () => []);
        kanten.forEach(e => { adj[e.a].push([e.b, e.w, e]); adj[e.b].push([e.a, e.w, e]); });

        // 4. Cluster mit dem Louvain-Verfahren
        const label = louvain(n, kanten, optionen.aufloesung || 1.2);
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

        // Lesbare Form: Konzept-Name, verwandtes Paar "Angst ↔ Mut" oder (Rückfall) häufigste Wortform
        const lesbar = st => {
            if (KONZEPT[st]) return KONZEPT[st].name;
            if (st.includes('~')) return st.split('~').map(lesbar).join(' ↔ ');
            const f = formen[st] || {};
            const w = Object.keys(f).sort((a, b) => f[b] - f[a])[0] || st;
            return w.charAt(0).toUpperCase() + w.slice(1);
        };

        // 5. Cluster nach ihren prägendsten Konzepten benennen (häufig in der Gruppe, selten außerhalb)
        const gruppen = gueltig.map((_, c) => {
            const mitglieder = cluster.reduce((acc, ci, i) => (ci === c && acc.push(i), acc), []);
            const anzahl = {};
            mitglieder.forEach(i => konzepte[i].forEach(kz => anzahl[kz] = (anzahl[kz] || 0) + 1));
            const top = Object.keys(anzahl)
                .filter(kz => KONZEPT[kz].gewicht === 1 && anzahl[kz] >= 2)
                .sort((x, y) => anzahl[y] * anzahl[y] / kdf[y] - anzahl[x] * anzahl[x] / kdf[x])
                .slice(0, 3);
            // zweiter Begriff nur, wenn er in der Gruppe ähnlich stark ist wie der erste
            // Kurzform für Gruppennamen: "Trauer & Schmerz" → "Trauer"
            const kurz = kz => lesbar(kz).split(' & ')[0].split(', ')[0];
            const namen = top.filter((kz, x) => x === 0 || (x === 1 && anzahl[kz] >= anzahl[top[0]] * .5)).map(kurz);
            const name = namen.length === 1 ? lesbar(top[0]) : namen.join(' & ') || 'Vermischtes';
            return { id: c, name, begriffe: top, groesse: mitglieder.length, mitglieder };
        });

        return { kanten, adj, cluster, gruppen, vektoren, konzepte, lesbar, grad: adj.map(a => a.length) };
    }

    const api = { analysieren, woerter, stamm };
    if (typeof module !== 'undefined') module.exports = api;
    return api;
})();
