/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * OpenCRVS is also distributed under the terms of the Civil Registration
 * & Healthcare Disclaimer located at http://opencrvs.org/license.
 *
 * Copyright (C) The OpenCRVS Authors located at https://github.com/opencrvs/opencrvs-core/blob/master/AUTHORS.
 */
import {
  and,
  ConditionalType,
  field,
  FieldConfig,
  FieldType,
  never,
  not
} from '@opencrvs/toolkit/events'

/**
 * Helpers for forms that look up a registered birth record by its
 * registration number (a SEARCH field) and pre-fill fields from it, e.g. the
 * adoption and name change declarations.
 *
 * A pre-filled field must only be locked when the lookup actually returned a
 * value for it. Checking that the lookup found *a record* is not enough:
 * search results never carry secured fields (opencrvs-core strips them in
 * `dropSecuredDeclarationFields`, for every user), and every birth
 * declaration field is secured once the record is sealed (see
 * `securePageWhileSealed`). A sealed record is still found by its
 * registration number, so locking on "a record was found" would lock required
 * fields while they are empty and leave Register disabled - the same dead end
 * as opencrvs-core#14449 / #14450.
 */

/** A declaration value of the birth record found by `searchFieldId`. */
export function birthRecordValue(searchFieldId: string, birthFieldId: string) {
  return field(searchFieldId).getByPath([
    'data',
    'firstResult',
    'declaration',
    birthFieldId
  ])
}

/**
 * Whether the birth record lookup did not provide `birthFieldId`.
 *
 * The client stores the search result's declaration with Formik-compatible
 * keys (`child.name` -> `child____name`, see `makeFormFieldIdsFormikCompatible`
 * in Search.tsx), and only top-level form keys are converted back before
 * conditionals are evaluated. `value` references are resolved with every path
 * segment converted, so they work with the dotted id, but a conditional has to
 * check the stored key itself. Both shapes are checked so this keeps working
 * if the client starts converting nested keys too.
 */
function isMissingFromBirthRecord(searchFieldId: string, birthFieldId: string) {
  return and(
    birthRecordValue(searchFieldId, birthFieldId).isFalsy(),
    birthRecordValue(
      searchFieldId,
      birthFieldId.replaceAll('.', '____')
    ).isFalsy()
  )
}

/**
 * Enables the field unless the birth record lookup provided its value. Pair it
 * with `value: birthRecordValue(searchFieldId, birthFieldId)`.
 */
export function enableUnlessProvidedByBirthRecord(
  searchFieldId: string,
  birthFieldId: string
) {
  return {
    type: ConditionalType.ENABLE,
    conditional: isMissingFromBirthRecord(searchFieldId, birthFieldId)
  }
}

/**
 * Shown when the lookup found a birth record but none of its details came
 * with it, which is the case for a sealed record. Tells the user why nothing
 * was pre-filled and that the fields have to be completed by hand. `child.name`
 * is required on every registered birth record, so its absence means the
 * record's details are withheld.
 */
export function protectedBirthRecordNotice(
  searchFieldId: string,
  id: string
): FieldConfig {
  return {
    id,
    type: FieldType.PARAGRAPH,
    label: {
      id: 'form.field.notice.protectedBirthRecord',
      defaultMessage:
        'This birth record is protected, so its details cannot be filled in automatically. Please enter them from the supporting documents.',
      description:
        'Shown under a birth registration number search when the record found is sealed and its details are withheld'
    },
    configuration: { styles: { hint: true } },
    parent: field(searchFieldId),
    conditionals: [
      {
        type: ConditionalType.SHOW,
        conditional: and(
          not(
            field(searchFieldId).getByPath(['data', 'firstResult']).isFalsy()
          ),
          isMissingFromBirthRecord(searchFieldId, 'child.name')
        )
      },
      {
        type: ConditionalType.DISPLAY_ON_REVIEW,
        conditional: never()
      }
    ]
  }
}
