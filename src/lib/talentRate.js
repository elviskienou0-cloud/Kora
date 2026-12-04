// Cachet journalier affichable publiquement : null si le manager l'a masqué
// (`show_daily_rate = false`) ou s'il n'est pas renseigné. Les écrans affichent
// alors « Sur demande » au lieu d'un montant ou de « 0 F CFA ».
export function getVisibleDailyRate(talent) {
  if (!talent || talent.show_daily_rate === false) return null
  const rate = Number(talent.daily_rate)
  return Number.isFinite(rate) && rate > 0 ? rate : null
}

export function rateOnRequestLabel(language = "fr") {
  return language === "en" ? "On request" : "Sur demande"
}
