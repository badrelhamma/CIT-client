import { formatPkKm } from "./location";

/** Lignes d'intervenants imposées par la normalisation des messages WhatsApp. */
export const ACTOR_LINES = [
  "Patrouilleur",
  "Dépannage",
  "Gendarmerie Royale",
  "Protection Civile",
] as const;

const EMPTY_VALUE = "—";
const NOT_ENGAGED = "Non engagé";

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

function buildHeaderLines(
  colorEmoji: string,
  typeLabel: string,
  input: LocalisationInput,
  sources: string[],
  statusEmoji: string,
  statusLabel: string,
): string[] {
  return [
    `${colorEmoji} ${typeLabel}`.trim(),
    buildLocalisationLine(input),
    `Détection : ${sources.length > 0 ? sources.join(", ") : EMPTY_VALUE}`,
    `${statusEmoji}État : ${orDash(statusLabel)}`,
  ];
}

/** Lignes vides du modèle normalisé (message de recherche sans bilan). */
export function emptyBilanLines(): string[] {
  return [
    "Action :",
    ...ACTOR_LINES.map((actor) => `${actor} :`),
    "Impact sur la circulation :",
    "Voie impactée :",
    "Circulation via :",
    "Dégâts :",
    "Bilan provisoire :",
  ];
}

export function buildAdmMessage(input: AdmMessageInput): string {
  const lines = buildHeaderLines(
    input.colorEmoji,
    input.typeLabel,
    input,
    input.sources,
    "⏳ ",
    input.statusLabel,
  );
  if (input.bilan) lines.push(...buildBilanSuffixLines(input.bilan));
  else lines.push(...emptyBilanLines());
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

export function buildBilanSuffixLines(suffix: BilanSuffix): string[] {
  const lines: string[] = [];

  const actorStatuses = new Map<string, string>();
  for (const rawLabel of suffix.actorLabels) {
    const actor = canonicalActorLine(rawLabel);
    if (!actor) continue;
    const explicit =
      suffix.actorStatuses && typeof suffix.actorStatuses[actor] === "string"
        ? suffix.actorStatuses[actor]?.trim()
        : "";
    actorStatuses.set(
      actor,
      explicit || suffix.actionStatusLabel.trim() || NOT_ENGAGED,
    );
  }
  if (suffix.actorStatuses) {
    for (const actor of ACTOR_LINES) {
      const explicit = suffix.actorStatuses[actor]?.trim();
      if (explicit) actorStatuses.set(actor, explicit);
    }
  }

  const actionValue =
    (suffix.actionLabel ?? "").trim() ||
    suffix.actionStatusLabel.trim() ||
    (actorStatuses.size > 0
      ? Array.from(actorStatuses.keys()).join(", ")
      : "Aucun intervenant");
  lines.push(`Action : ${orDash(actionValue)}`);

  for (const actor of ACTOR_LINES) {
    lines.push(`${actor} : ${actorStatuses.get(actor) ?? NOT_ENGAGED}`);
  }

  const impactText =
    suffix.trafficJamMeters != null && suffix.trafficJamMeters > 0
      ? `${orDash(suffix.impactLabel)} · ${suffix.trafficJamMeters} m`
      : orDash(suffix.impactLabel);
  lines.push(`Impact sur la circulation : ${impactText}`);

  lines.push(`Voie impactée : ${orDash(suffix.laneLabel)}`);
  lines.push(`Circulation via : ${orDash(suffix.circulationViaLabel)}`);

  lines.push(
    `Dégâts : ${
      suffix.damageLabels.length > 0
        ? suffix.damageLabels.join(", ")
        : "Aucun dégât signalé"
    }`,
  );

  /* Bilan provisoire : uniquement les valeurs supérieures à 0. */
  const parts: string[] = [];
  if (suffix.victimes) {
    if (suffix.victimes.bl > 0) parts.push(`${suffix.victimes.bl} BL`);
    if (suffix.victimes.bg > 0) parts.push(`${suffix.victimes.bg} BG`);
    if (suffix.victimes.tues > 0)
      parts.push(`${suffix.victimes.tues} Tué${suffix.victimes.tues > 1 ? "s" : ""}`);
  }
  lines.push(`Bilan provisoire : ${parts.length > 0 ? parts.join(" · ") : EMPTY_VALUE}`);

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

  const firstLine = `${input.colorEmoji} ${input.bilanLabel}`.trim();
  const lines = [
    firstLine,
    input.locationLine?.trim() || `📍 Localisation : ${EMPTY_VALUE}`,
    `Détection : ${
      input.sources && input.sources.length > 0
        ? input.sources.join(", ")
        : EMPTY_VALUE
    }`,
    `${statusPrefix}État : ${orDash(input.statusLabel)}`,
    ...buildBilanSuffixLines(input),
  ];

  return lines.join("\n");
}
