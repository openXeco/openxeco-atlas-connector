import type { CreateOrUpdateEntity } from '@/actions/entities/types.js'
import { taxonomies } from '@/db/schema.js'
import type { DB } from '@/types.js'
import { inArray } from 'drizzle-orm'
import { z } from 'zod'

export const validateEntityTaxonomies = async (body: CreateOrUpdateEntity, db: DB): Promise<void> => {
  const selections = [
    { field: 'countryId', type: 'country', ids: body.countryId ? [body.countryId] : [], multiple: false },
    {
      field: 'clusterTypeId',
      type: 'cluster_type',
      ids: body.clusterTypeId ? [body.clusterTypeId] : [],
      multiple: false,
    },
    { field: 'thematicAreaIds', type: 'cluster_thematic_area', ids: body.thematicAreaIds ?? [], multiple: true },
    { field: 'sectorIds', type: 'sectors', ids: body.sectorIds ?? [], multiple: true },
    { field: 'technologyIds', type: 'technologies', ids: body.technologyIds ?? [], multiple: true },
    { field: 'useCaseIds', type: 'use_cases', ids: body.useCaseIds ?? [], multiple: true },
    { field: 'fieldsOfActivityIds', type: 'fields_of_activity', ids: body.fieldsOfActivityIds ?? [], multiple: true },
  ]
  const ids = [...new Set(selections.flatMap((selection) => selection.ids))]
  if (!ids.length) {
    return
  }

  const terms = await db
    .select({ id: taxonomies.id, taxonomyType: taxonomies.taxonomyType })
    .from(taxonomies)
    .where(inArray(taxonomies.id, ids))
  const typesById = new Map(terms.map((term) => [term.id, term.taxonomyType]))
  const issues: z.ZodIssue[] = []

  for (const selection of selections) {
    const seen = new Set<string>()
    for (const [index, id] of selection.ids.entries()) {
      const path = selection.multiple ? [selection.field, index] : [selection.field]
      if (typesById.get(id) !== selection.type) {
        issues.push({ code: 'custom', path, message: `Select an existing ${selection.type} term.` })
      } else if (seen.has(id)) {
        issues.push({ code: 'custom', path, message: 'Select each taxonomy term only once.' })
      }
      seen.add(id)
    }
  }

  if (issues.length) {
    throw new z.ZodError(issues)
  }
}
