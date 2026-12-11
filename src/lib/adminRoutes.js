// Adresses de l'espace d'administration.
// CLAUDE.md : l'admin est sur le web uniquement, à son adresse non publique, et
// cette adresse ne doit jamais se retrouver dans l'app.
//
// Dans le build mobile (VITE_KORA_TARGET=mobile), ces constantes se replient sur
// une route neutre AU MOMENT DU BUILD. Comme la condition est une constante
// d'environnement, le bundler supprime la branche morte : l'adresse réelle
// n'apparaît pas dans l'APK. Sur mobile, un compte admin voit de toute façon
// l'écran « administration réservée au web », donc la cible neutre n'est jamais
// réellement atteinte.
const MOBILE_BUILD = import.meta.env.VITE_KORA_TARGET === "mobile"

export const ADMIN_HOME = MOBILE_BUILD ? "/home" : "/lesid-01"
export const SUPERADMIN_HOME = MOBILE_BUILD ? "/home" : "/lesid-01/ceo"

export function adminHomeFor(role) {
  return role === "superadmin" ? SUPERADMIN_HOME : ADMIN_HOME
}
