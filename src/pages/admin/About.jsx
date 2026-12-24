import { Link } from "react-router-dom"

import { KMark } from "@/components/admin/ceo/parts.jsx"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { APK_DOWNLOAD_URL } from "@/lib/appDownload.js"

const FACTS = [
  ["Marché", "Burkina Faso, puis Afrique de l'Ouest"],
  ["Lancement officiel", "1er janvier 2027"],
  ["Langues", "Français et anglais"],
  ["Site", "www.koratalent.online"],
  ["Contact", "kora.contact1@gmail.com"],
  ["Support", "kora.support2@gmail.com"],
]
const LINKS = [["/mentions-legales", "Mentions légales"], ["/confidentialite", "Confidentialité"], ["/cookies", "Cookies"], ["/faq", "FAQ"], ["/#app", "Page de l'application"]]

export default function AdminAbout() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="border-0 bg-[#0b0b0e] text-white lg:col-span-2"><CardContent className="flex flex-wrap items-center gap-5 p-7 pt-7 sm:pt-7">
        <KMark /><div className="min-w-0 flex-1 basis-60"><p className="text-2xl font-bold text-[#eab536]">KORA</p><p className="mt-1 max-w-xl text-sm">La plateforme où les managers présentent leurs talents et où les clients envoient leurs demandes de réservation. Les prestations se paient directement entre client et manager.</p></div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">Informations</CardTitle></CardHeader><CardContent><dl className="space-y-3 text-sm">{FACTS.map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-x-4"><dt className="text-muted-foreground">{label}</dt><dd className="font-medium [overflow-wrap:anywhere]">{value}</dd></div>)}</dl></CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">Pages et fichiers</CardTitle></CardHeader><CardContent><ul className="space-y-3 text-sm">{LINKS.map(([to, label]) => <li key={to}><Link to={to} className="underline underline-offset-4">{label}</Link></li>)}<li><a href={APK_DOWNLOAD_URL} className="underline underline-offset-4">Télécharger l'app Android (APK)</a></li></ul></CardContent></Card>
    </div>
  )
}
