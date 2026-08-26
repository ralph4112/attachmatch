import { Document, Page, StyleSheet, Text, View, renderToStream } from '@react-pdf/renderer'
import type { ResumeLinks } from '../../../shared/resume'

const styles = StyleSheet.create({
  page: {
    paddingVertical: 56,
    paddingHorizontal: 64,
    fontFamily: 'Helvetica',
    fontSize: 10.5,
    color: '#1e293b',
    lineHeight: 1.55,
  },
  name: { fontSize: 20, fontFamily: 'Helvetica-Bold', color: '#0f172a' },
  contact: { marginTop: 4, fontSize: 9, color: '#475569' },
  rule: { marginTop: 12, borderBottomWidth: 1, borderBottomColor: '#cbd5e1' },
  date: { marginTop: 24, fontSize: 10.5 },
  recipient: { marginTop: 16 },
  recipientLine: { fontSize: 10.5 },
  subject: {
    marginTop: 16,
    fontFamily: 'Helvetica-Bold',
    fontSize: 10.5,
    color: '#0f172a',
  },
  salutation: { marginTop: 16 },
  paragraph: { marginTop: 12, textAlign: 'justify' },
  signoff: { marginTop: 24 },
  signoffName: { marginTop: 28, fontFamily: 'Helvetica-Bold', color: '#0f172a' },
})

export interface CoverLetterPdfProps {
  name: string
  email: string
  links: ResumeLinks
  companyName: string
  roleTitle: string
  letterText: string
  date?: Date
}

/** Splits the letter body into paragraphs; single newlines inside a paragraph become spaces. */
function toParagraphs(letterText: string): string[] {
  const paragraphs = letterText
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
  return paragraphs.length > 0 ? paragraphs : [letterText.trim()]
}

export function CoverLetterPdf({
  name,
  email,
  links,
  companyName,
  roleTitle,
  letterText,
  date = new Date(),
}: CoverLetterPdfProps) {
  const contactLine = [email, links.linkedin, links.portfolio].filter(Boolean).join('  ·  ')
  const dateLine = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <Document title={`${name} — Cover Letter — ${roleTitle}`} author={name}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.contact}>{contactLine}</Text>
        <View style={styles.rule} />

        <Text style={styles.date}>{dateLine}</Text>

        <View style={styles.recipient}>
          <Text style={styles.recipientLine}>The Hiring Manager,</Text>
          <Text style={styles.recipientLine}>{companyName}</Text>
        </View>

        <Text style={styles.subject}>Re: Application for the {roleTitle} position</Text>

        <Text style={styles.salutation}>Dear Hiring Manager,</Text>

        {toParagraphs(letterText).map((paragraph, i) => (
          <Text key={i} style={styles.paragraph}>
            {paragraph}
          </Text>
        ))}

        <Text style={styles.signoff}>Yours sincerely,</Text>
        <Text style={styles.signoffName}>{name}</Text>
      </Page>
    </Document>
  )
}

/** Renders the cover letter PDF as a Node readable stream (keeps JSX out of route files). */
export function renderCoverLetterPdfStream(props: CoverLetterPdfProps) {
  return renderToStream(<CoverLetterPdf {...props} />)
}
