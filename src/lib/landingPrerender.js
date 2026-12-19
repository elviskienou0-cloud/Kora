// Le build insère une copie statique de la landing (#kl-prerender) avant #root,
// pour un affichage immédiat en 3G. Elle doit disparaître dès que React prend
// la main, ou tout de suite si la page affichée n'est pas la landing.
export function removeLandingPrerender() {
  if (typeof document === "undefined") return
  document.getElementById("kl-prerender")?.remove()
}
