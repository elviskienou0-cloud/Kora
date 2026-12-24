import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2, Pencil, Plus } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { logAdminAction } from "@/lib/admin"
import { supabase } from "@/lib/supabase"

const slugify = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60)

async function loadCategories() {
  const { data, error } = await supabase.from("categories").select("id,name,slug,description,is_active").order("name")
  if (error) throw error
  const counts = await Promise.all((data || []).map((category) =>
    supabase.from("talent_profiles").select("id", { count: "exact", head: true }).eq("category_id", category.id)))
  return (data || []).map((category, index) => ({ ...category, talents: counts[index].error ? null : counts[index].count ?? 0 }))
}

export default function AdminCategories() {
  const queryClient = useQueryClient()
  const { data = [], isLoading, error, refetch } = useQuery({ queryKey: ["admin-categories"], queryFn: loadCategories })
  const [editing, setEditing] = useState(null)
  const [search, setSearch] = useState("")
  const [formError, setFormError] = useState("")
  useEffect(() => { setFormError("") }, [editing?.id])

  const save = useMutation({
    mutationFn: async ({ id, ...values }) => {
      const request = id
        ? supabase.from("categories").update(values).eq("id", id)
        : supabase.from("categories").insert(values)
      const { data: rows, error: saveError } = await request.select("id")
      if (saveError?.code === "23505") throw new Error("Une catégorie porte déjà ce nom.")
      if (saveError) throw saveError
      if (!rows?.length) throw new Error("La catégorie n'a pas été enregistrée.")
      await logAdminAction(id ? "category.update" : "category.create", "category", rows[0].id, values)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-categories"] })
      queryClient.invalidateQueries({ queryKey: ["ceo"] })
    },
  })

  const submit = async (event) => {
    event.preventDefault()
    const name = editing.name.trim()
    if (name.length < 2) return setFormError("Indiquez un nom d'au moins 2 caractères.")
    const values = { name, description: editing.description?.trim() || null }
    if (!editing.id) {
      values.slug = slugify(name)
      if (!values.slug) return setFormError("Le nom doit contenir des lettres ou des chiffres.")
    }
    try {
      await save.mutateAsync({ id: editing.id, ...values })
      toast.success(editing.id ? "Catégorie modifiée." : "Catégorie ajoutée.")
      setEditing(null)
    } catch (saveError) {
      setFormError(saveError.message || "Impossible d'enregistrer la catégorie.")
    }
  }

  const toggle = async (category) => {
    try {
      await save.mutateAsync({ id: category.id, is_active: !category.is_active })
      toast.success(category.is_active ? `${category.name} est masquée.` : `${category.name} est visible.`)
    } catch (saveError) {
      toast.error(saveError.message || "Impossible de modifier la catégorie.")
    }
  }

  const rows = data.filter((category) => category.name.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher une catégorie" aria-label="Rechercher une catégorie" className="sm:max-w-xs" />
        <p className="text-sm text-muted-foreground">{data.length} catégories, {data.filter((category) => category.is_active).length} visibles</p>
        <Button className="gap-2 sm:ml-auto" onClick={() => setEditing({ name: "", description: "" })}><Plus className="h-4 w-4" />Ajouter une catégorie</Button>
      </div>
      <Card><CardContent className="p-0 sm:p-0">
        {isLoading ? <p className="flex justify-center gap-2 p-12 text-sm text-muted-foreground" role="status"><Loader2 className="h-5 w-5 animate-spin" />Chargement…</p>
          : error ? <div role="alert" className="p-8 text-center text-sm">Les catégories n'ont pas pu être chargées. <Button variant="link" onClick={() => refetch()}>Réessayer</Button></div>
            : !rows.length ? <p className="p-12 text-center text-sm text-muted-foreground">Aucune catégorie trouvée.</p> : (
              <ul className="divide-y divide-border">
                {rows.map((category) => (
                  <li key={category.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1"><p className="font-semibold">{category.name}</p><p className="text-xs text-muted-foreground">{category.talents == null ? "—" : `${category.talents} talent${category.talents > 1 ? "s" : ""}`}{category.description ? `, ${category.description}` : ""}</p></div>
                    <Badge variant="outline">{category.is_active ? "Visible" : "Masquée"}</Badge>
                    <Button variant="outline" size="sm" disabled={save.isPending} onClick={() => toggle(category)}>{category.is_active ? "Masquer" : "Afficher"}</Button>
                    <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEditing(category)} aria-label={`Modifier ${category.name}`}><Pencil className="h-3.5 w-3.5" />Modifier</Button>
                  </li>
                ))}
              </ul>
            )}
      </CardContent></Card>
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && !save.isPending && setEditing(null)}>
        <DialogContent>
          {editing && <form onSubmit={submit} className="space-y-4">
            <DialogHeader><DialogTitle>{editing.id ? "Modifier la catégorie" : "Ajouter une catégorie"}</DialogTitle><DialogDescription>Les managers la choisissent en créant la fiche d'un talent.</DialogDescription></DialogHeader>
            <div className="space-y-2"><Label htmlFor="category-name">Nom</Label><Input id="category-name" value={editing.name} maxLength={60} autoFocus onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="category-description">Description (facultatif)</Label><Textarea id="category-description" value={editing.description || ""} maxLength={200} onChange={(event) => setEditing({ ...editing, description: event.target.value })} /></div>
            {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
            <DialogFooter><Button type="button" variant="outline" onClick={() => setEditing(null)}>Annuler</Button><Button type="submit" disabled={save.isPending}>{save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Enregistrer</Button></DialogFooter>
          </form>}
        </DialogContent>
      </Dialog>
    </div>
  )
}
