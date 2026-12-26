# API-abfrage-RWK

Statische Übersicht der Mannschaftsergebnisse des RWK-Onlinemelders für den Schützengau Rhön-Saale.

## Parameterübersicht

Die meisten API-Abfragen bestehen aus einer festen Account-ID und variablen IDs für Jahr, Disziplin und Klasse.

### Feste Parameter

| Wert | Bedeutung |
| --- | --- |
| `806` | Veranstaltungs- bzw. Account-ID |
| `10` | Anzahl bzw. Limit bei `lastchanges` und `singleturnresults` |
| `null` | Nicht gesetzter Filterwert bei `completedcompetitions` |
| `0` | Aktive bzw. nicht archivierte Gruppe/Disziplin in ausgewählten Endpunkten |
| `false` | Kein kombinierter Modus bei `completedcompetitions` |

### Listen-URL

```text
/online/listen/806
  ?sel_group_id=<GRUPPEN_ID>
  &sel_discipline_id=<DISZIPLIN_ID>
  &sel_class_id=<KLASSEN_ID>
  &showCombined=0
```

| Parameter | Bedeutung |
| --- | --- |
| `sel_group_id` | Jahr und Liga; wird aus der Struktur anhand des Gruppennamens ermittelt |
| `sel_discipline_id` | Erwachsene oder Schülerdisziplin |
| `sel_class_id` | Klasse innerhalb der ausgewählten Disziplin |
| `showCombined` | Kombinierte Anzeige; `0` bedeutet deaktiviert |

### Erwachsene Bogenliga

| Jahr | Gruppenname | `sel_group_id` | `sel_discipline_id` | Disziplinnummer |
| ---: | --- | ---: | ---: | ---: |
| 2024 | RWK Bogen 2024 | 88 | 18 | 62 |
| 2025 | RWK Bogen 2025 | 97 | 18 | 62 |
| 2026 | RWK Bogen 2026 | 107 | 18 | 62 |

| Erwachsene Klasse | `sel_class_id` |
| --- | ---: |
| Gauliga | 83 |
| A-Klasse | 84 |
| B-Klasse | 103 |
| C-Klasse | 85 |
| D-Klasse | 86 |

Beispiel 2026, C-Klasse:

```text
sel_group_id=107
sel_discipline_id=18
sel_class_id=85
```

Beispiel 2025, Gauliga:

```text
sel_group_id=97
sel_discipline_id=18
sel_class_id=83
```

### Schüler-Bogenliga

| Jahr | Gruppenname | `sel_group_id` | `sel_discipline_id` | Disziplinnummer |
| ---: | --- | ---: | ---: | ---: |
| 2023 | RWK Bogen Schüler 2023 | 80 | 21 | 62 |
| 2024 | RWK Bogen Schüler 2024 | 89 | 21 | 62 |
| 2025 | RWK Bogen Schüler 2025 | 98 | 21 | 62 |
| 2026 | RWK Bogen Schüler 2026 | 106 | 21 | 62 |

| Schülerklasse | `sel_class_id` |
| --- | ---: |
| Schüler-Liga | 98 |
| Schüler A-Klasse 1 | 99 |

Beispiel 2026, Schüler-Liga:

```text
sel_group_id=106
sel_discipline_id=21
sel_class_id=98
```

### Jahr-/Klassenabhängige API-Pfade

| Zweck | Pfad |
| --- | --- |
| Einzelergebnisse | `/api/v1/public/singleturnresults/806/<DISZIPLINNUMMER>/<GRUPPEN_ID>/<DISZIPLIN_ID>/<KLASSEN_ID>/10` |
| Teilnehmer | `/api/v1/public/competitors/806/<KLASSEN_ID>/<GRUPPEN_ID_ODER_0>` |
| Durchgangstatus | `/api/v1/public/turnsstatus/806/<KLASSEN_ID>/<GRUPPEN_ID_ODER_0>` |
| Zusatzinformationen | `/api/v1/public/list/additionalinfo/806/<GRUPPEN_ID_ODER_0>/<DISZIPLIN_ID>` |
| Disziplinmetadaten | `/api/v1/public/discipline/806/<DISZIPLIN_ID>/<GRUPPEN_ID_ODER_0>` |
| Abgeschlossene Wettkämpfe | `/api/v1/public/completedcompetitions/806/<DISZIPLIN_ID>/<GRUPPEN_ID>/<KLASSEN_ID>/null/null/0/false` |

Wichtig:

- `806` ändert sich nicht.
- Die Disziplin-ID unterscheidet Erwachsene (`18`) und Schüler (`21`).
- Die Disziplinnummer `62` wird für Einzelergebnisse verwendet.
- Die Gruppen-ID ist jahr- und ligaspezifisch.
- Die Klassen-ID kann bei Erwachsenen und Schülern unterschiedlich verwendet werden.
- `0` löst bei aktiven Teilnehmer-, Durchgangs- und Disziplinabfragen die aktuelle Ausgabe auf; historische Daten benötigen die konkrete Gruppen-ID.
- Jahr und Liga sollten immer über `structure/806` dynamisch ermittelt werden, statt nur fest in der Oberfläche hinterlegt zu werden.
- Bis maximal sechs Mannschaften in einer Gruppe sind, werden aktuell zehn Wettkampftage verwendet.
- Bei mehr als sechs Mannschaften wechselt die Liga in einen anderen Wettkampfmodus. Die genaue Anzahl der Wettkampftage darf dann nicht mehr als konstante Annahme verwendet werden.
- Die tatsächliche Anzahl und Daten der Durchgänge müssen deshalb immer über `turnsstatus/806/<KLASSEN_ID>/<GRUPPEN_ID_ODER_0>` ermittelt werden.

### Programmlogik für die Wettkampftage

Die Anzahl der Wettkampftage sollte nicht aus der Gruppen- oder Klassen-ID abgeleitet werden. Der sichere Ablauf ist:

1. Teilnehmer der Klasse über `competitors/806/<KLASSEN_ID>/<GRUPPEN_ID_ODER_0>` laden.
2. Anzahl der zurückgegebenen Mannschaften bestimmen.
3. Bei höchstens sechs Mannschaften ist der bisherige Zehn-Wettkampftage-Modus anzunehmen.
4. Bei mehr als sechs Mannschaften den `turnsstatus`-Endpunkt vollständig auswerten.
5. Die Anzahl der Durchgänge aus den tatsächlichen Einträgen von `turnsstatus` verwenden.
6. Keine eigene Berechnung von Durchgängen oder festen Rundenterminen verwenden.

## Klassen-URL

Alle Klassen werden über dieselbe Listen-URL mit unterschiedlichen `sel_class_id`-Werten aufgerufen:

```text
https://www.rwk-onlinemelder.de/online/listen/806?sel_group_id=107&sel_discipline_id=18&sel_class_id=<KLASSEN_ID>&showCombined=0
```

| Klasse | `sel_class_id` |
| --- | ---: |
| Gauliga | 83 |
| A-Klasse | 84 |
| B-Klasse | 103 |
| C-Klasse | 85 |
| D-Klasse | 86 |

Gemeinsame Parameter:

- `806`: Veranstaltungs-/Verbands-ID
- `sel_group_id=107`: Gruppe bzw. Gau
- `sel_discipline_id=18`: Disziplin
- `showCombined=0`: kombinierte Ansicht deaktiviert

## Öffentliche Einzelturnergebnisse-API

Die bereitgestellte API liefert Einzelergebnisse und Schützendaten:

```text
https://www.rwk-onlinemelder.de/api/v1/public/singleturnresults/806/62/107/18/<KLASSEN_ID>/10
```

Aufbau des Pfads:

- `806`: Veranstaltungs-ID
- `62`: Turnier-/Wettkampfabschnitt
- `107`: Gruppen-ID
- `18`: Disziplin-ID
- `<KLASSEN_ID>`: Klassen-ID wie oben
- `10`: Ergebnislimit bzw. Kategorie des API-Aufrufs

Die API benötigt den Header `rwk-api-key`. Das API-Schlüsselmaterial wird nicht in dieser statischen Seite oder im Repository gespeichert. Die Seite verwendet deshalb keine API-Anforderung mit eingebettetem Schlüssel.

## Weitere öffentliche Endpunkte

Die bereitgestellten Abfragen ergeben zusätzlich folgende Informationsgruppen:

| Zweck | Endpunkt |
| --- | --- |
| Aktuelle Änderungen | `/api/v1/public/lastchanges/806/10` |
| Vollständige Veranstaltungsstruktur | `/api/v1/public/structure/806` |
| Accountdaten | `/api/v1/public/accountinfo/806` |
| Darstellungseinstellungen | `/api/v1/public/accountsettings/806` |
| Zusatzinformationen für Listen | `/api/v1/public/list/additionalinfo/806/0/18` |
| Disziplinmetadaten | `/api/v1/public/discipline/806/18/0` |
| Teilnehmer einer Klasse | `/api/v1/public/competitors/806/<KLASSEN_ID>/0` |
| Status aller Durchgänge | `/api/v1/public/turnsstatus/806/<KLASSEN_ID>/0` |
| Abgeschlossene Wettkämpfe | `/api/v1/public/completedcompetitions/806/18/107/<KLASSEN_ID>/null/null/0/false` |

## Dynamisches Auslesen von Gruppe, Disziplin und Klasse

Die Gruppe muss nicht fest als `107` angenommen werden. Sie kann über die Strukturabfrage ermittelt werden:

```text
GET /api/v1/public/structure/806
```

Die Antwort enthält eine hierarchische Liste:

```text
data[]
  groupId
  groupName
  groupNumber
  isArchived
  disciplines[]
    disciplineId
    disciplineName
    disciplineNumber
    classes[]
      rwkId
      className
      level
      order
```

Für die gesuchte Struktur werden die Ebene `groupId`, `disciplineId` und `rwkId` aus den verschachtelten Arrays übernommen:

```text
Gruppe:
  groupId = 107
  groupName = RWK Bogen 2026

Disziplin:
  disciplineId = 18
  disciplineName = Bogen
  disciplineNumber = 62

Klassen:
  rwkId 83  -> Gauliga
  rwkId 84  -> A-Klasse
  rwkId 103 -> B-Klasse
  rwkId 85  -> C-Klasse
  rwkId 86  -> D-Klasse
```

Eine Beispielabfrage für die C-Klasse kann damit vollständig aus der Struktur erzeugt werden:

```text
Gruppe 107
Disziplin 18
Disziplinnummer 62
Klassen-ID 85

/api/v1/public/singleturnresults/806/62/107/18/85/10
/api/v1/public/competitors/806/85/0
/api/v1/public/turnsstatus/806/85/0
/api/v1/public/completedcompetitions/806/18/107/85/null/null/0/false
```

Praktischer JavaScript-Ablauf:

```javascript
const structure = await fetch(
    "https://www.rwk-onlinemelder.de/api/v1/public/structure/806",
    { headers: { "rwk-api-key": "<API-SCHLUESSEL>" } }
).then(response => response.json());

const group = structure.data.find(item =>
    item.groupName === "RWK Bogen 2026"
);

const discipline = group.disciplines.find(item =>
    item.disciplineName === "Bogen"
);

const classes = discipline.classes;

const apiResultUrl =
    `/api/v1/public/singleturnresults/806/` +
    `${discipline.disciplineNumber}/` +
    `${group.groupId}/` +
    `${discipline.disciplineId}/` +
    `${classes[0].rwkId}/10`;
```

Der API-Schlüssel darf bei einer statischen GitHub-Pages-Seite nicht als feste Konstante ausgeliefert werden. Für eine öffentliche Browseranwendung ist deshalb ein serverseitiger Proxy sinnvoll, der den Schlüssel hält und die Daten weiterleitet.

## Einzelne Bestandteile der HTML-Liste

Die Listen-Seite selbst ist eine Server-rendered HTML-Seite:

```text
/online/listen/806
  ?sel_group_id=<GROUP_ID>
  &sel_discipline_id=<DISCIPLINE_ID>
  &sel_class_id=<CLASS_RWK_ID>
  &showCombined=0
```

Für die Bogen-C-Klasse:

```text
/online/listen/806
  ?sel_group_id=107
  &sel_discipline_id=18
  &sel_class_id=85
  &showCombined=0
```

Die Mannschaftstabelle befindet sich in einem `table.resultTable`. Die relevanten Spalten in jeder Datenzeile sind:

```text
td.rank
td.team
td.countCompetitions
td.pointsLeft
td.colon
td.pointsRight
td.rings
td.average
```

Auslesen mit dem Browser-DOM:

```javascript
const html = await fetch(listUrl).then(response => response.text());
const document = new DOMParser().parseFromString(html, "text/html");

const rows = document.querySelectorAll("table.resultTable tr");

const teams = [...rows].slice(1).map(row => {
    const get = selector =>
        row.querySelector(selector)?.textContent.trim().replace(/\s+/g, " ") ?? "";

    return {
        rank: get("td.rank"),
        team: get("td.team"),
        competitions: get("td.countCompetitions"),
        pointsLeft: get("td.pointsLeft"),
        pointsRight: get("td.pointsRight"),
        rings: get("td.rings"),
        average: get("td.average")
    };
}).filter(team => team.team);
```

Wichtig: `groupId`, `disciplineId` und `rwkId` werden aus der Strukturabfrage gelesen. Die Disziplinnummer `62` wird für die Einzelergebnis-API verwendet. Sie darf nicht mit `disciplineId = 18` verwechselt werden.

## Beispiel 2024

Für die Auswertung `RWK Bogen 2024` lautet die Struktur:

- Gruppe: `RWK Bogen 2024`
- `groupId = 88`
- `isArchived = true`
- Disziplin: `Bogen`
- `disciplineId = 18`
- `disciplineNumber = 62`
- `archiveGroupId = 88`
- Klassen-ID-Mappings:
  - Gauliga `83`
  - A-Klasse `84`
  - B-Klasse `103`
  - C-Klasse `85`
  - D-Klasse `86`

Die Listen-URL für die 2024er Gauliga lautet:

```text
/online/listen/806
  ?sel_group_id=88
  &sel_discipline_id=18
  &sel_class_id=83
  &showCombined=0
```

Die gruppenabhängigen API-Endpunkte für die 2024er Gauliga:

| Zweck | 2024er Endpunkt |
| --- | --- |
| Zusatzinformationen | `/api/v1/public/list/additionalinfo/806/88/18` |
| Disziplinmetadaten | `/api/v1/public/discipline/806/18/88` |
| Gauliga-Teilnehmer | `/api/v1/public/competitors/806/83/88` |
| Gauliga-Durchgangstatus | `/api/v1/public/turnsstatus/806/83/88` |
| Abgeschlossene Gauliga-Wettkämpfe | `/api/v1/public/completedcompetitions/806/18/88/83/null/null/0/false` |
| Einzelergebnisse | `/api/v1/public/singleturnresults/806/62/88/18/83/10` |

Die 2024er Gauliga enthält fünf Mannschaften:

- SSV Lauertal Poppenlauer 1
- SV Eichelkranz Premich 1
- SV Hubertus Stangenroth 1
- SV Hubertus Zahlbach 1
- SV Wermerichshausen 1

Der Durchgangstatus enthält zehn Durchgänge, vom `21. April 2024` bis zum `15. September 2024`. Alle Durchgänge wurden als verfügbar gemeldet.

Durchgang 10 der Gauliga enthält zum Beispiel:

| Paarung | Ringe | Mannschaftspunkte |
| --- | ---: | ---: |
| SV Wermerichshausen 1 – SV Eichelkranz Premich 1 | 974 : 972 | 2 : 0 |
| SSV Lauertal Poppenlauer 1 – SV Hubertus Stangenroth 1 | 987 : 925 | 2 : 0 |
| Freilos | – | SV Hubertus Zahlbach 1 |

## Beispiel 2025

Für die Auswertung `RWK Bogen 2025` lautet die Struktur:

- Gruppe: `RWK Bogen 2025`
- `groupId = 97`
- `isArchived = true`
- Disziplin: `Bogen`
- `disciplineId = 18`
- `disciplineNumber = 62`
- `archiveGroupId = 97`
- Klassen-ID-Mappings unverändert:
  - Gauliga `83`
  - A-Klasse `84`
  - B-Klasse `103`
  - C-Klasse `85`
  - D-Klasse `86`

Die Listen-URL für die 2025er Gauliga lautet:

```text
/online/listen/806
  ?sel_group_id=97
  &sel_discipline_id=18
  &sel_class_id=83
  &showCombined=0
```

Die gruppenabhängigen API-Endpunkte unterscheiden sich 2025 an den Stellen mit `<GROUP_ID>`:

| Zweck | 2025er Endpunkt |
| --- | --- |
| Zusatzinformationen | `/api/v1/public/list/additionalinfo/806/97/18` |
| Disziplinmetadaten | `/api/v1/public/discipline/806/18/97` |
| Gauliga-Teilnehmer | `/api/v1/public/competitors/806/83/97` |
| Gauliga-Durchgangstatus | `/api/v1/public/turnsstatus/806/83/97` |
| Abgeschlossene Gauliga-Wettkämpfe | `/api/v1/public/completedcompetitions/806/18/97/83/null/null/0/false` |
| Einzelergebnisse | `/api/v1/public/singleturnresults/806/62/97/18/83/10` |

Die 2025er Gauliga enthält fünf Mannschaften:

- SSV 1911 Nüdlingen 1
- SSV Lauertal Poppenlauer 1
- SV Eichelkranz Premich 1
- SV Hubertus Zahlbach 1
- SV Wermerichshausen 1

Der Durchgangstatus enthält zehn Durchgänge, vom `13. April 2025` bis zum `28. September 2025`. Alle Durchgänge wurden als verfügbar gemeldet.

Durchgang 10 der Gauliga enthält zum Beispiel:

| Paarung | Ringe | Mannschaftspunkte |
| --- | ---: | ---: |
| SV Eichelkranz Premich 1 – SV Wermerichshausen 1 | 985 : 978 | 2 : 0 |
| SSV Lauertal Poppenlauer 1 – SSV 1911 Nüdlingen 1 | 971 : 937 | 2 : 0 |
| Freilos | – | SV Hubertus Zahlbach 1 |

## 2025 gegenüber 2026

| Wert | 2025 | 2026 |
| --- | ---: | ---: |
| Gruppenname | RWK Bogen 2025 | RWK Bogen 2026 |
| `groupId` | 97 | 107 |
| Archivstatus | `true` | `false` |
| Disziplin-ID | 18 | 18 |
| Disziplinnummer | 62 | 62 |
| Gauliga-ID | 83 | 83 |
| A-Klassen-ID | 84 | 84 |
| B-Klassen-ID | 103 | 103 |
| C-Klassen-ID | 85 | 85 |
| D-Klassen-ID | 86 | 86 |

Das bedeutet für eine Jahresauswahl: Die Klassen-ID-Mappings können konstant bleiben, wenn die Struktur für das jeweilige Jahr bestätigt wurde. Die Gruppen-ID ist jedoch jahrabhängig und muss aus `structure/806` oder über eine eigene Jahresauswahl aufgelöst werden.

## Gruppenübersicht 2024 bis 2026

| Jahr | Gruppenname | `groupId` | Archivstatus |
| ---: | --- | ---: | --- |
| 2024 | RWK Bogen 2024 | 88 | `true` |
| 2025 | RWK Bogen 2025 | 97 | `true` |
| 2026 | RWK Bogen 2026 | 107 | `false` |

Für alle drei Jahre sind dieselben Disziplin- und Klassenwerte bestätigt:

- Disziplin: `Bogen`
- `disciplineId = 18`
- `disciplineNumber = 62`
- Gauliga `83`
- A-Klasse `84`
- B-Klasse `103`
- C-Klasse `85`
- D-Klasse `86`

## Festgestellte Daten für RWK Bogen 2026

- Account: `Schützengau Rhön-Saale`
- Dachverband: `Bayerischer Sportschützenbund e.V.`
- Gruppe: `RWK Bogen 2026`, Gruppen-ID `107`
- Disziplin: `Bogen`, Disziplin-ID `18`
- Disziplinnummer: `62`
- Keine Archivgruppe: `archiveGroupId = 0`
- Aktive Disziplin
- Maximale Ringzahl: `360`
- `3` Stammmitglieder plus `3` Zusatzmitglieder
- Bogenarten in der zusätzlichen Mitgliederliste:
  - Compound
  - Recurve
  - Langbogen
  - Blankbogen
  - Jagdbogen
  - Instinktivbogen

Die komplette Struktur bestätigt die Klassen-ID-Zuordnung:

| Klasse | Klassen-ID | Ebene |
| --- | ---: | ---: |
| Gauliga | 83 | 1 |
| A-Klasse | 84 | 2 |
| B-Klasse | 103 | 3 |
| C-Klasse | 85 | 4 |
| D-Klasse | 86 | 5 |

## Ergebnisstruktur

`turnsstatus/806/<KLASSEN_ID>/0` liefert pro Durchgang unter anderem:

- `turnNumber`: Nummer des Durchgangs
- `date`: Datum des Durchgangs
- `resultAvailable`: Ergebnis verfügbar
- `checkComplete`: Ergebnis vollständig geprüft
- `turns[].combinationId`: ID der Paarung
- `turns[].classId`: Klassen-ID
- `turns[].saved` und `turns[].checked`: Speicher- und Prüfstati
- `turns[].name.team1/team2`: Mannschaftsnamen
- `turns[].rings.team1/team2`: erzielte Ringe
- `turns[].points.pointsTeam.team1/team2`: Mannschaftspunkte
- `turns[].teamNotStarted.team1/team2`: Nicht-Start-Status
- `turns[].turnInformation`: zusätzliche Turnierinformation
- `freilos`: Mannschaften ohne Paarung

Für die C-Klasse wurde geprüft:

- fünf teilnehmende Mannschaften
- zehn Durchgänge, von `1` bis `10`
- alle zehn Durchgänge besitzen `resultsAvailable = true`
- der letzte erfasste Durchgang ist der `27. September 2026`
- jeweils Ergebnisse mit Paarungs-ID, Namen, Ringwerten und Mannschaftspunkten

Beispiel aus Durchgang 10:

| Paarung | Ringe | Mannschaftspunkte |
| --- | ---: | ---: |
| SG Oberleichtersbach 1 – SV Hubertus Zahlbach 2 | 828 : 927 | 0 : 2 |
| SG Geroda 1 – SV Bavaria Thulba 1 | 932 : 892 | 2 : 0 |
| Freilos | – | SSV 1911 Nüdlingen 2 |

## Datenanzeige

Die Benutzeroberfläche bietet eine reine Einzelschützenwertung. Ausgewählt werden Jahr und Klasse. Die geschossene Gruppe wird pro Schütze in der Tabelle angezeigt. Mitgliedsnummer und Gesamtringe können über ein Häkchen in der Kopfzeile ein- oder ausgeblendet werden.

Die HTML-Seite bietet zusätzlich folgende Auswahlmöglichkeiten:

- Liga: Erwachsene oder Schüler
- Jahr: entsprechend der ausgewählten Liga
- Klasse: Klassen der ausgewählten Liga
- Details: Mitgliedsnummer und Gesamtringe optional anzeigen

Einzelschützen werden über den POST-Endpunkt `/api/v1/public/list/singlelist` geladen.

Die Seite zeigt die komplette serverseitige Einzelrangliste der ausgewählten Klasse, nicht nur die besten fünf. Die Antwort enthält unter anderem `rank`, `firstName`, `lastName`, `memberNumber`, `team`, `average`, `rings`, `count` und `classId`.

Die Bogenart wird nicht aus der Mitgliedsstammdatei abgeleitet, sondern aus den abgeschlossenen Wettkämpfen:

1. `/api/v1/public/completedcompetitions/806/<DISZIPLIN_ID>/<GRUPPEN_ID>/<KLASSEN_ID>/null/null/0/false` liefert alle Durchgänge und Paarungs-IDs.
2. `/api/v1/public/competitiondetails/806/<COMBINATION_ID>/true` liefert für beide Teams die Teilnehmer mit `passNo`, `score` und `additionalInfo`.
3. Das Feld `addInfoArr` ordnet `additionalInfo` der Bogenart zu, zum Beispiel `23 = Recurve` oder `21 = Compound`.
4. Die Ergebnisse werden je Mitgliedsnummer gezählt: `Recurve: 8`, `Compound: 2` usw.

Damit lässt sich erkennen, welcher Schütze bei welchen Wettkämpfen mit welchem Bogen geschossen hat. Ein Schütze kann mehrere Bogenarten mit getrennten Anzahlen haben.

Für jeden Einzelschützen wird außerdem die Summe der gezählten Bogenverwendungen mit der Gesamtanzahl seiner abgeschlossenen Wettkämpfe (`WK`) verglichen:

- Stimmen beide Werte überein, bleibt der Name normal dargestellt.
- Stimmen sie nicht überein, wird der Name rot hervorgehoben.
- Die Markierung weist auf fehlende, nicht zuordenbare oder zusätzliche Bogenangaben hin.

Zusätzliche Kontrollmeldungen in der Einzelschützenansicht:

- **Bogenwechsel:** Wird für einen Schützen mehr als eine Bogenart in den abgeschlossenen Wettkampfdetails erkannt, erscheint eine Regelproblem-Meldung.
- **Aushelfen nach oben:** Einsätze des Schützen in einer höheren Wertigkeitsklasse werden je Bogenart gezählt.
- **Aushelfen nach unten:** Einsätze in einer niedrigeren Wertigkeitsklasse werden als Regelproblem angezeigt.
- **Höchstzahlen:** Allgemein sind maximal drei Einsätze in höherwertigen Klassen erlaubt. Für einen Schützen aus der B-Klasse gilt der engere Grenzwert von maximal zwei Einsätzen in A-Klasse oder Gauliga.
- **WK-Abweichung:** Die Summe der Bogenverwendungen wird mit `WK` verglichen. Abweichungen werden als Hinweis angezeigt.

Die Farbkennzeichnung ist:

- Grün/`OK`: keine erkannte Auffälligkeit
- Gelb: Hinweis, zum Beispiel Reserve- oder WK-Abweichung
- Rot: Bogenwechsel, zu viele Aushelfen oder Aushelfen in eine niedrigere Klasse

Beispiel für eine Abweichung:

- Willi Wolf hat in der Einzelrangliste `WK = 8`.
- Die Wettbewerbdetails enthalten ihn in sieben regulären Durchgängen mit `additionalInfo = 21` beziehungsweise `Compound`.
- Für Durchgang 7 liefert die Einzelergebnisabfrage `reserve = "1"`.
- Diese Reserve-Teilnahme erscheint in der normalen Paarungsdetailliste nicht als Stammschütze.
- Die Bogenzählung lautet daher `Compound: 7`, während `WK = 8` lautet.
- Diese Abweichung ist keine fehlerhafte Bogenangabe, sondern ein Hinweis auf eine Reserve- oder Ersatzteilnahme.

Der API-Key wird nicht abgefragt oder in der Oberfläche eingegeben. Für lokale Konfigurationen kann `config.js` aus `config.example.js` erzeugt werden. Die Datei `config.js` ist in `.gitignore` ausgeschlossen und darf keinen API-Key ins Repository übernehmen.

## Schülerliga

Die Schülerliga ist eine eigene Struktur unter einer eigenen Gruppe. Sie darf nicht mit den Erwachsenenklassen derselben Jahresgruppe vermischt werden.

Aktuell existieren 2026 zwei Schülerklassen:

| Klasse | Klassen-ID `rwkId` | Ebene |
| --- | ---: | ---: |
| Schüler-Liga | 98 | 1 |
| Schüler A-Klasse 1 | 99 | 2 |

Für `RWK Bogen Schüler 2026` gilt:

- Gruppe: `RWK Bogen Schüler 2026`
- `groupId = 106`
- `isArchived = false`
- Disziplin: `Bogen Schüler`
- `disciplineId = 21`
- `disciplineNumber = 62`
- `archiveGroupId = 0`

Die Listen-URLs werden mit denselben HTML-Parametern aufgebaut:

```text
/online/listen/806
  ?sel_group_id=106
  &sel_discipline_id=21
  &sel_class_id=<SCHUELER_KLASSEN_ID>
  &showCombined=0
```

Aktuell:

```text
Schüler-Liga:
sel_class_id=98

Schüler A-Klasse 1:
sel_class_id=99
```

Die API-Endpunkte folgen denselben Pfadmustern wie bei den Erwachsenen:

| Zweck | Schüler-Liga | Schüler A-Klasse 1 |
| --- | --- | --- |
| Teilnehmer, aktive Gruppe | `/api/v1/public/competitors/806/98/0` | `/api/v1/public/competitors/806/99/0` |
| Durchgangstatus, aktive Gruppe | `/api/v1/public/turnsstatus/806/98/0` | `/api/v1/public/turnsstatus/806/99/0` |
| Einzelergebnisse | `/api/v1/public/singleturnresults/806/62/106/21/98/10` | `/api/v1/public/singleturnresults/806/62/106/21/99/10` |
| Zusatzinformationen | `/api/v1/public/list/additionalinfo/806/106/21` | `/api/v1/public/list/additionalinfo/806/106/21` |
| Disziplinmetadaten | `/api/v1/public/discipline/806/21/106` | `/api/v1/public/discipline/806/21/106` |
| Abgeschlossene Wettkämpfe | `/api/v1/public/completedcompetitions/806/21/106/98/null/null/0/false` | `/api/v1/public/completedcompetitions/806/21/106/99/null/null/0/false` |

Die Aufrufe mit der konkreten Gruppe `106` und mit `0` sind nicht identisch:

- Bei `competitors/806/98/0` und `turnsstatus/806/98/0` wird die aktive 2026er Schülerliga aufgelöst.
- Bei `competitors/806/98/106` und `turnsstatus/806/98/106` wurden bisher leere Daten geprüft.
- `/discipline/806/21/0` löst ebenfalls die aktive 2026er Schülerdisziplin auf; das Ergebnis enthält `discipline_group_id = 106`.

Die aktiven 2026er Schülerligadaten liefern mit Gruppe `0`:

- fünf teilnehmende Mannschaften
- zehn Durchgänge, vom `12. April 2026` bis zum `27. September 2026`
- `resultsAvailable = true` für alle zehn Durchgänge

Die teilnehmenden Mannschaften sind:

- SV Hubertus Stangenroth 1
- SV Hubertus Stangenroth 2
- SV Hubertus Zahlbach 1
- SV Wermerichshausen 1
- SV Wermerichshausen 2

Durchgang 10 enthält zum Beispiel:

| Paarung | Ringe | Mannschaftspunkte |
| --- | ---: | ---: |
| SV Hubertus Zahlbach 1 – SV Wermerichshausen 2 | 771 : 794 | 0 : 2 |
| SV Hubertus Stangenroth 1 – SV Hubertus Stangenroth 2 | 882 : 805 | 2 : 0 |
| Freilos | – | SV Wermerichshausen 1 |

Für die Einzelergebnisabfrage ist die konkrete Struktur wichtiger als `0`:

```text
/api/v1/public/singleturnresults/806/62/106/21/98/10
```

Das Ergebnis enthält unter anderem Einzelschützen mit Mitgliedsnummer, Name, Mannschaft und Bogenart. Beispiel:

| Platz | Schütze | Mannschaft | Ergebnis | Bogenart |
| ---: | --- | --- | ---: | --- |
| 1 | Tizian Keßler | SV Hubertus Stangenroth 1 | 321 | Compound |
| 2 | Jana Härterich | SV Hubertus Stangenroth 2 | 315 | Recurve |
| 3 | Theo Kleinhenz | SV Hubertus Stangenroth 1 | 296 | Recurve |

## Beispiel Schülerliga 2025

Für die 2025er Schüler-Liga gilt:

- Gruppe: `RWK Bogen Schüler 2025`
- `groupId = 98`
- `isArchived = true`
- Disziplin: `Bogen Schüler`
- `disciplineId = 21`
- `disciplineNumber = 62`
- `archiveGroupId = 98`
- Klassen-ID der Schüler-Liga: `98`

Die Listen-URL lautet:

```text
/online/listen/806
  ?sel_group_id=98
  &sel_discipline_id=21
  &sel_class_id=98
  &showCombined=0
```

Die relevanten Endpunkte sind:

| Zweck | 2025er Endpunkt |
| --- | --- |
| Teilnehmer | `/api/v1/public/competitors/806/98/98` |
| Durchgangstatus | `/api/v1/public/turnsstatus/806/98/98` |
| Einzelergebnisse | `/api/v1/public/singleturnresults/806/62/98/21/98/10` |
| Zusatzinformationen | `/api/v1/public/list/additionalinfo/806/98/21` |
| Disziplinmetadaten | `/api/v1/public/discipline/806/21/98` |
| Abgeschlossene Wettkämpfe | `/api/v1/public/completedcompetitions/806/21/98/98/null/null/0/false` |

Die Schüler-Liga 2025 enthält fünf Mannschaften:

- SV Bavaria Thulba 2
- SV Hubertus Stangenroth 1
- SV Hubertus Zahlbach 1
- SV Wermerichshausen 1
- SV Wermerichshausen 2

Der Durchgangstatus enthält zehn Durchgänge, vom `13. April 2025` bis zum `28. September 2025`. Alle Durchgänge wurden als verfügbar gemeldet.

Durchgang 10 enthält zum Beispiel:

| Paarung | Ringe | Mannschaftspunkte |
| --- | ---: | ---: |
| SV Hubertus Stangenroth 1 – SV Hubertus Zahlbach 1 | 399 : 898 | 0 : 2 |
| SV Wermerichshausen 1 – SV Wermerichshausen 2 | 803 : 732 | 2 : 0 |
| Freilos | – | SV Bavaria Thulba 2 |

Die Disziplinmetadaten unterscheiden sich in einem Wert von der Erwachsenen-Bogenliga: Bei der Schülerdisziplin ist `team_not_started_type = 1`.

## Schülergruppen nach Jahr

| Jahr | Gruppenname | `groupId` | Klassen |
| ---: | --- | ---: | --- |
| 2023 | RWK Bogen Schüler 2023 | 80 | Schüler-Liga `98`, Schüler A-Klasse 1 `99` |
| 2024 | RWK Bogen Schüler 2024 | 89 | Schüler-Liga `98`, Schüler A-Klasse 1 `99` |
| 2025 | RWK Bogen Schüler 2025 | 98 | Schüler-Liga `98`, Schüler A-Klasse 1 `99` |
| 2026 | RWK Bogen Schüler 2026 | 106 | Schüler-Liga `98`, Schüler A-Klasse 1 `99` |

Bei älteren Schülergruppen können zusätzliche Klassen vorhanden sein. Die Struktur ist daher maßgeblich: Nicht jede historische Schülergruppe hat dieselbe Anzahl von Klassen.

## Pressebericht für die Saale-Zeitung (`bericht.html`)

Für die Meldung an die Saale-Zeitung gibt es die Seite `bericht.html` (Link „Pressebericht“ in `index.html`). Sie erzeugt den Bericht als Webansicht, als Word-Dokument (`.docx`) und übergibt ihn auf Wunsch an Outlook.

### Aufbau des Berichts

- Ausgewählt werden Jahr und Runde (Durchgang). Standard ist die neueste Runde des neuesten Jahres.
- Für jede Klasse mit Ergebnissen in dieser Runde entsteht ein Abschnitt in dieser Reihenfolge:
  `Gau-Liga:`, `A-Klasse:`, `B-Klasse:`, `C-Klasse:`, `D-Klasse:`, `Schüler-Liga:`, `Schüler A1-Klasse:`.
- Je Klasse werden die drei besten Einzelschützen der Runde aufgeführt:
  `Einzel: Nachname, Vorname (Bogenart): Ringe (Ort); …`
- Sortierung: Ringe absteigend, bei Gleichstand Nachname und danach Vorname alphabetisch.
- Titel und Dateiname: `<Runde>. Rundenwettkampf` bzw. `<Runde>. Rundenwettkampf.docx`.
- Grundlage sind die abgeschlossenen Wettkämpfe der Runde:
  - `completedcompetitions/806/<DISZIPLIN_ID>/<GRUPPEN_ID>/<KLASSEN_ID>/null/null/0/false` liefert die Durchgänge mit ihren Paarungen (`combinationId`).
  - `competitiondetails/806/<COMBINATION_ID>/true` liefert die Einzelschützen mit Ringen, Bogenart (`additionalInfo` → `addInfoArr`) und Mannschaftsnamen.
- Vereins-Kurzname: erster Treffer aus der Liste `VEREIN_KURZNAMEN` in `bericht-logik.js` (entspricht der bisherigen Excel-Tabelle „Tabelle5“): Elfershausen, Eltingshausen, Geroda, Maßbach, Neuwirtshaus, Nüdlingen, Oberleichtersbach, Poppenlauer, Premich, Reiterswiesen, Stangenroth, Thulba, Wermerichshausen, Zahlbach, Poppenroth.
- Klassen ohne Ergebnisse in der Runde stehen nicht im Word-Dokument; die Webansicht nennt sie als Hinweis.

Abgleich mit den bisherigen Berichten 2026: Die Runden 3, 6 und 8 sind textgleich. Die übrigen Abweichungen betreffen Fälle, in denen sich die API-Daten später geändert haben (z. B. 1. und 2. Runde Gau-Liga) oder in denen damals Klassen fehlten (4./5. Runde Gau-Liga, 7. Runde Schüler A1-Klasse).

### Webansicht und Word-Datei

- `bericht.html` zeigt den Bericht als Webansicht im Layout des Word-Dokuments.
- „Word-Datei herunterladen (.docx)“ erzeugt das Dokument direkt im Browser (`bericht-docx.js`). Die Formatvorlagen kommen aus `bericht-vorlage.js` (entnommen aus `8. Rundenwettkampf.docx`), damit Word die gleiche Formatierung zeigt.
- „Berichtstext kopieren“ kopiert den Text (für E-Mail-Programme oder Textbausteine).

### „In Outlook öffnen“ (lokaler Outlook-Helfer)

Ein Browser kann allein keine E-Mail mit Anhang in Outlook anlegen. Dafür gibt es den lokalen Helfer `outlook-helfer.ps1`:

1. `Outlook-Helfer.cmd` doppelklicken. Der Helfer läuft danach versteckt im Hintergrund und lauscht nur auf `127.0.0.1:17865`.
2. In `bericht.html` auf „In Outlook öffnen (mit Anhang)“ klicken. Outlook öffnet eine neue E-Mail (Standard-Empfänger `sport@saale-zeitung.de`) mit dem Word-Dokument als Anhang. Empfänger, Betreff und Nachricht sind in der Seite änderbar.
3. Die E-Mail wird nicht automatisch versendet – bitte in Outlook prüfen und selbst absenden.

Weitere Dateien:

| Datei | Zweck |
| --- | --- |
| `Outlook-Helfer.cmd` | startet den Helfer im Hintergrund |
| `Outlook-Helfer beenden.cmd` | beendet den Helfer |
| `Outlook-Helfer Autostart.cmd` | richtet den Autostart ein (Verknüpfung im Autostart-Ordner) bzw. entfernt ihn beim erneuten Aufruf wieder |

Voraussetzungen: Windows mit klassischem Outlook (wird über COM angesprochen) und PowerShell. Der Helfer legt die Dokumente unter `%LOCALAPPDATA%\RWK-Bericht\` ab; ältere als 14 Tage werden beim Start entfernt. Ist Outlook nicht geöffnet, startet der Helfer es. Läuft der Helfer nicht, zeigt die Seite einen Hinweis und der Download bleibt verfügbar.

Optionale Einstellungen in `config.js` (siehe `config.example.js`):

| Einstellung | Standard |
| --- | --- |
| `RWK_PRESSE_CONFIG.empfaenger` | `sport@saale-zeitung.de` |
| `RWK_PRESSE_CONFIG.betreff` | `Ergebnisse {runde}. Rundenwettkampf Bogen {jahr}` |
| `RWK_PRESSE_CONFIG.nachricht` | Begrüßungstext mit `{runde}` und `{jahr}` |
| `RWK_PRESSE_CONFIG.helferUrl` | `http://127.0.0.1:17865` |

Platzhalter in `betreff` und `nachricht`: `{runde}`, `{jahr}`, `{datum}`, `{titel}`.

Kleine, netzwerkfreie Tests für Logik und Word-Erzeugung: `node tests/bericht-logik.test.cjs`.