// Erzeugt das Word-Dokument (.docx) für den Pressebericht direkt im Browser
// (ohne Bibliothek). Die Formatvorlagen stammen aus bericht-vorlage.js und
// entsprechen dem bisherigen Bericht „8. Rundenwettkampf.docx“.

(function (root) {
    const DOCX_TYP = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    function xmlEscapen(text) {
        return String(text ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&apos;");
    }

    function absatzXml(text, stil) {
        const absatzEigenschaften = stil
            ? '<w:pPr><w:pStyle w:val="' + stil + '"/></w:pPr>'
            : "";
        return (
            "<w:p>" + absatzEigenschaften +
            '<w:r><w:t xml:space="preserve">' + xmlEscapen(text) + "</w:t></w:r></w:p>"
        );
    }

    function erstelleDocumentXml(bericht) {
        const koerper = [absatzXml(bericht.titel, "berschrift1")];
        (bericht.abschnitte || []).forEach(abschnitt => {
            koerper.push(absatzXml(abschnitt.ueberschrift, "berschrift2"));
            koerper.push(absatzXml(abschnitt.text, ""));
            koerper.push("<w:p/>");
        });
        // Wie im bisherigen Dokument: nach dem letzten Abschnitt folgt ein
        // weiterer leerer Absatz vor dem Seitenumbruch.
        if ((bericht.abschnitte || []).length > 0) koerper.push("<w:p/>");
        koerper.push(
            '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
            '<w:pgMar w:top="1417" w:right="1417" w:bottom="1134" w:left="1417" ' +
            'w:header="708" w:footer="708" w:gutter="0"/>' +
            '<w:cols w:space="708"/><w:docGrid w:linePitch="360"/></w:sectPr>'
        );
        return (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' +
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
            "<w:body>" + koerper.join("") + "</w:body></w:document>"
        );
    }

    function erstelleCoreXml(bericht, jetzt) {
        const stempel = jetzt.toISOString().replace(/\.\d{3}Z$/, "Z");
        const ersteller = "Schützengau Rhön-Saale";
        return (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' +
            '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
            'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
            'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
            "<dc:title>" + xmlEscapen(bericht.titel) + "</dc:title>" +
            "<dc:subject></dc:subject>" +
            "<dc:creator>" + ersteller + "</dc:creator>" +
            "<cp:keywords></cp:keywords><dc:description></dc:description>" +
            "<cp:lastModifiedBy>" + ersteller + "</cp:lastModifiedBy><cp:revision>1</cp:revision>" +
            '<dcterms:created xsi:type="dcterms:W3CDTF">' + stempel + "</dcterms:created>" +
            '<dcterms:modified xsi:type="dcterms:W3CDTF">' + stempel + "</dcterms:modified>" +
            "</cp:coreProperties>"
        );
    }

    // ---- ZIP-Erzeugung (DOCX ist ein ZIP-Archiv) -------------------------

    const crcTabelle = (() => {
        const tabelle = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }
            tabelle[n] = c >>> 0;
        }
        return tabelle;
    })();

    function crc32(bytes) {
        let crc = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) {
            crc = crcTabelle[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
        }
        return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    async function komprimiere(bytes) {
        if (typeof CompressionStream === "undefined") return null;
        try {
            const strom = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
            return new Uint8Array(await new Response(strom).arrayBuffer());
        } catch (fehler) {
            return null;
        }
    }

    // dateien: [{ name: "word/document.xml", daten: Uint8Array }]
    async function erstelleZip(dateien, jetzt = new Date()) {
        const encoder = new TextEncoder();
        const teile = [];
        const zentralverzeichnis = [];
        let offset = 0;
        const dosZeit = (jetzt.getHours() << 11) | (jetzt.getMinutes() << 5) | Math.floor(jetzt.getSeconds() / 2);
        const dosDatum = ((Math.max(jetzt.getFullYear(), 1980) - 1980) << 9) | ((jetzt.getMonth() + 1) << 5) | jetzt.getDate();

        for (const datei of dateien) {
            const nameBytes = encoder.encode(datei.name);
            const unkomprimiert = datei.daten;
            const pruefsumme = crc32(unkomprimiert);
            let methode = 8;
            let daten = await komprimiere(unkomprimiert);
            if (!daten || daten.length >= unkomprimiert.length) {
                methode = 0;
                daten = unkomprimiert;
            }

            const lokal = new Uint8Array(30 + nameBytes.length);
            const lv = new DataView(lokal.buffer);
            lv.setUint32(0, 0x04034b50, true);
            lv.setUint16(4, 20, true);            // benötigte Version
            lv.setUint16(6, 0x0800, true);        // Dateinamen in UTF-8
            lv.setUint16(8, methode, true);
            lv.setUint16(10, dosZeit, true);
            lv.setUint16(12, dosDatum, true);
            lv.setUint32(14, pruefsumme, true);
            lv.setUint32(18, daten.length, true);
            lv.setUint32(22, unkomprimiert.length, true);
            lv.setUint16(26, nameBytes.length, true);
            lv.setUint16(28, 0, true);
            lokal.set(nameBytes, 30);
            teile.push(lokal, daten);

            const zentral = new Uint8Array(46 + nameBytes.length);
            const zv = new DataView(zentral.buffer);
            zv.setUint32(0, 0x02014b50, true);
            zv.setUint16(4, 20, true);            // Version erstellt durch
            zv.setUint16(6, 20, true);
            zv.setUint16(8, 0x0800, true);
            zv.setUint16(10, methode, true);
            zv.setUint16(12, dosZeit, true);
            zv.setUint16(14, dosDatum, true);
            zv.setUint32(16, pruefsumme, true);
            zv.setUint32(20, daten.length, true);
            zv.setUint32(24, unkomprimiert.length, true);
            zv.setUint16(28, nameBytes.length, true);
            zv.setUint32(42, offset, true);
            zentral.set(nameBytes, 46);
            zentralverzeichnis.push(zentral);

            offset += lokal.length + daten.length;
        }

        const zentralOffset = offset;
        let zentralGroesse = 0;
        zentralverzeichnis.forEach(eintrag => {
            teile.push(eintrag);
            zentralGroesse += eintrag.length;
        });

        const ende = new Uint8Array(22);
        const ev = new DataView(ende.buffer);
        ev.setUint32(0, 0x06054b50, true);
        ev.setUint16(8, dateien.length, true);
        ev.setUint16(10, dateien.length, true);
        ev.setUint32(12, zentralGroesse, true);
        ev.setUint32(16, zentralOffset, true);
        teile.push(ende);

        return new Blob(teile, { type: DOCX_TYP });
    }

    // ---- Bericht als DOCX --------------------------------------------------

    function dateiListe(bericht, vorlage, jetzt) {
        const encoder = new TextEncoder();
        const texte = {
            "[Content_Types].xml": vorlage.contentTypes,
            "_rels/.rels": vorlage.packageRels,
            "word/document.xml": erstelleDocumentXml(bericht),
            "word/_rels/document.xml.rels": vorlage.documentRels,
            "word/styles.xml": vorlage.styles,
            "word/settings.xml": vorlage.settings,
            "word/webSettings.xml": vorlage.webSettings,
            "word/fontTable.xml": vorlage.fontTable,
            "word/theme/theme1.xml": vorlage.theme,
            "docProps/core.xml": erstelleCoreXml(bericht, jetzt),
            "docProps/app.xml": vorlage.app
        };
        return Object.keys(texte).map(name => ({ name, daten: encoder.encode(texte[name]) }));
    }

    async function erstelleBerichtDocx(bericht, jetzt = new Date()) {
        const vorlage = root.RWK_BERICHT_VORLAGE;
        if (!vorlage || !vorlage.styles || !vorlage.contentTypes) {
            throw new Error("Die Word-Vorlage (bericht-vorlage.js) ist nicht geladen.");
        }
        return erstelleZip(dateiListe(bericht, vorlage, jetzt), jetzt);
    }

    const api = {
        DOCX_TYP,
        xmlEscapen,
        erstelleDocumentXml,
        erstelleCoreXml,
        crc32,
        erstelleZip,
        erstelleBerichtDocx
    };

    if (typeof module !== "undefined" && module.exports) {
        module.exports = api;
    }
    root.RWKBerichtDocx = api;
})(typeof window !== "undefined" ? window : globalThis);
