/**
 * Saliohjelman arkisto.
 *
 * Luo välilehdet "Treeniloki" (yksi rivi per setti) ja "Ohjelma-arkisto".
 * Ei muuta eikä poista muita välilehtiä. Lukee välilehteä "Vuosikello".
 *
 * Käyttöönotto: valikko Saliohjelma > Näytä yhteyslinkki.
 */
var LOKI = 'Treeniloki';
var OHJELMAT = 'Ohjelma-arkisto';
var LINKKI = 'Yhteyslinkki';
var OTSIKOT = ['Tunniste', 'Päivämäärä', 'Meso', 'Viikko', 'Päivä', 'Liike', 'Liikkeen tunniste', 'Setti', 'Kg', 'Toistot'];
var SOVELLUS = 'https://ville-veikko.github.io/saliohjelma/';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Saliohjelma').addItem('Näytä yhteyslinkki', 'naytaLinkki').addToUi();
}

function avain_() {
  var p = PropertiesService.getScriptProperties();
  var a = p.getProperty('AVAIN');
  if (!a) {
    a = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    p.setProperty('AVAIN', a);
  }
  return a;
}

/**
 * Kirjoittaa yhteyslinkin omalle välilehdelleen, josta sen voi avata puhelimella
 * Sheets-sovelluksessa. Välilehden voi poistaa, kun yhteys toimii.
 */
function naytaLinkki() {
  var ui = SpreadsheetApp.getUi();
  var v = ui.prompt('Liitä verkkosovelluksen osoite', 'Uuden käyttöönoton osoite, joka päättyy /exec', ui.ButtonSet.OK_CANCEL);
  if (v.getSelectedButton() !== ui.Button.OK) return;
  var url = v.getResponseText().trim();
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
    ui.alert('Osoite ei kelpaa. Sen pitää alkaa https://script.google.com ja päättyä /exec');
    return;
  }
  var koodi = Utilities.base64EncodeWebSafe(JSON.stringify({ url: url, key: avain_() })).replace(/=+$/, '');
  var s = taulukko_().getSheetByName(LINKKI) || taulukko_().insertSheet(LINKKI, 0);
  s.getRange(1, 1).setValue('Avaa alla oleva linkki puhelimella. Älä jaa sitä muille. Poista tämä välilehti, kun yhteys toimii.');
  s.getRange(3, 1).setValue(SOVELLUS + '#yhteys=' + koodi);
  s.setColumnWidth(1, 700);
  taulukko_().setActiveSheet(s);
}

function doPost(e) {
  try {
    var p = JSON.parse(e.postData.contents);
    if (p.avain !== avain_()) return vastaa_({ ok: false, virhe: 'Väärä avain. Avaa yhteyslinkki uudelleen' });
    if (p.toiminto === 'tallenna') return vastaa_(tallenna_(p));
    if (p.toiminto === 'lue') return vastaa_(lue_());
    if (p.toiminto === 'keho') return vastaa_({ ok: true, mittaukset: keho_(taulukko_().getSheetByName('Vuosikello').getDataRange().getValues()) });
    return vastaa_({ ok: false, virhe: 'Tuntematon toiminto' });
  } catch (err) {
    return vastaa_({ ok: false, virhe: String(err) });
  }
}

function doGet() {
  return vastaa_({ ok: true });
}

function vastaa_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function taulukko_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function valilehti_(nimi, otsikot) {
  var s = taulukko_().getSheetByName(nimi);
  if (!s) {
    s = taulukko_().insertSheet(nimi, taulukko_().getNumSheets());
    // Tekstimuoto estää Sheetsiä muuttamasta "Meso 1/27" tai päivämäärän toiseksi
    s.getRange(1, 1, s.getMaxRows(), Math.min(3, otsikot.length)).setNumberFormat('@');
    s.getRange(1, 1, 1, otsikot.length).setValues([otsikot]).setFontWeight('bold');
    s.setFrozenRows(1);
  }
  return s;
}

function tallenna_(p) {
  var lukko = LockService.getScriptLock();
  lukko.waitLock(20000);
  try {
    var s = valilehti_(LOKI, OTSIKOT);
    var n = s.getLastRow() - 1;
    var vanhat = {};
    if (n > 0) s.getRange(2, 1, n, 1).getValues().forEach(function (r) { vanhat[r[0]] = true; });
    var tallessa = {};
    var uudet = [];
    (p.rivit || []).forEach(function (r) {
      tallessa[r.id] = true;
      if (!vanhat[r.id]) uudet.push([r.id, r.pvm, r.meso, r.viikko, r.paiva, r.liike, r.liikeId, r.setti, r.kg, r.toistot]);
    });
    if (uudet.length) {
      var alue = s.getRange(s.getLastRow() + 1, 1, uudet.length, OTSIKOT.length);
      s.getRange(alue.getRow(), 1, uudet.length, 3).setNumberFormat('@');
      alue.setValues(uudet);
    }
    if (p.ohjelma) {
      var o = valilehti_(OHJELMAT, ['Ohjelma', 'Tallennettu', 'Meso']);
      var teksti = JSON.stringify(p.ohjelma);
      var viim = o.getLastRow();
      if (viim < 2 || o.getRange(viim, 1).getValue() !== teksti) {
        o.appendRow([teksti, new Date().toISOString(), p.ohjelma.meso]);
      }
    }
    SpreadsheetApp.flush();
    return { ok: true, tallessa: Object.keys(tallessa) };
  } finally {
    lukko.releaseLock();
  }
}

function lue_() {
  var s = taulukko_().getSheetByName(LOKI);
  var rivit = !s || s.getLastRow() < 2 ? [] : s.getRange(2, 1, s.getLastRow() - 1, OTSIKOT.length).getValues()
    .filter(function (r) { return r[0]; })
    .map(function (r) {
      return { id: String(r[0]), pvm: String(r[1]), meso: String(r[2]), viikko: Number(r[3]), paiva: Number(r[4]), liike: String(r[5]), liikeId: String(r[6]), setti: Number(r[7]), kg: Number(r[8]), toistot: Number(r[9]) };
    });
  var o = taulukko_().getSheetByName(OHJELMAT);
  var ohjelma = !o || o.getLastRow() < 2 ? null : JSON.parse(o.getRange(o.getLastRow(), 1).getValue());
  return { ok: true, rivit: rivit, ohjelma: ohjelma };
}

/** Vuosikello: A = vuosi tai kuukausi, B = viikko, I = paino, J = rasva, M = lihasmassa */
function keho_(rivit) {
  var vuosi = null;
  var tulos = [];
  var luku = function (v) { return typeof v === 'number' && isFinite(v) && v > 0 ? v : null; };
  rivit.forEach(function (r) {
    if (typeof r[0] === 'number' && r[0] >= 2000 && r[0] < 2100) vuosi = r[0];
    var vko = luku(r[1]);
    var paino = luku(r[8]), rasva = luku(r[9]), lihas = luku(r[12]);
    if (!vuosi || !vko || (paino === null && rasva === null && lihas === null)) return;
    var ma = new Date(Date.UTC(vuosi, 0, 4));
    ma.setUTCDate(4 - ((ma.getUTCDay() || 7) - 1) + (vko - 1) * 7);
    // Vain toteutuneet viikot, ei tulevien viikkojen ennusteita
    if (ma.getTime() > Date.now()) return;
    tulos.push({ pvm: vuosi + '-' + ('0' + (ma.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + ma.getUTCDate()).slice(-2), paino: paino, rasva: rasva === null ? null : Math.round(rasva * 1000) / 10, lihas: lihas });
  });
  return tulos;
}
