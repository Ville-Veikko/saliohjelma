/**
 * Ryhmittelee päivän liikkeet supersettipareihin. Esilasketaan normalisoinnissa.
 *
 * Ryhmä syntyy kun A.supersetPartner === B.id JA B.supersetPartner === A.id
 * JA liikkeet ovat peräkkäin. Muuten liike menee omaan ryhmäänsä.
 * (Validointi programSchema:ssa varmistaa nämä ehdot jo lataushetkellä.)
 */
import type { Exercise, SupersetGroup } from './types'

export function buildSupersetGroups(exercises: Exercise[]): SupersetGroup[] {
  const groups: SupersetGroup[] = []
  const consumed = new Set<number>()

  for (let i = 0; i < exercises.length; i++) {
    if (consumed.has(i)) continue
    const a = exercises[i]!
    const b = exercises[i + 1]

    const isMutualPair =
      b != null &&
      a.supersetPartner != null &&
      a.supersetPartner === b.id &&
      b.supersetPartner === a.id

    if (isMutualPair) {
      groups.push({ exerciseIds: [a.id, b.id] })
      consumed.add(i)
      consumed.add(i + 1)
    } else {
      groups.push({ exerciseIds: [a.id] })
      consumed.add(i)
    }
  }

  return groups
}
