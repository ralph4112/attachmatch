export const textField = { type: 'string' }

export function arrayOf(items: object) {
  return { type: 'array', items }
}

export function recordOf(properties: Record<string, object>) {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
}

export const resumeFields = {
  summary: textField,
  experience: arrayOf(recordOf({
    title: textField, organization: textField, startDate: textField, endDate: textField,
    bullets: arrayOf(textField),
  })),
  skills: arrayOf(textField),
  education: arrayOf(recordOf({
    school: textField, degree: textField, field: textField, startYear: textField, endYear: textField,
  })),
  projects: arrayOf(recordOf({
    name: textField, description: textField, link: textField, technologies: arrayOf(textField),
  })),
  certifications: arrayOf(recordOf({ name: textField, issuer: textField, year: textField })),
}
