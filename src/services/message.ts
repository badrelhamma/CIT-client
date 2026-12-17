import { formatPkKm } from "./location";

/** Lignes d'intervenants imposées par la normalisation des messages WhatsApp. */
export const ACTOR_LINES = [
  "Patrouilleur",
  "Dépannage",
  "Gendarmerie Royale",
  "Protection Civile",
] as const;

const EMPTY_VALUE = "—";

export interface LocalisationInput {
  highwayId: string;
  pk: number;
  location?: string | null;
  destination?: string | null;
}

/** Ligne de localisation normalisée : `📍 Localisation : Axe / PK / repère / sens`. */
export function buildLocalisationLine(input: LocalisationInput): string {
  const parts = [
    input.highwayId,
    `PK ${formatPkKm(input.pk)}`,
    (input.location ?? "").trim(),
    (input.destination ?? "").trim(),
  ].filter((part) => part.length > 0);
  return `📍 Localisation : ${parts.join(" / ")}`;
}

function orDash(value: string | null | undefined): string {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : EMPTY_VALUE;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/** Rattache un libellé d'intervenant (y compris les anciens libellés
 *  Ambulance / Pompiers / Gendarmerie) à une ligne normalisée. */
export function canonicalActorLine(label: string): string | null {
  const normalized = normalizeText(label);
  if (!normalized) return null;
  if (normalized.startsWith("patrouill")) return "Patrouilleur";
  if (normalized.startsWith("depannage")) return "Dépannage";
  if (normalized.startsWith("gendarmerie")) return "Gendarmerie Royale";
  if (
    normalized.startsWith("protection civile") ||
    normalized.startsWith("ambulance") ||
    normalized.startsWith("pompier")
  ) {
    return "Protection Civile";
  }
  return null;
}

export interface AdmMessageInput extends LocalisationInput {
  colorEmoji: string;
  typeLabel: string;
  sources: string[];
  statusLabel: string;
  /** Sections bilan ajoutées au message « Recherche » quand l'événement est
   *  confirmé. Le statut est toujours préfixé par « ⏳ ». */
  bilan?: BilanSuffix | null;
}

/** Message diffusé dans l'état « En cours de confirmation » : format simple
 *  sans la trame complète du bilan (réservée à l'état « Confirmé »). */
export function buildAdmMessage(input: AdmMessageInput): string {
  const sourceLine = input.sources.length
    ? `*Détection* : ${input.sources.join(", ")}`
    : "";
  const localisation = [
    input.highwayId,
    `PK ${formatPkKm(input.pk)}`,
    (input.location ?? "").trim(),
  ]
    .filter((part) => part.length > 0)
    .join(" / ");
  const destination = (input.destination ?? "").trim();
  const lines = [
    `${input.colorEmoji} *${input.typeLabel}*`.trim(),
    `📍 *${localisation}${destination ? ` ➡️ ${destination}` : ""}*`,
  ];
  if (sourceLine) lines.push(sourceLine);
  lines.push(`⏳ *${input.statusLabel}*`);
  if (input.bilan) lines.push(...buildBilanSuffixLines(input.bilan));
  return lines.join("\n");
}

/** Bloc « Bilan / Mise à jour » commun au message « Recherche » confirmé et au
 *  message « Bilan / Mise à jour » (Action, intervenants, Impact, Voie
 *  impactée, Circulation via, Dégâts, Bilan provisoire). */
export interface BilanSuffix {
  /** Libellé(s) de la voie impactée. */
  laneLabel: string;
  impactLabel: string;
  /** Longueur du bouchon en mètres (uniquement si impact = Bouchon). */
  trafficJamMeters?: number | null;
  /** Voie(s) utilisée(s) pour la circulation. */
  circulationViaLabel?: string | null;
  damageLabels: string[];
  /** Bilan provisoire (BL/BG/Tués) affiché si « Corporels » est sélectionné. */
  victimes?: BilanVictimes | null;
  actorLabels: string[];
  actionStatusLabel: string;
  /** Statut global de l'action (par défaut : position des intervenants). */
  actionLabel?: string | null;
  /** Statuts individuels éventuels, indexés par ligne normalisée. */
  actorStatuses?: Partial<Record<string, string>> | null;
}

/** Bilan provisoire en cas de dégâts corporels. */
export interface BilanVictimes {
  bl: number;
  bg: number;
  tues: number;
}

function isFilled(value: string | null | undefined): boolean {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 && trimmed !== EMPTY_VALUE;
}

export function buildBilanSuffixLines(suffix: BilanSuffix): string[] {
  const lines: string[] = [];

  const actorStatuses = new Map<string, string>();
  const actionStatus = suffix.actionStatusLabel.trim();
  for (const rawLabel of suffix.actorLabels) {
    const actor = canonicalActorLine(rawLabel);
    if (!actor) continue;
    const explicit =
      suffix.actorStatuses && typeof suffix.actorStatuses[actor] === "string"
        ? suffix.actorStatuses[actor]?.trim()
        : "";
    const status = explicit || actionStatus;
    if (status && status !== EMPTY_VALUE) actorStatuses.set(actor, status);
  }
  if (suffix.actorStatuses) {
    for (const actor of ACTOR_LINES) {
      const explicit = suffix.actorStatuses[actor]?.trim();
      if (explicit && explicit !== EMPTY_VALUE) actorStatuses.set(actor, explicit);
    }
  }

  /* La ligne Action n'est diffusée que si des intervenants sont réellement
   *  mobilisés (ou qu'un libellé d'action explicite est fourni). */
  const explicitAction = (suffix.actionLabel ?? "").trim();
  const actionValue =
    explicitAction ||
    (actorStatuses.size > 0
      ? actionStatus || Array.from(actorStatuses.keys()).join(", ")
      : "");
  if (isFilled(actionValue)) lines.push(`Action : ${actionValue}`);

  for (const actor of ACTOR_LINES) {
    const status = actorStatuses.get(actor);
    if (isFilled(status)) lines.push(`${actor} : ${status}`);
  }

  const impactLabel = (suffix.impactLabel ?? "").trim();
  if (isFilled(impactLabel)) {
    const impactText =
      suffix.trafficJamMeters != null && suffix.trafficJamMeters > 0
        ? `${impactLabel} · ${suffix.trafficJamMeters} m`
        : impactLabel;
    lines.push(`Impact sur la circulation : ${impactText}`);
  }

  if (isFilled(suffix.laneLabel)) {
    lines.push(`Voie impactée : ${suffix.laneLabel.trim()}`);
  }
  if (isFilled(suffix.circulationViaLabel)) {
    lines.push(`Circulation via : ${(suffix.circulationViaLabel ?? "").trim()}`);
  }

  const damageLabels = suffix.damageLabels
    .map((label) => label.trim())
    .filter((label) => isFilled(label));
  if (damageLabels.length > 0) {
    lines.push(`Dégâts : ${damageLabels.join(", ")}`);
  }

  /* Bilan provisoire : uniquement quand au moins une valeur > 0 est saisie. */
  const parts: string[] = [];
  if (suffix.victimes) {
    if (suffix.victimes.bl > 0) parts.push(`${suffix.victimes.bl} BL`);
    if (suffix.victimes.bg > 0) parts.push(`${suffix.victimes.bg} BG`);
    if (suffix.victimes.tues > 0)
      parts.push(`${suffix.victimes.tues} Tué${suffix.victimes.tues > 1 ? "s" : ""}`);
  }
  if (parts.length > 0) lines.push(`Bilan provisoire : ${parts.join(" · ")}`);

  return lines;
}

export interface BilanMessageInput extends BilanSuffix {
  colorEmoji: string;
  bilanLabel: string;
  statusLabel: string;
  /** Emoji du statut (« ⏳ » par défaut si absent). */
  statusEmoji?: string | null;
  /** Sources de détection (libellés). */
  sources?: string[];
  /** Ligne « 📍 Localisation : … » normalisée. */
  locationLine?: string | null;
  /** Conservé pour compatibilité des appelants ; le PK figure dans la
   *  ligne de localisation normalisée. */
  confirmedPkLabel?: string | null;
}

/**
 * Génère le message ADM normalisé partagé sur WhatsApp :
 *
 * 🔴 Collision entre 2 VL
 * 📍 Localisation : A2 / PK 358 / 02 km avant Guercif / Rabat
 * Détection : Caméra
 * ⏳ État : Confirmé
 * Action : sur place
 * Patrouilleur : sur place
 * Dépannage : Non engagé
 * Gendarmerie Royale : Non engagé
 * Protection Civile : Non engagé
 * Impact sur la circulation : Ralentissement
 * Voie impactée : Voie 2
 * Circulation via : Voie rapide
 * Dégâts : Matériels, Corporels
 * Bilan provisoire : 2 BL · 1 BG
 */
export function buildBilanMessage(input: BilanMessageInput): string {
  const statusPrefix =
    input.statusEmoji && input.statusEmoji.trim().length > 0
      ? `${input.statusEmoji.trim()} `
      : "⏳ ";

  const lines = [`${input.colorEmoji} ${input.bilanLabel}`.trim()];
  const locationLine = input.locationLine?.trim();
  if (locationLine) lines.push(locationLine);
  const sources = (input.sources ?? []).map((s) => s.trim()).filter(Boolean);
  if (sources.length > 0) lines.push(`Détection : ${sources.join(", ")}`);
  lines.push(`${statusPrefix}État : ${orDash(input.statusLabel)}`);
  lines.push(...buildBilanSuffixLines(input));

  return lines.join("\n");
}
