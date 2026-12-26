// Kleine, netzwerkfreie Tests für die Pressebericht-Logik.
// Aufruf im Projektordner:  node tests/bericht-logik.test.cjs

const assert = require('node:assert/strict');
const path = require('node:path');

require(path.join(__dirname, '..', 'bericht-logik.js'));
require(path.join(__dirname, '..', 'bericht-vorlage.js'));
const docx = require(path.join(__dirname, '..', 'bericht-docx.js'));
const logik = globalThis.RWKBerichtLogik;

// Vereins-Kurznamen (wie Excel-Tabelle "Tabelle5")
assert.equal(logik.kurzVerein('SV Eichelkranz Premich 1'), 'Premich');
assert.equal(logik.kurzVerein('Bgl. SV Elfershausen 1'), 'Elfershausen');
assert.equal(logik.kurzVerein('SG Oberleichtersbach 1'), 'Oberleichtersbach');
assert.equal(logik.kurzVerein('SSV Lauertal Poppenlauer 1'), 'Poppenlauer');
assert.equal(logik.kurzVerein('SG 1962 Poppenroth 1'), 'Poppenroth');
assert.equal(logik.kurzVerein('SV Edelweiß Reiterswiesen 1'), 'Reiterswiesen');
assert.equal(logik.kurzVerein('Unbekannter SV Musterdorf 2'), 'Unbekannter SV Musterdorf');

// Datum
assert.equal(logik.datumAlsText('2026-07-26'), '26.07.2026');
assert.equal(logik.datumAlsText(''), '');

// Schützen aus competitiondetails
const detail = {
    addInfoArr: [
        { member_info_id: 21, member_info_text: 'Compound' },
        { member_info_id: 23, member_info_text: 'Recurve' }
    ],
    team1: {
        name: 'SV Eichelkranz Premich 1',
        teamMembers: [
            { firstName: 'Matthias', lastName: 'Haertel', score: 330, additionalInfo: 21 },
            { firstName: 'Jürgen', lastName: 'Wohlfart', score: 323, additionalInfo: 23 },
            { firstName: 'Ralf', lastName: 'Zehe', score: 317, additionalInfo: 99 }
        ]
    },
    team2: {
        name: 'SSV 1911 Nüdlingen 1',
        teamMembers: [
            { firstName: 'Curtis', lastName: 'Rundell', score: 323, additionalInfo: 21 },
            { firstName: 'Max', lastName: 'Muster', score: null, additionalInfo: 21 }
        ]
    }
};
const schuetzen = logik.extrahiereSchuetzen(detail);
assert.equal(schuetzen.length, 4, 'Schütze ohne Ringzahl wird übersprungen');
assert.equal(schuetzen.find(s => s.nachname === 'Zehe').bogenart, '');

// Sortierung: Ringe absteigend, dann Nachname, dann Vorname
assert.deepEqual(
    logik.sortiereSchuetzen(schuetzen).map(s => s.nachname + ' ' + s.ringe),
    ['Haertel 330', 'Rundell 323', 'Wohlfart 323', 'Zehe 317']
);

// Formatierung
assert.equal(
    logik.formatierePlatzierung(schuetzen[0]),
    'Haertel, Matthias (Compound): 330 (Premich)'
);
assert.equal(
    logik.formatierePlatzierung({ nachname: 'X', vorname: 'Y', ringe: 300, bogenart: '', ort: 'Ort' }),
    'X, Y: 300 (Ort)'
);
assert.equal(logik.erstelleEinzelText([]), '');

// Runden aus completedcompetitions
const runden = logik.ermittleRunden([
    [{ turnNumber: 2, date: '2026-04-19' }, { turnNumber: 1, date: '2026-04-12' }],
    [{ turnNumber: 3, date: '2026-05-03' }, { turnNumber: 2, date: '2026-04-19' }],
    null
]);
assert.deepEqual(runden.map(r => r.runde), [3, 2, 1]);
assert.equal(runden[1].datum, '2026-04-19');

// Kompletter Bericht: fehlende Klasse, Titel, Text
const bericht = logik.erstelleBericht({
    jahr: '2026',
    runde: 4,
    datum: '2026-05-24',
    eintraege: [
        { ueberschrift: 'Gau-Liga:', turn: { turns: [{ combinationId: 1 }] } },
        { ueberschrift: 'A-Klasse:', turn: { turns: [] } },
        { ueberschrift: 'B-Klasse:', turn: null }
    ],
    details: new Map([[1, detail]])
});
assert.equal(bericht.titel, '4. Rundenwettkampf');
assert.equal(bericht.dateiname, '4. Rundenwettkampf.docx');
assert.deepEqual(bericht.fehlende, ['A-Klasse', 'B-Klasse']);
assert.equal(bericht.abschnitte.length, 1);
assert.equal(
    bericht.abschnitte[0].text,
    'Einzel: Haertel, Matthias (Compound): 330 (Premich); Rundell, Curtis (Compound): 323 (Nüdlingen); Wohlfart, Jürgen (Recurve): 323 (Premich)'
);
assert.ok(logik.berichtAlsText(bericht).startsWith('4. Rundenwettkampf\r\n\r\nGau-Liga:\r\nEinzel: '));

// Word-Dokument: XML-Inhalt und ZIP-Erzeugung
const einzel = logik.erstelleBericht({
    jahr: '2026', runde: 8, datum: '2026-07-26',
    eintraege: [{ ueberschrift: 'Gau-Liga:', turn: { turns: [{ combinationId: 1 }] } }],
    details: new Map([[1, {
        addInfoArr: [{ member_info_id: 21, member_info_text: 'Compound' }],
        team1: { name: 'SV Eichelkranz Premich 1', teamMembers: [{ firstName: 'A&B', lastName: '<Test>', score: 330, additionalInfo: 21 }] },
        team2: { name: '', teamMembers: [] }
    }]])
});
const xml = docx.erstelleDocumentXml(einzel);
assert.ok(xml.includes('<w:pStyle w:val="berschrift1"/>'));
assert.ok(xml.includes('<w:pStyle w:val="berschrift2"/>'));
assert.ok(xml.includes('&lt;Test&gt;, A&amp;B (Compound): 330 (Premich)'));

(async () => {
    const blob = await docx.erstelleBerichtDocx(bericht, new Date('2026-07-27T17:38:00Z'));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    assert.equal(bytes[0], 0x50);
    assert.equal(bytes[1], 0x4b);
    assert.ok(bytes.length > 8000, 'DOCX sollte die Vorlage enthalten');
    console.log('Alle Tests OK (' + bytes.length + ' Bytes DOCX)');
})().catch(fehler => {
    console.error(fehler);
    process.exit(1);
});
