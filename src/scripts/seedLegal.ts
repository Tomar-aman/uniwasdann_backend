import mongoose from "mongoose";
import { env } from "../config/env";
import { connectDb } from "../db";
import { Setting } from "../models";
import { cleanHtml } from "../utils/sanitize";
import { legalKey, LegalSlug } from "../utils/contentPages";

/**
 * Starter texts for "Datenschutz & AGB" and "Impressum", written for what the app, admin panel and API really do.
 * Placeholders are in [brackets] and bold – replace them in the admin panel (Legal pages) before going live.
 * Only fills pages whose content is still empty. `--force` overwrites.
 *
 * Not legal advice: have the final texts checked by a lawyer.
 */

const P = (s: string) => `<strong>[${s}]</strong>`;
const COMPANY = P("Firmenname inkl. Rechtsform");
const ADDRESS = `${P("Straße Hausnummer")}<br>${P("PLZ Ort")}<br>Deutschland`;

const imprint = `
<h3>Angaben gemäß § 5 DDG</h3>
<p>${COMPANY}<br>${ADDRESS}</p>
<p><strong>Vertreten durch:</strong><br>${P("Name der Geschäftsführung / des Inhabers")}</p>

<h3>Kontakt</h3>
<p>Telefon: ${P("Telefonnummer")}<br>E-Mail: ${P("E-Mail-Adresse")}</p>

<h3>Registereintrag</h3>
<p>Eintragung im Handelsregister.<br>Registergericht: ${P("Amtsgericht")}<br>Registernummer: ${P("HRB-Nummer")}</p>
<p><em>(Abschnitt entfernen, falls kein Registereintrag besteht.)</em></p>

<h3>Umsatzsteuer-ID</h3>
<p>Umsatzsteuer-Identifikationsnummer gemäß § 27a Umsatzsteuergesetz:<br>${P("DE123456789")}</p>

<h3>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h3>
<p>${P("Vor- und Nachname")}<br>${ADDRESS}</p>

<h3>Inhalte der Unternehmen</h3>
<p>Unternehmensprofile und Stellenanzeigen in der App werden von den jeweiligen Unternehmen selbst erstellt und gepflegt. Für diese Inhalte ist das jeweilige Unternehmen verantwortlich. Wenn uns rechtswidrige Inhalte bekannt werden, entfernen wir sie umgehend. Hinweise darauf nehmen wir gerne über die oben genannten Kontaktdaten entgegen.</p>

<h3>Haftung für Links</h3>
<p>Die App enthält Links zu externen Websites Dritter (z. B. Websites der Unternehmen, YouTube). Auf deren Inhalte haben wir keinen Einfluss; für sie ist stets der jeweilige Anbieter oder Betreiber verantwortlich. Bei Bekanntwerden von Rechtsverletzungen entfernen wir derartige Links umgehend.</p>

<h3>Verbraucherstreitbeilegung</h3>
<p>Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
`;

const privacy = `
<h3>Teil A – Datenschutzerklärung</h3>
<p>Mit dieser Datenschutzerklärung informieren wir dich darüber, welche personenbezogenen Daten wir bei der Nutzung der „Uni was dann?“-App, des Admin-Bereichs für Unternehmen und unserer Server verarbeiten.</p>

<h3>1. Verantwortlicher</h3>
<p>${COMPANY}<br>${ADDRESS}<br>E-Mail: ${P("E-Mail-Adresse")}<br>Telefon: ${P("Telefonnummer")}</p>
<p>Datenschutzbeauftragter: ${P("Name und Kontakt – nur falls benannt, sonst Satz entfernen")}</p>

<h3>2. Nutzung der App ohne Anmeldung</h3>
<p>Die Suche nach Unternehmen und Jobs ist ohne Registrierung möglich. Wir erstellen keine Nutzerprofile, verwenden keine Analyse- oder Tracking-Werkzeuge und zeigen keine Werbung von Werbenetzwerken an.</p>
<p><strong>Server-Zugriffe:</strong> Damit Inhalte geladen werden können, ruft die App Daten von unserem Server ab. Dabei wird technisch bedingt deine IP-Adresse übertragen. Wir nutzen sie nur, um die Anfrage zu beantworten und um Missbrauch (z. B. massenhafte Anfragen) abzuwehren. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO; unser berechtigtes Interesse ist ein sicherer und stabiler Betrieb.</p>
<p><strong>Daten auf deinem Gerät:</strong> Deine ausgewählte Stadt, deine Favoriten (Jobs und Unternehmen) und der Hinweis, dass du den Startbildschirm bereits gesehen hast, werden ausschließlich lokal auf deinem Gerät gespeichert und nicht an uns übertragen. Du kannst sie jederzeit löschen, indem du die App-Daten löschst oder die App deinstallierst (§ 25 Abs. 2 Nr. 2 TDDDG).</p>

<h3>3. Kontaktformular</h3>
<p>Wenn du uns über das Kontaktformular schreibst, verarbeiten wir die Angaben Unternehmen, E-Mail-Adresse, Telefonnummer und – falls angegeben – deine Beschreibung. Zusätzlich speichern wir Zeitpunkt, IP-Adresse und die technische Kennung deiner App bzw. deines Browsers (User-Agent), um Missbrauch nachvollziehen zu können. Über neue Anfragen werden wir per E-Mail benachrichtigt.</p>
<p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, soweit deine Anfrage auf einen Vertrag (z. B. einen Tarif) gerichtet ist, im Übrigen Art. 6 Abs. 1 lit. f DSGVO (Beantwortung von Anfragen). Wir löschen die Daten, sobald deine Anfrage abschließend bearbeitet ist und keine gesetzlichen Aufbewahrungspflichten entgegenstehen; spätestens nach ${P("z. B. 12 Monaten")}.</p>

<h3>4. Zugang für Unternehmen</h3>
<p>Unternehmenszugänge werden von uns angelegt; eine Selbstregistrierung gibt es nicht. Für den Zugang verarbeiten wir die E-Mail-Adresse, ein Passwort (nur als sicherer, verschlüsselter Hash gespeichert – wir kennen dein Passwort nicht), den Zeitpunkt der letzten Anmeldung und den Kontostatus. Bei der Einrichtung erhältst du eine Willkommens-E-Mail mit deinen Zugangsdaten. Wenn du „Passwort vergessen“ nutzt, senden wir dir einen Link, der 60 Minuten gültig ist.</p>
<p>Wählst du in der App „Angemeldet bleiben“, wird ein Anmelde-Token im geschützten Speicher deines Geräts (Keychain/Keystore) abgelegt. Im Web-Admin-Bereich werden das Anmelde-Token und die gewählte Sprache im lokalen Speicher deines Browsers gespeichert. Mit dem Abmelden wird das Token gelöscht.</p>
<p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Vertrag). Die Daten werden gelöscht, wenn der Zugang beendet wird, soweit keine gesetzlichen Aufbewahrungspflichten bestehen.</p>

<h3>5. Unternehmensprofile und Stellenanzeigen</h3>
<p>Unternehmen veröffentlichen in der App ein Profil (Name, Logo, Kontaktdaten wie E-Mail, Telefon, Mobilnummer, Website und Adresse, Beschreibung, Bilder, Dokumente und YouTube-Videos) sowie Stellenanzeigen. Diese Angaben sind öffentlich für alle Nutzer der App sichtbar. Enthalten sie personenbezogene Daten (z. B. Name und Durchwahl einer Ansprechperson oder Fotos von Mitarbeitenden), ist das jeweilige Unternehmen dafür verantwortlich, dass es diese Daten veröffentlichen darf.</p>
<p>Unternehmensprofile können in Werbemitteln auch über einen QR-Code aufgerufen werden.</p>
<p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Vertrag mit dem Unternehmen). Gelöschte Profile und Anzeigen werden sofort aus der App entfernt und zunächst für eine mögliche Wiederherstellung aufbewahrt; endgültig gelöscht werden sie nach ${P("z. B. 6 Monaten")}.</p>
<p><strong>Kontakt zu Unternehmen:</strong> Tippst du auf „Anrufen“, „E-Mail“ oder einen Website-Link, öffnet die App deine Telefon-, E-Mail- bzw. Browser-App. Die weitere Kommunikation findet direkt zwischen dir und dem Unternehmen statt; wir erhalten davon keine Kenntnis. Bewerbungen werden nicht über unsere App oder unsere Server übermittelt.</p>

<h3>6. YouTube-Videos</h3>
<p>Unternehmen können YouTube-Videos verlinken. Um Titel und Vorschaubild anzuzeigen, ruft die App diese Informationen bei YouTube ab (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland). Dabei werden deine IP-Adresse und technische Gerätedaten an Google übertragen; eine Übermittlung in die USA ist möglich. Google ist unter dem EU-US Data Privacy Framework zertifiziert. Tippst du auf ein Video, wird es in der YouTube-App oder im Browser geöffnet; dort gilt die Datenschutzerklärung von Google: <a href="https://policies.google.com/privacy">policies.google.com/privacy</a>.</p>
<p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO; unser berechtigtes Interesse ist eine ansprechende Darstellung der Unternehmensvideos.</p>

<h3>7. Empfänger und Dienstleister</h3>
<p>Wir setzen sorgfältig ausgewählte Dienstleister ein, die Daten nur in unserem Auftrag und nach unserer Weisung verarbeiten (Art. 28 DSGVO):</p>
<ul>
<li>Hosting der App-Server: ${P("Hosting-Anbieter, Sitz, Serverstandort")}</li>
<li>Datenbank: MongoDB Atlas, MongoDB Ltd., Dublin, Irland – Serverstandort: ${P("Region des Clusters, z. B. Frankfurt")}</li>
<li>E-Mail-Versand: ${P("E-Mail-/SMTP-Anbieter, Sitz")}</li>
</ul>
<p>Sofern ein Dienstleister Daten außerhalb der EU bzw. des EWR verarbeitet, erfolgt dies nur auf Grundlage eines Angemessenheitsbeschlusses (z. B. EU-US Data Privacy Framework) oder von EU-Standardvertragsklauseln.</p>

<h3>8. Berechtigungen der App</h3>
<p>Die App benötigt Internetzugriff. Wenn du als Unternehmen Logo, Bilder oder Dokumente hochlädst, öffnet die App die Dateiauswahl deines Systems; es werden nur die Dateien übertragen, die du ausdrücklich auswählst. Auf deinen Standort, deine Kontakte, die Kamera oder das Mikrofon greift die App nicht zu.</p>

<h3>9. Datensicherheit</h3>
<p>Die Übertragung zwischen App und Server erfolgt verschlüsselt (TLS/HTTPS). Passwörter werden ausschließlich als Hash gespeichert. Der Zugriff auf Verwaltungsfunktionen ist auf berechtigte Personen beschränkt.</p>

<h3>10. Deine Rechte</h3>
<p>Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO (Art. 21). Eine erteilte Einwilligung kannst du jederzeit mit Wirkung für die Zukunft widerrufen. Wende dich dazu an die oben genannten Kontaktdaten.</p>
<p>Du hast außerdem das Recht, dich bei einer Datenschutz-Aufsichtsbehörde zu beschweren, z. B. bei der für unseren Sitz zuständigen Behörde: ${P("zuständige Landesdatenschutzbehörde")}.</p>
<p>Eine automatisierte Entscheidungsfindung einschließlich Profiling findet nicht statt. Die Bereitstellung deiner Daten ist weder gesetzlich noch vertraglich vorgeschrieben; ohne die Pflichtangaben im Kontaktformular können wir deine Anfrage jedoch nicht bearbeiten.</p>

<h3>Teil B – Allgemeine Geschäftsbedingungen (AGB)</h3>

<h3>§ 1 Geltungsbereich</h3>
<p>(1) Diese AGB gelten für alle Verträge zwischen ${COMPANY} („Anbieter“) und Unternehmen über die Präsentation von Unternehmensprofilen und Stellenanzeigen in der „Uni was dann?“-App („Kunde“).</p>
<p>(2) Das Angebot richtet sich ausschließlich an Unternehmer im Sinne von § 14 BGB, nicht an Verbraucher.</p>
<p>(3) Abweichende Bedingungen des Kunden gelten nur, wenn der Anbieter ihnen ausdrücklich schriftlich zustimmt.</p>

<h3>§ 2 Leistungen</h3>
<p>(1) Der Anbieter stellt dem Kunden einen Zugang zur Verfügung, mit dem der Kunde ein Unternehmensprofil und – je nach Tarif – Stellenanzeigen in der App veröffentlichen und pflegen kann.</p>
<p>(2) Der genaue Leistungsumfang ergibt sich aus dem gewählten Tarif, wie er auf der Preisseite der App bzw. im Angebot beschrieben ist.</p>
<p>(3) Die Nutzung der App zur Suche nach Unternehmen und Jobs ist für Besucher kostenlos. Ein Anspruch auf eine bestimmte Anzahl von Aufrufen, Kontakten oder Bewerbungen besteht nicht.</p>
<p>(4) Der Anbieter bemüht sich um eine möglichst unterbrechungsfreie Verfügbarkeit, schuldet aber keine ständige Verfügbarkeit. Wartungsarbeiten werden nach Möglichkeit angekündigt.</p>

<h3>§ 3 Vertragsschluss</h3>
<p>(1) Die Darstellung der Tarife in der App ist kein bindendes Angebot. Der Kunde kann über das Kontaktformular oder die angegebenen Kontaktwege sein Interesse an einem Tarif mitteilen.</p>
<p>(2) Der Vertrag kommt zustande, wenn der Anbieter die Bestellung des Kunden in Textform bestätigt oder den Zugang freischaltet.</p>

<h3>§ 4 Preise und Zahlung</h3>
<p>(1) Es gelten die bei Vertragsschluss vereinbarten Preise. Alle Preise verstehen sich ${P("zzgl. / inkl.")} der gesetzlichen Umsatzsteuer.</p>
<p>(2) Die Vergütung wird ${P("monatlich im Voraus")} in Rechnung gestellt und ist innerhalb von ${P("14")} Tagen nach Rechnungsstellung ohne Abzug fällig.</p>
<p>(3) Gerät der Kunde mit der Zahlung in Verzug, darf der Anbieter das Profil und die Anzeigen des Kunden nach vorheriger Ankündigung bis zum Zahlungseingang deaktivieren.</p>

<h3>§ 5 Laufzeit und Kündigung</h3>
<p>(1) Der Vertrag läuft ${P("auf unbestimmte Zeit / Mindestlaufzeit von X Monaten")}.</p>
<p>(2) Er kann von beiden Seiten mit einer Frist von ${P("einem Monat zum Monatsende")} in Textform gekündigt werden. Ein Wechsel des Tarifs ist ${P("jederzeit zum nächsten Abrechnungszeitraum")} möglich.</p>
<p>(3) Das Recht zur außerordentlichen Kündigung aus wichtigem Grund bleibt unberührt.</p>
<p>(4) Mit Vertragsende werden Profil und Anzeigen des Kunden aus der App entfernt und der Zugang deaktiviert.</p>

<h3>§ 6 Pflichten des Kunden und Inhalte</h3>
<p>(1) Der Kunde ist für alle Inhalte, die er einstellt (Texte, Logos, Bilder, Dokumente, Videos, Stellenanzeigen), allein verantwortlich. Er sichert zu, dass die Inhalte zutreffend sind und keine Rechte Dritter (insbesondere Urheber-, Marken- und Persönlichkeitsrechte) oder gesetzliche Vorschriften verletzen.</p>
<p>(2) Stellenanzeigen müssen den Vorgaben des Allgemeinen Gleichbehandlungsgesetzes (AGG) entsprechen und sich auf tatsächlich zu besetzende Stellen beziehen.</p>
<p>(3) Veröffentlicht der Kunde personenbezogene Daten (z. B. von Ansprechpersonen oder Mitarbeitenden), stellt er sicher, dass hierfür eine Rechtsgrundlage besteht.</p>
<p>(4) Der Kunde hält seine Zugangsdaten geheim und informiert den Anbieter unverzüglich, wenn er einen Missbrauch vermutet.</p>
<p>(5) Der Anbieter darf Inhalte, die gegen diese Pflichten verstoßen, ohne vorherige Ankündigung deaktivieren oder entfernen. Der Kunde stellt den Anbieter von Ansprüchen Dritter frei, die auf einer schuldhaften Verletzung dieser Pflichten beruhen.</p>

<h3>§ 7 Nutzungsrechte</h3>
<p>Der Kunde räumt dem Anbieter für die Dauer des Vertrags das einfache, unentgeltliche Recht ein, die eingestellten Inhalte in der App, im zugehörigen Admin-Bereich und in daraus erzeugten QR-Codes zu speichern, technisch anzupassen (z. B. Bildgröße) und öffentlich zugänglich zu machen.</p>

<h3>§ 8 Haftung</h3>
<p>(1) Der Anbieter haftet unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei der Verletzung von Leben, Körper oder Gesundheit sowie nach dem Produkthaftungsgesetz.</p>
<p>(2) Bei leicht fahrlässiger Verletzung wesentlicher Vertragspflichten (Pflichten, deren Erfüllung die ordnungsgemäße Durchführung des Vertrags überhaupt erst ermöglicht und auf deren Einhaltung der Kunde regelmäßig vertrauen darf) ist die Haftung auf den vertragstypischen, vorhersehbaren Schaden begrenzt. Im Übrigen ist die Haftung für leichte Fahrlässigkeit ausgeschlossen.</p>
<p>(3) Der Anbieter haftet nicht für Inhalte, die Kunden einstellen, und nicht für den Erfolg einer Stellenanzeige.</p>

<h3>§ 9 Datenschutz</h3>
<p>Der Anbieter verarbeitet personenbezogene Daten gemäß Teil A dieser Seite. Soweit der Anbieter im Auftrag des Kunden personenbezogene Daten verarbeitet, schließen die Parteien auf Wunsch einen Vertrag zur Auftragsverarbeitung nach Art. 28 DSGVO.</p>

<h3>§ 10 Änderungen der AGB</h3>
<p>Der Anbieter kann diese AGB mit Wirkung für die Zukunft ändern, soweit dies für den Kunden zumutbar ist. Änderungen werden dem Kunden mindestens sechs Wochen vor ihrem Inkrafttreten in Textform mitgeteilt. Widerspricht der Kunde nicht innerhalb dieser Frist, gelten die Änderungen als angenommen; auf diese Folge wird in der Mitteilung hingewiesen. Im Fall eines Widerspruchs kann jede Partei den Vertrag zum Zeitpunkt des Inkrafttretens kündigen.</p>

<h3>§ 11 Schlussbestimmungen</h3>
<p>(1) Es gilt das Recht der Bundesrepublik Deutschland unter Ausschluss des UN-Kaufrechts.</p>
<p>(2) Ausschließlicher Gerichtsstand für alle Streitigkeiten aus diesem Vertrag ist ${P("Ort des Firmensitzes")}, sofern der Kunde Kaufmann, juristische Person des öffentlichen Rechts oder öffentlich-rechtliches Sondervermögen ist.</p>
<p>(3) Sollten einzelne Bestimmungen unwirksam sein, bleibt die Wirksamkeit der übrigen Bestimmungen unberührt.</p>
`;

const PAGES: Record<LegalSlug, { title: string; content: string }> = {
  privacy: { title: "Datenschutz & AGB", content: privacy },
  imprint: { title: "Impressum", content: imprint },
};

(async () => {
  const force = process.argv.includes("--force");
  await connectDb(env.mongoUri);
  for (const [slug, page] of Object.entries(PAGES) as [LegalSlug, { title: string; content: string }][]) {
    const cur = await Setting.findOne({ key: legalKey(slug) }).lean();
    const hasContent = !!(cur?.value as any)?.content?.trim();
    if (hasContent && !force) { console.log(`[seed] ${slug}: already has content – skipped (use --force to overwrite)`); continue; }
    // compact whitespace between tags; run through the same sanitizer the admin panel uses
    const content = cleanHtml(page.content.replace(/>\s+</g, "><").trim());
    await Setting.findOneAndUpdate({ key: legalKey(slug) }, { value: { title: page.title, content } }, { upsert: true });
    console.log(`[seed] ${slug}: written (${content.length} chars)`);
  }
  await mongoose.disconnect();
})().catch(e => { console.error(`\n[seed] ${e instanceof Error ? e.message : e}\n`); process.exit(1); });
