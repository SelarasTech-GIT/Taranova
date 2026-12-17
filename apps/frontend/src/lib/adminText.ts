import { useSyncExternalStore } from "react";

/**
 * Bahasa tampilan dashboard admin (terpisah dari bahasa konten yang diedit).
 * Disimpan per browser; bawaan Jerman.
 */
export type AdminLang = "de" | "en";
const KEY = "taranova-admin-lang";
const listeners = new Set<() => void>();

export function getAdminLang(): AdminLang {
  try { return localStorage.getItem(KEY) === "en" ? "en" : "de"; } catch { return "de"; }
}
export function setAdminLang(lang: AdminLang) {
  try { localStorage.setItem(KEY, lang); } catch { /* penyimpanan diblokir: hanya berlaku sampai halaman dimuat ulang */ }
  listeners.forEach((f) => f());
}
function subscribe(f: () => void) {
  listeners.add(f);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) f(); }; // tab lain / iframe pratinjau
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(f); window.removeEventListener("storage", onStorage); };
}

const en = {
  dateLocale: "en-GB",
  loading: "Loading…",
  langSwitch: "Dashboard language",
  // header & login
  tabs: { content: "Content", enquiries: "Enquiries", account: "Account" },
  sessionEnds: (time: string) => `Session ends ${time}`,
  sessionLimit: (h: number) => `Sessions last at most ${h} hours`,
  viewSite: "View site ↗",
  signOut: "Sign out",
  loginTitle: "Admin login",
  email: "Email",
  password: "Password",
  signIn: "Sign in",
  signingIn: "Signing in…",
  // editor
  sections: "Sections",
  contentLanguage: "Content language",
  langNames: { de: "German", en: "English" },
  save: "Save",
  saving: "Saving…",
  unsaved: "Unsaved changes",
  notSavedYet: (lang: string) => `Not saved yet for ${lang}: showing the default text. Edit it and press Save to publish this language version.`,
  sameInBoth: "same in German and English",
  linkedList: "Adding, deleting or moving items here also applies to the other language.",
  add: "+ Add",
  remove: "Delete",
  moveUp: "Move up",
  moveDown: "Move down",
  noImage: "No image",
  uploadImage: "Upload image",
  uploading: "Uploading…",
  replaceImage: "Replace image",
  removeImage: "Remove",
  imageShared: "The image is used for both German and English.",
  videoFile: "Video file (MP4 or WebM, max. 100 MB)",
  uploadVideo: "Upload video",
  replaceVideo: "Replace video",
  videoShared: "The video is used for both German and English. An uploaded video is shown instead of the link.",
  videoLinkInvalid: "This link is not recognised. Paste a YouTube or Vimeo link, e.g. https://www.youtube.com/watch?v=…",
  videoLinkOk: (p: string) => `${p} video recognised. It plays automatically without sound.`,
  // preview
  preview: "Preview",
  previewNote: "unsaved changes are shown here",
  previewTitle: "Preview of the website",
  previewLoading: "Loading preview…",
  desktop: "Desktop",
  mobile: "Mobile",
  hidePreview: "Hide preview",
  showPreview: "Show preview",
  // enquiries
  enquiryCount: (n: number, open: number) => `${n} enquiries · ${open} open`,
  exportExcel: "Export to Excel",
  noEnquiries: "No enquiries yet.",
  col: { received: "Received", status: "Status", company: "Company", contact: "Contact", contactPerson: "Contact person", email: "Email", phone: "Phone", message: "Message", actions: "Actions" },
  handled: "Handled",
  open: "Open",
  markHandled: "Mark handled",
  markOpen: "Mark open",
  sheetName: "Enquiries",
  // account
  changePassword: "Change password",
  atLeast: (n: number) => `At least ${n} characters.`,
  newPassword: "New password",
  repeatPassword: "Repeat new password",
  sessionsTitle: "Sessions",
  sessionsText: (h?: number) => `You are signed out automatically after 30 minutes of inactivity${h ? `, and every session ends after at most ${h} hours` : ""}.`,
  signOutAll: "Sign out on all devices",
  users: "Users",
  usersIntro: "Only superadmins see this section. New accounts are admins and can sign in immediately.",
  noAdmins: "No admin accounts yet.",
  name: "Name",
  role: "Role",
  created: "Created",
  roleNames: { admin: "Admin", superadmin: "Superadmin" },
  createAdmin: "Create admin account",
  shareHint: "Share the password with the person securely. They can change it under Account.",
  creating: "Creating…",
  createAccount: "Create account",
  // nama kolom di editor konten
  fields: {
    eyebrow: "Small text above the title", title: "Title", text: "Text", intro: "Intro (under the title)",
    updated: "Updated line (shown at the bottom of the page; empty = hidden)",
    notice: "Draft notice (box at the top of the page; empty = hidden)",
    logo: "Logo", legalName: "Company name (legal)", address: "Address", email: "Email", phone: "Phone",
    register: "Commercial register", image: "Image", pathTitle: "Title of the steps box", path: "Steps box",
    industriesLabel: "Heading above the industries", industries: "Industries", badges: "Short facts (under the industries)",
    items: "Items", members: "Team members", name: "Name", role: "Role", steps: "Steps", cards: "Cards", label: "Label",
    timing: "Timing box", value: "Value (large text)", note: "Note", logos: "Logos", gallery: "Gallery", caption: "Caption",
    testimonial: "Testimonial", quote: "Quote", author: "Author", video: "Video box",
    locationLabel: "Heading above the address", benefitsLabel: "Heading above the benefits", benefits: "Benefits",
    thanksTitle: "Thank-you title (shown after sending)", thanksText: "Thank-you text (shown after sending)",
    impressum: "Legal notice (Impressum)", datenschutz: "Privacy policy (Datenschutz)", cookies: "Cookie policy",
    sections: "Sections", heading: "Heading", body: "Text", table: "Table", head: "Column headings", rows: "Rows", cells: "Cells",
    alt: "Image description (for screen readers)", item: "Item",
  } as Record<string, string>,
  pathFields: {
    "references.video.hint": "Caption (small text under the video title)",
    "references.video.url": "YouTube or Vimeo link",
    "references.testimonial.image": "Photo (round, next to the author)",
    "roles.cards[].label": "Label (shown while the image loads or if it cannot load; also the image's alt text)",
    "testimonial.label": "Small text above the quote",
  } as Record<string, string>,
};

export type AdminText = typeof en;

const de: AdminText = {
  dateLocale: "de-DE",
  loading: "Wird geladen…",
  langSwitch: "Sprache des Dashboards",
  tabs: { content: "Inhalte", enquiries: "Anfragen", account: "Konto" },
  sessionEnds: (time) => `Sitzung endet ${time}`,
  sessionLimit: (h) => `Sitzungen dauern höchstens ${h} Stunden`,
  viewSite: "Website ansehen ↗",
  signOut: "Abmelden",
  loginTitle: "Admin-Anmeldung",
  email: "E-Mail",
  password: "Passwort",
  signIn: "Anmelden",
  signingIn: "Wird angemeldet…",
  sections: "Bereiche",
  contentLanguage: "Sprache der Inhalte",
  langNames: { de: "Deutsch", en: "Englisch" },
  save: "Speichern",
  saving: "Wird gespeichert…",
  unsaved: "Ungespeicherte Änderungen",
  notSavedYet: (lang) => `Für ${lang} noch nicht gespeichert: Es wird der Standardtext angezeigt. Bearbeiten Sie ihn und klicken Sie auf „Speichern“, um diese Sprachversion zu veröffentlichen.`,
  sameInBoth: "gilt für Deutsch und Englisch",
  linkedList: "Hinzufügen, Löschen oder Verschieben gilt hier auch für die andere Sprache.",
  add: "+ Hinzufügen",
  remove: "Löschen",
  moveUp: "Nach oben",
  moveDown: "Nach unten",
  noImage: "Kein Bild",
  uploadImage: "Bild hochladen",
  uploading: "Wird hochgeladen…",
  replaceImage: "Bild ersetzen",
  removeImage: "Entfernen",
  imageShared: "Das Bild gilt für Deutsch und Englisch.",
  videoFile: "Videodatei (MP4 oder WebM, max. 100 MB)",
  uploadVideo: "Video hochladen",
  replaceVideo: "Video ersetzen",
  videoShared: "Das Video gilt für Deutsch und Englisch. Ein hochgeladenes Video wird anstelle des Links angezeigt.",
  videoLinkInvalid: "Dieser Link wird nicht erkannt. Bitte einen YouTube- oder Vimeo-Link einfügen, z. B. https://www.youtube.com/watch?v=…",
  videoLinkOk: (p) => `${p}-Video erkannt. Es startet automatisch ohne Ton.`,
  preview: "Vorschau",
  previewNote: "ungespeicherte Änderungen werden hier angezeigt",
  previewTitle: "Vorschau der Website",
  previewLoading: "Vorschau wird geladen…",
  desktop: "Desktop",
  mobile: "Mobil",
  hidePreview: "Vorschau ausblenden",
  showPreview: "Vorschau einblenden",
  enquiryCount: (n, open) => `${n} Anfragen · ${open} offen`,
  exportExcel: "Nach Excel exportieren",
  noEnquiries: "Noch keine Anfragen.",
  col: { received: "Eingegangen", status: "Status", company: "Unternehmen", contact: "Kontakt", contactPerson: "Ansprechperson", email: "E-Mail", phone: "Telefon", message: "Nachricht", actions: "Aktionen" },
  handled: "Erledigt",
  open: "Offen",
  markHandled: "Als erledigt markieren",
  markOpen: "Als offen markieren",
  sheetName: "Anfragen",
  changePassword: "Passwort ändern",
  atLeast: (n) => `Mindestens ${n} Zeichen.`,
  newPassword: "Neues Passwort",
  repeatPassword: "Neues Passwort wiederholen",
  sessionsTitle: "Sitzungen",
  sessionsText: (h) => `Sie werden nach 30 Minuten Inaktivität automatisch abgemeldet${h ? `, und jede Sitzung endet nach höchstens ${h} Stunden` : ""}.`,
  signOutAll: "Auf allen Geräten abmelden",
  users: "Benutzer",
  usersIntro: "Nur Superadmins sehen diesen Bereich. Neue Konten sind Admins und können sich sofort anmelden.",
  noAdmins: "Noch keine Admin-Konten.",
  name: "Name",
  role: "Rolle",
  created: "Erstellt",
  roleNames: { admin: "Admin", superadmin: "Superadmin" },
  createAdmin: "Admin-Konto erstellen",
  shareHint: "Teilen Sie das Passwort sicher mit der Person. Sie kann es unter „Konto“ ändern.",
  creating: "Wird erstellt…",
  createAccount: "Konto erstellen",
  fields: {
    eyebrow: "Kleiner Text über dem Titel", title: "Titel", text: "Text", intro: "Einleitung (unter dem Titel)",
    updated: "Stand-Zeile (unten auf der Seite; leer = ausgeblendet)",
    notice: "Entwurfshinweis (Kasten oben auf der Seite; leer = ausgeblendet)",
    logo: "Logo", legalName: "Firmenname (rechtlich)", address: "Anschrift", email: "E-Mail", phone: "Telefon",
    register: "Handelsregister", image: "Bild", pathTitle: "Titel des Schritte-Kastens", path: "Schritte-Kasten",
    industriesLabel: "Überschrift über den Branchen", industries: "Branchen", badges: "Kurzfakten (unter den Branchen)",
    items: "Einträge", members: "Teammitglieder", name: "Name", role: "Rolle", steps: "Schritte", cards: "Karten", label: "Beschriftung",
    timing: "Zeitplan-Kasten", value: "Wert (große Schrift)", note: "Hinweis", logos: "Logos", gallery: "Galerie", caption: "Bildunterschrift",
    testimonial: "Referenzstimme", quote: "Zitat", author: "Autor/in", video: "Video-Kasten",
    locationLabel: "Überschrift über der Anschrift", benefitsLabel: "Überschrift über den Vorteilen", benefits: "Vorteile",
    thanksTitle: "Danke-Titel (nach dem Absenden)", thanksText: "Danke-Text (nach dem Absenden)",
    impressum: "Impressum", datenschutz: "Datenschutzerklärung", cookies: "Cookie-Richtlinie",
    sections: "Abschnitte", heading: "Überschrift", body: "Text", table: "Tabelle", head: "Spaltenüberschriften", rows: "Zeilen", cells: "Zellen",
    alt: "Bildbeschreibung (für Screenreader)", item: "Eintrag",
  },
  pathFields: {
    "references.video.hint": "Untertitel (kleiner Text unter dem Videotitel)",
    "references.video.url": "YouTube- oder Vimeo-Link",
    "references.testimonial.image": "Foto (rund, neben dem Autor)",
    "roles.cards[].label": "Beschriftung (erscheint, solange das Bild lädt oder wenn es nicht geladen werden kann; auch Alternativtext des Bildes)",
    "testimonial.label": "Kleiner Text über dem Zitat",
  },
};

export const ADMIN_TEXT: Record<AdminLang, AdminText> = { en, de };

/** Teks untuk kode di luar komponen React (mis. adminApi). */
export const adminText = () => ADMIN_TEXT[getAdminLang()];

export function useAdminText() {
  const lang = useSyncExternalStore(subscribe, getAdminLang, () => "de" as AdminLang);
  return { lang, t: ADMIN_TEXT[lang] };
}
