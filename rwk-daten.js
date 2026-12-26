// Gemeinsame Stammdaten und kleine Helfer für index.html und bericht.html.
// Die API-Schlüssel-Konfiguration kommt aus config.js (window.RWK_API_CONFIG).

const RWK_BASIS = "https://www.rwk-onlinemelder.de";

const ligaDaten = {
    erwachsene: {
        titel: "Erwachsene Liga",
        disciplineId: 18,
        disciplineNumber: 62,
        jahre: {
            "2026": { groupId: 107, name: "RWK Bogen 2026" },
            "2025": { groupId: 97, name: "RWK Bogen 2025" },
            "2024": { groupId: 88, name: "RWK Bogen 2024" }
        },
        klassen: [
            { id: "83", name: "Gauliga", berichtName: "Gau-Liga" },
            { id: "84", name: "A-Klasse", berichtName: "A-Klasse" },
            { id: "103", name: "B-Klasse", berichtName: "B-Klasse" },
            { id: "85", name: "C-Klasse", berichtName: "C-Klasse" },
            { id: "86", name: "D-Klasse", berichtName: "D-Klasse" }
        ]
    },
    schueler: {
        titel: "Schüler-Liga",
        disciplineId: 21,
        disciplineNumber: 62,
        jahre: {
            "2026": { groupId: 106, name: "RWK Bogen Schüler 2026" },
            "2025": { groupId: 98, name: "RWK Bogen Schüler 2025" },
            "2024": { groupId: 89, name: "RWK Bogen Schüler 2024" },
            "2023": { groupId: 80, name: "RWK Bogen Schüler 2023" }
        },
        klassen: [
            { id: "98", name: "Schüler-Liga", berichtName: "Schüler-Liga" },
            { id: "99", name: "Schüler A-Klasse 1", berichtName: "Schüler A1-Klasse" }
        ]
    }
};

function configurierterApiKey() {
    return window.RWK_API_CONFIG?.apiKey?.trim() || "";
}
