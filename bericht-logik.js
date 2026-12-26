// Reine Logik für den Pressebericht (Top 3 je Klasse einer Runde).
// Wird von bericht.html verwendet und kann mit Node getestet werden.

(function (root) {
    // Reihenfolge genau wie in der bisherigen Excel-Vorlage (Tabelle5):
    // Der erste Treffer im Vereinsnamen gewinnt.
    const VEREIN_KURZNAMEN = [
        "Elfershausen",
        "Eltingshausen",
        "Geroda",
        "Maßbach",
        "Neuwirtshaus",
        "Nüdlingen",
        "Oberleichtersbach",
        "Poppenlauer",
        "Premich",
        "Reiterswiesen",
        "Stangenroth",
        "Thulba",
        "Wermerichshausen",
        "Zahlbach",
        "Poppenroth"
    ];

    // Reihenfolge der Klassen im Bericht: erst Erwachsene, dann Schüler.
    const KLASSEN_REIHENFOLGE = [
        ["erwachsene", "83"],
        ["erwachsene", "84"],
        ["erwachsene", "103"],
        ["erwachsene", "85"],
        ["erwachsene", "86"],
        ["schueler", "98"],
        ["schueler", "99"]
    ];

    const ANZAHL_PLATZIERUNGEN = 3;

    // Kurzname des Vereins wie in den bisherigen Berichten, z. B.
    // "SV Eichelkranz Premich 1" -> "Premich".
    function kurzVerein(verein) {
        const name = String(verein || "").trim();
        if (!name) return "";
        const kleingeschrieben = name.toLowerCase();
        const treffer = VEREIN_KURZNAMEN.find(ort => kleingeschrieben.includes(ort.toLowerCase()));
        if (treffer) return treffer;
        return name.replace(/\s+\d+$/, "").replace(/\s+e\.\s*V\.?$/i, "").trim();
    }

    // Schützen aus einer competitiondetails-Antwort (Feld "data") auslesen.
    function extrahiereSchuetzen(detail) {
        if (!detail) return [];
        const bogenarten = new Map(
            (detail.addInfoArr || []).map(info => [
                Number(info.member_info_id),
                info.member_info_text || ""
            ])
        );
        const schuetzen = [];
        ["team1", "team2"].forEach(teamKey => {
            const team = detail[teamKey];
            if (!team) return;
            const ort = kurzVerein(team.name);
            (team.teamMembers || []).forEach(schuetze => {
                if (!schuetze || schuetze.lastName == null) return;
                const roh = schuetze.score;
                if (roh === null || roh === undefined || roh === "") return;
                const ringe = Number(roh);
                if (!Number.isFinite(ringe)) return;
                schuetzen.push({
                    nachname: String(schuetze.lastName).trim(),
                    vorname: String(schuetze.firstName || "").trim(),
                    ringe,
                    bogenart: bogenarten.get(Number(schuetze.additionalInfo)) || "",
                    verein: team.name || "",
                    ort
                });
            });
        });
        return schuetzen;
    }

    // Höchste Ringzahl zuerst; bei Gleichstand alphabetisch nach Nachname,
    // danach Vorname (so wurden auch die bisherigen Berichte sortiert).
    function sortiereSchuetzen(schuetzen) {
        return [...schuetzen].sort((a, b) =>
            b.ringe - a.ringe ||
            a.nachname.localeCompare(b.nachname, "de") ||
            a.vorname.localeCompare(b.vorname, "de")
        );
    }

    // "Haertel, Matthias (Compound): 330 (Premich)"
    function formatierePlatzierung(schuetze) {
        const bogenart = schuetze.bogenart ? " (" + schuetze.bogenart + ")" : "";
        const verein = schuetze.ort ? " (" + schuetze.ort + ")" : "";
        return schuetze.nachname + ", " + schuetze.vorname + bogenart + ": " + schuetze.ringe + verein;
    }

    // "Einzel: A...; B...; C..." oder "" wenn niemand geschossen hat.
    function erstelleEinzelText(schuetzen) {
        const beste = sortiereSchuetzen(schuetzen).slice(0, ANZAHL_PLATZIERUNGEN);
        if (beste.length === 0) return "";
        return "Einzel: " + beste.map(formatierePlatzierung).join("; ");
    }

    // Verfügbare Runden aus den completedcompetitions-Listen ableiten:
    // Vereinigung aller turnNumber, neueste Runde zuerst.
    function ermittleRunden(turnListen) {
        const nachRunde = new Map();
        turnListen.forEach(liste => {
            (Array.isArray(liste) ? liste : []).forEach(durchgang => {
                const runde = Number(durchgang?.turnNumber);
                if (!Number.isFinite(runde)) return;
                if (!nachRunde.has(runde) || (!nachRunde.get(runde) && durchgang.date)) {
                    nachRunde.set(runde, durchgang.date || "");
                }
            });
        });
        return [...nachRunde.entries()]
            .map(([runde, datum]) => ({ runde, datum }))
            .sort((a, b) => b.runde - a.runde);
    }

    // Kompletten Bericht für eine Runde zusammenstellen.
    // eintraege: [{ ueberschrift: "Gau-Liga:", turn: <Eintrag aus completedcompetitions> | null }]
    // details: Zuordnung combinationId -> data aus competitiondetails
    function erstelleBericht({ jahr, runde, datum, eintraege, details }) {
        const holeDetail = id => {
            if (details instanceof Map) return details.get(Number(id));
            return details?.[id];
        };
        const abschnitte = [];
        const fehlende = [];
        (eintraege || []).forEach(eintrag => {
            const schuetzen = [];
            (eintrag.turn?.turns || []).forEach(paarung => {
                const detail = holeDetail(paarung.combinationId);
                if (detail) schuetzen.push(...extrahiereSchuetzen(detail));
            });
            const text = erstelleEinzelText(schuetzen);
            if (text) {
                abschnitte.push({ ueberschrift: eintrag.ueberschrift, text });
            } else {
                fehlende.push(eintrag.ueberschrift.replace(/:\s*$/, ""));
            }
        });
        const nummer = Number(runde);
        const titel = nummer + ". Rundenwettkampf";
        return {
            jahr: String(jahr || ""),
            runde: nummer,
            datum: datum || "",
            titel,
            dateiname: titel + ".docx",
            abschnitte,
            fehlende
        };
    }

    // Bericht als reiner Text (für die Zwischenablage).
    function berichtAlsText(bericht) {
        const zeilen = [bericht.titel, ""];
        bericht.abschnitte.forEach(abschnitt => {
            zeilen.push(abschnitt.ueberschrift, abschnitt.text, "");
        });
        return zeilen.join("\r\n").trim() + "\r\n";
    }

    function datumAlsText(isoDatum) {
        const treffer = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDatum || ""));
        if (!treffer) return String(isoDatum || "");
        return treffer[3] + "." + treffer[2] + "." + treffer[1];
    }

    const api = {
        VEREIN_KURZNAMEN,
        KLASSEN_REIHENFOLGE,
        ANZAHL_PLATZIERUNGEN,
        kurzVerein,
        extrahiereSchuetzen,
        sortiereSchuetzen,
        formatierePlatzierung,
        erstelleEinzelText,
        ermittleRunden,
        erstelleBericht,
        berichtAlsText,
        datumAlsText
    };

    if (typeof module !== "undefined" && module.exports) {
        module.exports = api;
    }
    root.RWKBerichtLogik = api;
})(typeof window !== "undefined" ? window : globalThis);
