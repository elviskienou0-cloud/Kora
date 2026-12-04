// Paramètres d'affichage statiques. Les tarifs, pays et catégories de
// référence viennent de Supabase (tables plans, countries, categories).
export const APP_PARAMS = {
  name: "KORA",
  tagline: "La plateforme des talents africains",
  description: "KORA connecte les talents africains exceptionnels avec les opportunités qui les méritent, en Afrique et au-delà.",
  supportEmail: "kora.contact1@gmail.com",
  categories: [
    { id: "music", name: "Musique & Spectacle", icon: "music" },
    { id: "fashion", name: "Mode & Mannequinat", icon: "shirt" },
    { id: "influence", name: "Contenu & Influence", icon: "smartphone" },
    { id: "sport", name: "Sport", icon: "trophy" },
    { id: "events", name: "Événementiel", icon: "party" },
    { id: "culture", name: "Culture & Traditions", icon: "drum" },
    { id: "cinema", name: "Cinéma & Audiovisuel", icon: "clapperboard" },
    { id: "voice", name: "Voix & Doublage", icon: "mic" },
    { id: "comedy", name: "Humour & Animation", icon: "laugh" },
    { id: "beauty", name: "Beauté & Image", icon: "camera" },
    { id: "gastronomy", name: "Gastronomie & Traiteur", icon: "utensils" },
  ],
}
export default APP_PARAMS
