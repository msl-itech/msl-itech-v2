import caseBe from "@/assets/home/case-be.webp";
import caseMa from "@/assets/home/case-ma.webp";
import caseChurch from "@/assets/home/case-church.webp";
import caseDaycare from "@/assets/home/case-daycare.webp";
import sectorWholesale from "@/assets/home/sector-wholesale.webp";
import sectorBtp from "@/assets/home/sector-btp.webp";
import sectorHealth from "@/assets/home/sector-health.webp";
import sectorServices from "@/assets/home/sector-services.webp";
import sectorLogistics from "@/assets/home/sector-logistics.webp";
import sectorEngineering from "@/assets/home/sector-engineering.webp";
import sectorFood from "@/assets/home/sector-food.webp";
import sectorB2b from "@/assets/home/sector-b2b.webp";
import sectorScaleup from "@/assets/home/sector-scaleup.webp";
import sectorHoreca from "@/assets/home/sector-horeca.webp";
import btpHero from "@/assets/btp-hero.webp";
import productionHero from "@/assets/production-hero.webp";
import servicesHero from "@/assets/services-hero.webp";
import stockHero from "@/assets/stock-hero.webp";
import financeHero from "@/assets/finance-hero.webp";
import transportHero from "@/assets/transport-hero.webp";

export const caseImageByKey: Record<string, string> = {
  scaleup: sectorScaleup,
  hospitality: sectorHoreca,
  btp: sectorBtp,
  realestate: caseBe,
  wholesale: sectorWholesale,
  b2b: sectorB2b,
  church: caseChurch,
  renovation: btpHero,
  daycare: caseDaycare,
  health: sectorHealth,
  services: servicesHero,
  retail: stockHero,
  logistics: sectorLogistics,
  materials: productionHero,
  engineering: sectorEngineering,
  finance: financeHero,
  transport: transportHero,
  food: sectorFood,
  agriculture: caseMa,
};

const caseImageDescriptionByKey: Record<string, string> = {
  scaleup: "Collaborateurs réunis autour d'une table avec des ordinateurs portables",
  hospitality: "Serveur dans un restaurant éclairé par le soleil couchant",
  btp: "Grues et structure d'un bâtiment en construction au coucher du soleil",
  realestate: "Façade d'un immeuble résidentiel en briques avec des fenêtres illuminées",
  wholesale: "Employé consultant une tablette dans une allée d'entrepôt",
  b2b: "Allée d'entrepôt bordée de hautes étagères remplies de cartons",
  church: "Assemblée réunie dans une église pendant une cérémonie",
  renovation: "Trois ouvriers en casque consultant des plans sur un chantier",
  daycare: "Enfants et accompagnants dans une salle de jeux lumineuse",
  health: "Deux soignants en blouse blanche échangeant dans une salle de consultation",
  services: "Trois professionnels réunis autour d'un ordinateur portable",
  retail: "Allées d'un entrepôt avec des rayonnages remplis de cartons",
  logistics: "Camions de transport stationnés au crépuscule",
  materials: "Ligne de production automatisée dans une usine",
  engineering: "Main annotant un plan d'architecture avec une règle et un stylo",
  finance: "Tableau de bord financier avec des courbes et des indicateurs sur un écran",
  transport: "Autocars alignés sur une route au soleil couchant",
  food: "Pain et produits alimentaires dans un atelier de fabrication",
  agriculture: "Grues sur un chantier au soleil couchant",
};

/** Description fidèle du visuel ; les illustrations ne sont pas présentées comme des photos client. */
export function caseImageAlt(imageKey: string, sector: string, isIllustration: boolean, name: string) {
  return caseImageDescriptionByKey[imageKey] ?? (isIllustration
    ? `Illustration sectorielle — ${sector}`
    : `Projet Odoo réalisé par MSL-iTECH pour ${name}`);
}
