import { Document, Page, StyleSheet, Text, View, renderToStream } from '@react-pdf/renderer'
import type { ResumeLinks, TailoredResume } from '../../../shared/resume'
import { sortEducationDesc, sortExperienceDesc } from '../lib/sortResume'

const styles = StyleSheet.create({
  page: {
    paddingVertical: 48,
    paddingHorizontal: 56,
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: '#1e293b',
    lineHeight: 1.45,
  },
  name: { fontSize: 22, fontFamily: 'Helvetica-Bold', color: '#0f172a' },
  contact: { marginTop: 4, fontSize: 9, color: '#475569' },
  rule: { marginTop: 10, borderBottomWidth: 1, borderBottomColor: '#cbd5e1' },
  section: { marginTop: 16 },
  sectionTitle: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: '#0f172a',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sectionRule: { marginTop: 3, marginBottom: 6, borderBottomWidth: 0.5, borderBottomColor: '#e2e8f0' },
  summary: { fontSize: 10 },
  skills: { fontSize: 10 },
  entry: { marginBottom: 8 },
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  entryTitle: { fontFamily: 'Helvetica-Bold', fontSize: 10.5, color: '#0f172a' },
  entryDates: { fontSize: 9, color: '#64748b' },
  entryOrg: { fontSize: 9.5, color: '#475569', marginBottom: 2 },
  bulletRow: { flexDirection: 'row', paddingLeft: 8 },
  bulletDot: { width: 10 },
  bulletText: { flex: 1 },
})

export interface ResumePdfProps {
  name: string
  email: string
  links: ResumeLinks
  resume: TailoredResume
}

export function ResumePdf({ name, email, links, resume }: ResumePdfProps) {
  const contactLine = [email, links.linkedin, links.portfolio].filter(Boolean).join('  ·  ')
  // Re-sorted at render time so manually edited entries stay reverse-chronological.
  const experience = sortExperienceDesc(resume.experience)
  const education = sortEducationDesc(resume.education)
  const projects = resume.projects ?? []
  const certifications = resume.certifications ?? []

  return (
    <Document title={`${name} — Resume`} author={name}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.contact}>{contactLine}</Text>
        <View style={styles.rule} />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Summary</Text>
          <View style={styles.sectionRule} />
          <Text style={styles.summary}>{resume.summary}</Text>
        </View>

        {resume.skills.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Skills</Text>
            <View style={styles.sectionRule} />
            <Text style={styles.skills}>{resume.skills.join('  ·  ')}</Text>
          </View>
        )}

        {experience.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Experience</Text>
            <View style={styles.sectionRule} />
            {experience.map((exp, i) => (
              <View key={i} style={styles.entry} wrap={false}>
                <View style={styles.entryHeader}>
                  <Text style={styles.entryTitle}>{exp.title}</Text>
                  <Text style={styles.entryDates}>
                    {exp.startDate} — {exp.endDate}
                  </Text>
                </View>
                <Text style={styles.entryOrg}>{exp.organization}</Text>
                {exp.bullets.map((bullet, j) => (
                  <View key={j} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{bullet}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}

        {projects.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Projects</Text>
            <View style={styles.sectionRule} />
            {projects.map((proj, i) => (
              <View key={i} style={styles.entry} wrap={false}>
                <View style={styles.entryHeader}>
                  <Text style={styles.entryTitle}>{proj.name}</Text>
                  {proj.link ? <Text style={styles.entryDates}>{proj.link}</Text> : null}
                </View>
                {proj.technologies.length > 0 && (
                  <Text style={styles.entryOrg}>{proj.technologies.join('  ·  ')}</Text>
                )}
                <Text>{proj.description}</Text>
              </View>
            ))}
          </View>
        )}

        {education.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Education</Text>
            <View style={styles.sectionRule} />
            {education.map((edu, i) => (
              <View key={i} style={styles.entry} wrap={false}>
                <View style={styles.entryHeader}>
                  <Text style={styles.entryTitle}>
                    {edu.degree} in {edu.field}
                  </Text>
                  <Text style={styles.entryDates}>
                    {edu.startYear} — {edu.endYear}
                  </Text>
                </View>
                <Text style={styles.entryOrg}>{edu.school}</Text>
              </View>
            ))}
          </View>
        )}

        {certifications.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Certifications</Text>
            <View style={styles.sectionRule} />
            {certifications.map((cert, i) => (
              <View key={i} style={styles.entry} wrap={false}>
                <View style={styles.entryHeader}>
                  <Text style={styles.entryTitle}>{cert.name}</Text>
                  {cert.year ? <Text style={styles.entryDates}>{cert.year}</Text> : null}
                </View>
                {cert.issuer ? <Text style={styles.entryOrg}>{cert.issuer}</Text> : null}
              </View>
            ))}
          </View>
        )}
      </Page>
    </Document>
  )
}

/** Renders the resume PDF as a Node readable stream (keeps JSX out of route files). */
export function renderResumePdfStream(props: ResumePdfProps) {
  return renderToStream(<ResumePdf {...props} />)
}
