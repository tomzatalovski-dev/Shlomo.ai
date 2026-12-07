/**
 * Au démarrage du serveur, une ligne dans le journal Vercel dit si le service de coordonnées accepte la clé
 * (et combien de crédits il reste), sans jamais écrire la clé.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { sonderCoordonnees } = await import("./lib/coordonnees");
  const etat = await sonderCoordonnees();
  console.info(`FullEnrich : ${typeof etat === "string" ? `clé ${etat}` : `clé acceptée, ${etat.credits} crédits`}`);
}
