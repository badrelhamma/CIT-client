import { describe, expect, it } from "vitest";
import {
  buildAdmMessage,
  buildBilanMessage,
  buildLocalisationLine,
  emptyBilanLines,
} from "../message";

const EMPTY_SUFFIX = [
  "Action :",
  "Patrouilleur :",
  "Dépannage :",
  "Gendarmerie Royale :",
  "Protection Civile :",
  "Impact sur la circulation :",
  "Voie impactée :",
  "Circulation via :",
  "Dégâts :",
  "Bilan provisoire :",
];

describe("buildLocalisationLine", () => {
  it("formate Axe / PK / repère / sens", () => {
    expect(
      buildLocalisationLine({
        highwayId: "A2",
        pk: 358070,
        location: "02 km après Guercif",
        destination: "Rabat",
      }),
    ).toBe("📍 Localisation : A2 / PK 358 / 02 km après Guercif / Rabat");
  });

  it("omet les segments vides", () => {
    expect(
      buildLocalisationLine({ highwayId: "A1", pk: 42500, destination: "Safi" }),
    ).toBe("📍 Localisation : A1 / PK 42 / Safi");
  });
});

describe("buildAdmMessage", () => {
  it("produit le message normalisé du scénario A2 PK 358+070", () => {
    const result = buildAdmMessage({
      colorEmoji: "🟡",
      typeLabel: "Accident d'un seul véhicule léger",
      highwayId: "A2",
      pk: 358070,
      location: "02 km après Guercif",
      destination: "Rabat",
      sources: ["Caméra"],
      statusLabel: "En cours de confirmation",
    });

    const expected = [
      "🟡 Accident d'un seul véhicule léger",
      "📍 Localisation : A2 / PK 358 / 02 km après Guercif / Rabat",
      "Détection : Caméra",
      "⏳ État : En cours de confirmation",
      ...EMPTY_SUFFIX,
    ].join("\n");

    expect(result).toBe(expected);
  });

  it("gère plusieurs sources de détection", () => {
    const result = buildAdmMessage({
      colorEmoji: "🔴",
      typeLabel: "Carambolage",
      highwayId: "A1",
      pk: 42500,
      location: "À hauteur de Mohammédia Est",
      destination: "Safi",
      sources: ["Patrouille", "usager 5050"],
      statusLabel: "Confirmé",
    });

    expect(result).toContain("Détection : Patrouille, usager 5050");
  });

  it("affiche un tiret quand aucune source n'est renseignée", () => {
    const result = buildAdmMessage({
      colorEmoji: "🟠",
      typeLabel: "Panne",
      highwayId: "A3",
      pk: 100000,
      location: "05 km avant Berrechid",
      destination: "Agadir",
      sources: [],
      statusLabel: "Événement levé",
    });

    expect(result).toContain("Détection : —");
    expect(result).toContain("⏳ État : Événement levé");
  });

  it("ajoute les lignes normalisées du Bilan au message Recherche", () => {
    const result = buildAdmMessage({
      colorEmoji: "🟡",
      typeLabel: "Collision entre 2 VL",
      highwayId: "A2",
      pk: 358070,
      location: "02 km avant Guercif",
      destination: "Rabat",
      sources: ["Patrouille"],
      statusLabel: "Confirmé",
      bilan: {
        laneLabel: "Voie 2",
        circulationViaLabel: "Voie rapide",
        impactLabel: "Ralentissement",
        damageLabels: ["Matériels", "Corporels"],
        victimes: { bl: 2, bg: 1, tues: 0 },
        actorLabels: ["Patrouilleur", "Gendarmerie"],
        actionStatusLabel: "sur place",
      },
    });

    const expected = [
      "🟡 Collision entre 2 VL",
      "📍 Localisation : A2 / PK 358 / 02 km avant Guercif / Rabat",
      "Détection : Patrouille",
      "⏳ État : Confirmé",
      "Action : sur place",
      "Patrouilleur : sur place",
      "Dépannage : Non engagé",
      "Gendarmerie Royale : sur place",
      "Protection Civile : Non engagé",
      "Impact sur la circulation : Ralentissement",
      "Voie impactée : Voie 2",
      "Circulation via : Voie rapide",
      "Dégâts : Matériels, Corporels",
      "Bilan provisoire : 2 BL · 1 BG",
    ].join("\n");

    expect(result).toBe(expected);
  });

  it("garde la trame normalisée complète sans bilan", () => {
    const result = buildAdmMessage({
      colorEmoji: "🟠",
      typeLabel: "Panne",
      highwayId: "A3",
      pk: 100000,
      location: "05 km avant Berrechid",
      destination: "Agadir",
      sources: ["Caméra"],
      statusLabel: "En cours de confirmation",
    });

    expect(result.split("\n")).toHaveLength(14);
    expect(result).toContain("⏳ État : En cours de confirmation");
    expect(result.endsWith(emptyBilanLines().join("\n"))).toBe(true);
  });
});

describe("buildBilanMessage", () => {
  it("reproduit le modèle WhatsApp normalisé", () => {
    const result = buildBilanMessage({
      colorEmoji: "🟡",
      bilanLabel: "Collision entre 2 VL",
      statusLabel: "Confirmé",
      confirmedPkLabel: "358+070",
      locationLine: buildLocalisationLine({
        highwayId: "A2",
        pk: 358070,
        location: "02 km avant Guercif",
        destination: "Rabat",
      }),
      sources: ["Caméra"],
      laneLabel: "Voie 2",
      circulationViaLabel: "Voie rapide",
      impactLabel: "Ralentissement",
      damageLabels: ["Matériels", "Corporels"],
      victimes: { bl: 2, bg: 1, tues: 0 },
      actorLabels: ["Patrouilleur", "Gendarmerie"],
      actionStatusLabel: "sur place",
    });

    const expected = [
      "🟡 Collision entre 2 VL",
      "📍 Localisation : A2 / PK 358 / 02 km avant Guercif / Rabat",
      "Détection : Caméra",
      "⏳ État : Confirmé",
      "Action : sur place",
      "Patrouilleur : sur place",
      "Dépannage : Non engagé",
      "Gendarmerie Royale : sur place",
      "Protection Civile : Non engagé",
      "Impact sur la circulation : Ralentissement",
      "Voie impactée : Voie 2",
      "Circulation via : Voie rapide",
      "Dégâts : Matériels, Corporels",
      "Bilan provisoire : 2 BL · 1 BG",
    ].join("\n");

    expect(result).toBe(expected);
  });

  it("préfixe toujours l'état de ⏳ sauf si emoji fourni", () => {
    const defaut = buildBilanMessage({
      colorEmoji: "🔴",
      bilanLabel: "Collision entre deux VL + PL",
      statusLabel: "Intervention en cours",
      laneLabel: "BAU, BCD",
      impactLabel: "Bouchon",
      trafficJamMeters: 1500,
      damageLabels: ["Matériels", "Infrastructures"],
      actorLabels: ["Patrouilleur", "Dépannage"],
      actionStatusLabel: "sur place",
    });
    expect(defaut).toContain("⏳ État : Intervention en cours");
    expect(defaut).toContain("Impact sur la circulation : Bouchon · 1500 m");
    expect(defaut).toContain("📍 Localisation : —");
    expect(defaut).toContain("Détection : —");
    expect(defaut).toContain("Action : sur place");

    const avecEmoji = buildBilanMessage({
      colorEmoji: "🟠",
      bilanLabel: "Carambolage",
      statusLabel: "Confirmé",
      statusEmoji: "✅",
      laneLabel: "—",
      impactLabel: "—",
      damageLabels: [],
      actorLabels: [],
      actionStatusLabel: "en route",
    });
    expect(avecEmoji).toContain("✅ État : Confirmé");
  });

  it("regroupe les anciens intervenants sur les lignes normalisées", () => {
    const result = buildBilanMessage({
      colorEmoji: "🟠",
      bilanLabel: "Carambolage entre trois VL",
      statusLabel: "Confirmé",
      laneLabel: "BCD",
      impactLabel: "Ralentissement",
      damageLabels: ["Corporels"],
      victimes: { bl: 2, bg: 1, tues: 0 },
      actorLabels: ["Pompiers", "Ambulance", "Gendarmerie"],
      actionStatusLabel: "en route",
    });

    expect(result).toContain("Gendarmerie Royale : en route");
    expect(result).toContain("Protection Civile : en route");
    expect(result).toContain("Patrouilleur : Non engagé");
    expect(result).toContain("Dépannage : Non engagé");
  });

  it("accepte des statuts individuels par intervenant", () => {
    const result = buildBilanMessage({
      colorEmoji: "🔴",
      bilanLabel: "Incendie véhicule léger",
      statusLabel: "Intervention en cours",
      laneLabel: "Voie lente",
      impactLabel: "Ralentissement",
      damageLabels: ["Matériels"],
      actorLabels: ["Patrouilleur", "Dépannage"],
      actionStatusLabel: "sur place",
      actorStatuses: { Dépannage: "en route" },
    });

    expect(result).toContain("Patrouilleur : sur place");
    expect(result).toContain("Dépannage : en route");
  });

  it("affiche des valeurs par défaut quand aucun choix n'est fait", () => {
    const result = buildBilanMessage({
      colorEmoji: "🟡",
      bilanLabel: "Feu sur TPC",
      statusLabel: "Confirmé",
      laneLabel: "—",
      impactLabel: "—",
      damageLabels: [],
      actorLabels: [],
      actionStatusLabel: "sur place",
    });

    expect(result).toContain("Impact sur la circulation : —");
    expect(result).toContain("Voie impactée : —");
    expect(result).toContain("Circulation via : —");
    expect(result).toContain("Dégâts : Aucun dégât signalé");
    expect(result).toContain("Bilan provisoire : —");
    expect(result).toContain("Patrouilleur : Non engagé");
  });

  it("n'affiche que les valeurs de victimes supérieures à 0", () => {
    const singulier = buildBilanMessage({
      colorEmoji: "🔴",
      bilanLabel: "Carambolage",
      statusLabel: "Confirmé",
      laneLabel: "—",
      impactLabel: "—",
      damageLabels: ["Corporels"],
      victimes: { bl: 0, bg: 0, tues: 1 },
      actorLabels: [],
      actionStatusLabel: "sur place",
    });
    expect(singulier).toContain("Bilan provisoire : 1 Tué");

    const pluriel = buildBilanMessage({
      colorEmoji: "🔴",
      bilanLabel: "Carambolage",
      statusLabel: "Confirmé",
      laneLabel: "—",
      impactLabel: "—",
      damageLabels: ["Corporels"],
      victimes: { bl: 0, bg: 0, tues: 3 },
      actorLabels: [],
      actionStatusLabel: "sur place",
    });
    expect(pluriel).toContain("Bilan provisoire : 3 Tués");
  });
});
