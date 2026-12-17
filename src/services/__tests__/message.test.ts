import { describe, expect, it } from "vitest";
import {
  buildAdmMessage,
  buildBilanMessage,
  buildLocalisationLine,
} from "../message";

describe("buildLocalisationLine", () => {
  it("formate Axe / PK / repère ➡️ sens", () => {
    expect(
      buildLocalisationLine({
        highwayId: "A5",
        pk: 171000,
        location: "11 km après Aire de services M'Nasra",
        destination: "Rabat",
      }),
    ).toBe(
      "📍 Localisation : A5 / PK 171 / 11 km après Aire de services M'Nasra ➡️ Rabat",
    );
  });

  it("omet les segments vides", () => {
    expect(
      buildLocalisationLine({ highwayId: "A1", pk: 42500, destination: "Safi" }),
    ).toBe("📍 Localisation : A1 / PK 42 ➡️ Safi");
  });
});

describe("buildAdmMessage", () => {
  it("garde le format simple en état « En cours de confirmation »", () => {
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
      "🟡 *Accident d'un seul véhicule léger*",
      "📍 Localisation : A2 / PK 358 / 02 km après Guercif ➡️ Rabat",
      "*Détection* : Caméra",
      "⏳ *En cours de confirmation*",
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

    expect(result).toContain("*Détection* : Patrouille, usager 5050");
  });

  it("omet la ligne détection si aucune source", () => {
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

    expect(result).not.toContain("Détection");
    expect(result.split("\n")).toHaveLength(3);
  });
});

describe("buildBilanMessage", () => {
  it("utilise la ligne Localisation unifiée en état Confirmé (A5 PK 171)", () => {
    const result = buildBilanMessage({
      colorEmoji: "🟠",
      bilanLabel: "Panne",
      statusLabel: "Confirmé",
      locationLine: buildLocalisationLine({
        highwayId: "A5",
        pk: 171000,
        location: "11 km après Aire de services M'Nasra",
        destination: "Rabat",
      }),
      sources: ["Patrouille"],
      laneLabel: "—",
      impactLabel: "—",
      damageLabels: [],
      actorLabels: [],
      actionStatusLabel: "",
    });

    expect(result.split("\n")).toEqual([
      "🟠 Panne",
      "📍 Localisation : A5 / PK 171 / 11 km après Aire de services M'Nasra ➡️ Rabat",
      "Détection : Patrouille",
      "⏳ État : Confirmé",
    ]);
  });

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
      "📍 Localisation : A2 / PK 358 / 02 km avant Guercif ➡️ Rabat",
      "Détection : Caméra",
      "⏳ État : Confirmé",
      "Action : sur place",
      "Patrouilleur : sur place",
      "Gendarmerie Royale : sur place",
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
    expect(defaut).not.toContain("📍 Localisation");
    expect(defaut).not.toContain("Détection");
    expect(defaut).toContain("Action : sur place");
    expect(defaut).not.toContain("Circulation via");
    expect(defaut).not.toContain("Bilan provisoire");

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
    expect(result).not.toContain("Patrouilleur :");
    expect(result).not.toContain("Dépannage :");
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

  it("n'affiche pas les lignes vides du modèle", () => {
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

    const expected = [
      "🟡 Feu sur TPC",
      "⏳ État : Confirmé",
      "Action : sur place",
    ].join("\n");
    expect(result).toBe(expected);
    expect(result).toContain("Action : sur place");
    expect(result).not.toContain("Impact sur la circulation");
    expect(result).not.toContain("Voie impactée");
    expect(result).not.toContain("Circulation via");
    expect(result).not.toContain("Dégâts");
    expect(result).not.toContain("Bilan provisoire");
    expect(result).not.toContain("Patrouilleur");
    expect(result).not.toContain("Dépannage");
    expect(result).not.toContain("Gendarmerie Royale");
    expect(result).not.toContain("Protection Civile");
  });

  it("omet la ligne Action quand aucune position ni intervenant n'est renseigné", () => {
    const result = buildBilanMessage({
      colorEmoji: "🟡",
      bilanLabel: "Feu sur TPC",
      statusLabel: "Confirmé",
      laneLabel: "—",
      impactLabel: "—",
      damageLabels: [],
      actorLabels: [],
      actionStatusLabel: "",
    });

    expect(result).not.toContain("Action");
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
