import { Markdown } from './Markdown.jsx'
import { Reveal } from './Reveal.jsx'

const FENCE = /^\s*(```|~~~)/
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/

// Inline markup is dropped from card titles: they render as plain text in the same
// style as the list-page cards, not through the Markdown pipeline.
function plainText(heading) {
  return heading.replace(/[*_`]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
}

/**
 * Splits markdown at its shallowest heading level, ignoring lines inside code fences,
 * where a shell comment would otherwise read as a heading. Text before the first
 * heading becomes an untitled section.
 */
function splitSections(content) {
  const lines = (content || '').split('\n')
  const headings = []
  let fenced = false
  lines.forEach((line, i) => {
    if (FENCE.test(line)) fenced = !fenced
    const match = !fenced && HEADING.exec(line)
    if (match) headings.push({ line: i, level: match[1].length, title: match[2] })
  })
  if (headings.length === 0) return [{ title: null, body: content }]

  const top = Math.min(...headings.map((h) => h.level))
  const starts = headings.filter((h) => h.level === top)
  const sections = []
  const preamble = lines.slice(0, starts[0].line).join('\n').trim()
  if (preamble) sections.push({ title: null, body: preamble })
  starts.forEach((h, i) => {
    const end = i + 1 < starts.length ? starts[i + 1].line : lines.length
    sections.push({
      title: plainText(h.title),
      body: lines
        .slice(h.line + 1, end)
        .join('\n')
        .trim(),
    })
  })
  return sections
}

/** Markdown rendered as one card per top-level section, like the list pages. */
export function MarkdownCards({ content }) {
  return (
    <ol className="pp-itemlist">
      {splitSections(content).map((section, index) => (
        <Reveal as="li" key={`${index}-${section.title}`} delay={Math.min(index, 6) * 40}>
          <section className="pp-card pp-item__body">
            {section.title && <h2 className="pp-card__title">{section.title}</h2>}
            {section.body && <Markdown content={section.body} />}
          </section>
        </Reveal>
      ))}
    </ol>
  )
}
