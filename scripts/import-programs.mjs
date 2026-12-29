// Turns the official requirement text of a program into checks. Whatever it can't read stays in the university's own words for the student to confirm.
import { slug, text, uoftRule } from './import-parse.mjs'

const UOFT = /\b[A-Z]{3}[A-Z\d]\d{2}[HY]\d\b/g
const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }
const round = (n) => Math.round(n * 100) / 100
const uniq = (list) => [...new Set(list)]
const clip = (s, max = 320) => (s.length <= max ? s : `${s.slice(0, s.lastIndexOf(' ', max)).replace(/[\s,/;:(]+$/, '')}...`)
const sentence = (s) => (s = s.replace(/^[\s,;:.*)-]+|[\s,;:(-]+$/g, ''), s && s[0].toUpperCase() + s.slice(1))
const either = (codes, word) => (codes.length < 2 ? codes.join('') : `${codes.slice(0, -1).join(', ')} ${word} ${codes.at(-1)}`)

/** Courses everyone has to take, side by side on the page, read better as one requirement. */
function joined(items) {
  const out = []
  for (const x of items) {
    const last = out.at(-1)
    if (x.must && last?.must && last.section === x.section && !x.label) { last.need = round(last.need + x.need); last.codes = uniq([...last.codes, ...x.codes]) }
    else if (last && !x.must && x.codes.length && last.section === x.section && last.text === x.text && last.codes.join() === x.codes.join()) last.need = round(last.need + x.need)
    else out.push({ ...x })
  }
  return out
}

/** Gives every requirement a short name of its own and an id that survives a reread. */
function named(items) {
  const [labels, ids] = [new Map(), new Set()]
  return items.map(({ section, label, must, codes, need, text: words, shared }) => {
    let name = label || (codes.length && codes.length <= 3 ? either(codes, must ? 'and' : 'or') : section || (must ? 'Required courses' : codes.length ? `Choice of ${codes.length} courses` : 'Also required'))
    name = clip(sentence(name), 60)
    const n = (labels.get(name) ?? 0) + 1
    labels.set(name, n)
    if (n > 1) name = `${name}, part ${n}`
    let id = slug(name).slice(0, 40)
    while (ids.has(id)) id += 'x'
    ids.add(id)
    return { id, label: name, text: clip(words || (must ? `${either(codes, 'and')}.` : `${either(codes, 'or')}.`)), ...(codes.length && need > 0 && { need, codes: codes.join(',') }), ...(shared && { shared: true }) }
  })
}

/* University of Toronto */

const lines = (html) => text(html.replace(/<li[^>]*>/g, '<br>* ').replace(/<\/?(p|br|ol|ul|div|h\d|tr|table)\b[^>]*>/g, '\u0001')).split('\u0001').map((l) => l.trim()).filter(Boolean)
const LEVELS = [[/\b([1-4])00\s*\+|\b([1-4])00[- ]?(?:level)? (?:or|and) (?:higher|above)|\b([1-4])00[- ]level or higher/, (m) => [+(m[1] ?? m[2] ?? m[3]), 9]],
  [/\b([1-4])00(?:[- ]level|-series)?\s*(?:\/|-|and\/or|and|or|,)\s*([1-4])00/, (m) => [+m[1], +m[2]]], [/\b([1-4])00[- ]?(?:level|series)|\b([1-4])00\b/, (m) => [+(m[1] ?? m[2]), +(m[1] ?? m[2])]]]
const level = (s) => { for (const [r, f] of LEVELS) { const m = r.exec(s); if (m) return f(m) } }
const AMOUNT = /(\d+(?:\.\d+)?)\s*(?:(?!credits?\b)[\w/+-]+\s+){0,5}?credits?\b/i
const COUNT = /\b(one|two|three|four|five|six|\d)\s+(?:(?:additional|other|further|more|half|0\.5)\s+)*(?:credit\s+)?(?:[A-Z]{3}\s+)?(?:[1-4]00\+?[- ]?(?:level)?\s+)?(?:courses?|of(?: the following)?)\b/i

/** `known` maps every course code to its credits, `subjects` maps a department's name to its three-letter codes. */
export function uoftProgram(html, known, subjects, title = '') {
  const all = lines(html)
  // Most programs live mainly in one subject. A department's name stands for that one too when it is in the program's name.
  const counts = Map.groupBy((html.match(UOFT) ?? []).map((c) => c.slice(0, 3)), (p) => p)
  const topic = title.replace(/\s*(?:\b(?:specialist|major|minor)\b|[(:-]).*$/i, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const home = [...counts].sort((a, b) => b[1].length - a[1].length)[0]?.[0]
  const size = (r) => ('course' in r ? known.get(r.course) ?? (r.course[6] === 'Y' ? 1 : 0.5) : r.all ? r.all.reduce((s, x) => s + size(x), 0) : r.any ? Math.min(...r.any.map(size)) : r.n * 0.5)
  const inside = (r) => ('course' in r ? [r.course] : 'manual' in r ? [] : (r.all ?? r.any ?? r.of).flatMap(inside))
  const prefixes = new Set([...known.keys()].map((c) => c.slice(0, 3)))

  /** Every course a phrase names itself: codes, or a subject with an optional level ("300-level LIN courses", "philosophy courses"). */
  function from0(s, listed = false) {
    const not = new Set((/(?:except|excluding|other than)\b([^;]*)/i.exec(s)?.[1] ?? '').match(UOFT) ?? [])
    const codes = (s.match(UOFT) ?? []).filter((c) => !not.has(c))
    for (const bit of s.replace(UOFT, ' ').split(/[;:]/)) {
      const subs = (bit.match(/\b[A-Z]{3}\b/g) ?? []).filter((p) => prefixes.has(p))
      if (!subs.length && !codes.length && !listed) for (const [name, list] of subjects) if (new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(bit)) subs.push(...list, ...(home && title.toLowerCase().startsWith(name.toLowerCase().replace(/ (?:program|centre|institute)$/, '')) ? [home] : []))
      // "Courses offered by the Canadian Studies Program" in the Canadian Studies minor.
      if (home && !subs.length && topic.length > 3 && new RegExp(`offered by (?:the )?[^,]{0,30}${topic}`, 'i').test(bit)) subs.push(home)
      const [lo, hi] = level(bit) ?? [1, 9]
      if (subs.length) codes.push(...[...known.keys()].filter((c) => subs.includes(c.slice(0, 3)) && +c[3] >= lo && +c[3] <= hi && !not.has(c)))
    }
    return uniq(codes)
  }
  /** The same, with the lists it points to. */
  const from = (line) => {
    const s = line.replace(/Group \w+ (?:in|\((?:any of )?)\s*(?=Cluster)/g, '')
    const refs = [...s.matchAll(/\b(Sub-?groups?|Groups?|Lists?|Clusters?|Category|Categories|Areas?|Streams?|Tables?)\s+((?:[A-Z]|\d{1,2}|I{1,3})\b(?:\s*\([ivx\d]+\))?(?:\s*(?:,|\/|or|and\/or|and|&)+\s*(?:either |or |and )?(?:Sub-?group |Group |List |Area |Category )?(?:[A-Z]|\d|I{1,3})\b)*)/gi)]
    const keys = refs.flatMap(([, kind, list]) => (list.match(/\b(?:[A-Z]|\d{1,2}|I{1,3})\b/g) ?? []).map((k) => `${/sub/i.test(kind) ? 'sub' : /cluster/i.test(kind) ? 'cluster' : ''}${k.toUpperCase()}`))
    if (/Core (?:Group|list)/i.test(s)) keys.push('CORE')
    const low = s.toLowerCase()
    keys.push(...[...groups.keys()].filter((k) => k[0] === '"' && low.includes(k.slice(1))))
    const listed = uniq(keys.flatMap((k) => groups.get(k) ?? []))
    const [lo, hi] = level(s.replace(UOFT, '')) ?? [1, 9]
    const wide = listed.filter((c) => +c[3] >= lo && +c[3] <= hi)
    // "0.5 credit in PSY at the 300-level from Cluster A" is limited to that cluster.
    const own = listed.length && /\bin [A-Z]{3}\b[^.]*\bfrom\b/.test(s) ? s.match(UOFT) ?? [] : from0(s, listed.length > 0)
    return uniq([...own, ...(wide.length ? wide : listed)])
  }

  // Lists such as "Group A" or "Society-Culture Courses" are defined once, under a heading, and used by the lines that give amounts.
  const groups = new Map()
  const body = []
  const put = (map, key, codes) => key && map.set(key, uniq([...(map.get(key) ?? []), ...codes]))
  const bare = (l) => { const codes = l.match(UOFT) ?? []; return codes.length > 0 && !AMOUNT.test(l) && !COUNT.test(l) && l.replace(UOFT, '').replace(/\((?:formerly|\.?\d)[^)]*\)|\bor\b|\band\b/gi, '').replace(/[^a-z]/gi, '').length < codes.length * 4 }
  const asked = all.filter((l) => AMOUNT.test(l) || COUNT.test(l)).join(' ').toLowerCase()
  const key = (l) => l.replace(/\(.*?\)|[:*]|\d+(?:\.\d+)? credits?/g, '').replace(/^(?:additional|list of|eligible|approved)\s+|\s+(?:courses?|electives?|list)\s*$/gi, '').trim().toLowerCase()
  let open = []
  let done = false
  let used = false
  for (const [i, raw] of all.entries()) {
    const l = raw.replace(/^\*\s*/, '')
    const codes = l.match(UOFT) ?? []
    const list = bare(l)
    const head = /^(Core )?(Sub-?group|Group|List|Cluster|Category|Area|Stream|Table)s?\b\s*([A-Z]|\d{1,2}|I{1,3})?\s*(?:\(([ivx]+|\d)\))?(?![a-z])/i.exec(l)
    const title = l.length < 120 && !codes.length && !AMOUNT.test(l) && !COUNT.test(l) && !/^\d+[.)]/.test(l) ? key(l) : ''
    if (head && (head[1] || head[3]) && (!codes.length || list || /^[^:]{0,90}:/.test(l)) && !/^[^:]*credits? from/.test(l)) {
      const name = (head[3] ?? 'Core').toUpperCase()
      open = [...(/sub|cluster/i.test(head[2]) ? open.filter((g) => !/^(?:sub|cluster)/.test(g)).slice(0, 1) : []), `${/sub/i.test(head[2]) ? 'sub' : /cluster/i.test(head[2]) ? 'cluster' : ''}${name}`]
      const long = key(l.replace(/^[^:\u2013-]*[:\u2013-]\s*/, '').replace(UOFT, ''))
      if (long.length > 6 && asked.includes(long)) open.push(`"${long}`)
      const more = from0(l)
      for (const g of open) put(groups, g, more)
      done = false
      used = true
      continue
    }
    if (title.length > 5 && !/\byear|fundamental|^required|^core/i.test(title) && !/^\d+[.)]/.test(all[i + 1] ?? '') && all.slice(i + 1, i + 3).some(bare) && (asked.includes(title) || (used && !/year|required|core/i.test(title)))) { open = [`"${title}`]; put(groups, open[0], []); done = false; continue }
    if (/^(notes?|n\.b\.)\b[^:]{0,20}:?$/i.test(l)) { done = true; open = []; continue }
    if (/^(?:first|second|third|fourth|upper|later|higher|final|years?\b)[^.]{0,60}(?:years?|\d)\b[^.]{0,50}:?/i.test(l) && l.length < 160) { done = false; open = [] }
    if (open.length && (list || /^any \d00/i.test(l))) { for (const g of open) put(groups, g, from0(l)); continue }
    if (open.length && /^\(?(?:sub-?group|note)/i.test(l)) continue
    if (open.length && (codes.length || AMOUNT.test(l))) open = []
    if (/^\d+[.)]/.test(raw) && AMOUNT.test(l)) used = true
    if (!done && !/^\*?\s*(note|n\.b|notes)\b/i.test(l)) body.push(l)
  }

  const first = all.slice(0, 7).filter((l) => !/\bfrom\b|sub-?total|^\W*note|depending on|^(?:\W*(?:first|second|third|fourth|upper|later|higher|year)\b)|^\d+[.)]\s|^[a-z][.)]/i.test(l) && !(l.replace(/\(.*$/, '').match(UOFT)))
  const found = /total credits?:?\s*(\d+(?:\.\d+)?)()/i.exec(all.join(' \u0001 ')) ?? /(\d+(?:\.\d+)?)(?:\s*(?:[-\u2013]|to|or)\s*(\d+(?:\.\d+)?))?\s*(?:[a-z]+\s+){0,2}credits?\b/i.exec(first.join(' \u0001 ')) ?? /total[^.\d]{0,30}(\d+(?:\.\d+)?)()\s*credits/i.exec(all.join(' '))
  const years = all.map((l) => /^\W*(?:first|second|third|fourth|upper|later|higher|final|year)[^.]{0,40}\((\d+(?:\.\d+)?)[^)]*credits?/i.exec(l)?.[1]).filter(Boolean)
  const total = found ? +found[1] : round(years.reduce((s, n) => s + +n, 0))
  const items = []
  const extra = []
  let section = ''
  const add = (x) => items.push({ section, codes: [], need: 0, ...x })
  let headed = false

  let sink = null
  let including = false
  // Leaves the amounts and codes, without the advice around them. "Any 5 courses (2.5 credits) from" becomes "2.5 credits from".
  const tidy = (s) => {
    // "PSY201H1 (or one of ECO220Y1/ STA220H1)" is a choice, not advice.
    let t = s.replace(/\*/g, '').replace(/\(or (?:one of )?([^()]*)\)/gi, (m, x) => (UOFT.test(x) | (UOFT.lastIndex = 0) ? `/ ${x}` : ' '))
    for (let last = ''; last !== t; ) { last = t; t = t.replace(/\(([^()]*)\)/g, (m, x) => (/^\d+(?:\.\d+)? credits?$/i.test(x.trim()) ? `\u0002${x}\u0003` : UOFT.test(x) | (UOFT.lastIndex = 0) && !/\b(?!and\b|or\b)[a-z]{3,}\b/i.test(x.replace(UOFT, '')) ? `\u0004${x}\u0005` : ' ')) }
    t = t.replace(/\u0004/g, '(').replace(/\u0005/g, ')')
    const paren = /\u0002([^\u0003]*)\u0003/.exec(t)
    const rest = t.replace(/\u0002[^\u0003]*\u0003/g, ' ')
    t = paren && !(AMOUNT.exec(rest)?.index < paren.index) ? `${paren[1]} from ${rest.replace(/^\W*(?:any|all|choose|a minimum|at least)?\b[^:]{0,60}?(?:\bfrom|\bof)\b(?: the following)?:?/i, '')}` : rest
    return t.replace(/([HY]\d\)?)\s*[.;,]\s+(?:(?:A|An|If|While|Transfer|Students?|The|Note|It|These|This|Other|Note that)\s+[a-z]|while\b|see\b|whichever\b).*$/, '$1').replace(/\s+/g, ' ').trim()
  }
  for (const [at, raw] of body.entries()) {
    let l = raw
    l = l.replace(/^\(?(?:\d{1,2}|[a-z]|[ivx]+)[.)](?!\d)\s*/i, '').replace(/^\d\.(?=\d\.\d)/, '').replace(/\bsee note\s*\d*\b/gi, '').replace(/,\s*or\b/gi, ' or').replace(/[,;]$/, '').replace(/\(\s*\)/g, '')
    if (!l || /^\(?\d+(?:\.\d+)? credits?\)?:?$|^total credits/i.test(l) || /(?:strongly )?(?:recommended|encouraged)[^.]{0,30}\.?$/i.test(l) && !AMOUNT.test(l)) continue
    // A course on its own line with its title.
    l = l.replace(/^([A-Z]{3}[A-Z\d]\d{2}[HY]\d)\s*[:(\u2013-]?\s*[A-Z][^/]*$/, (m, c) => ((m.match(UOFT) ?? []).length === 1 && !/[;,/]/.test(m) ? c : m))
    const codes = l.match(UOFT) ?? []
    const titled = /^([^:]{3,90}):\s*(.*)$/.exec(l)
    // Lists that follow "1.5 credits from the groups below:" belong to that line.
    if (sink) {
      if (bare(l) || (titled && bare(titled[2]) && !UOFT.test(titled[1]) | (UOFT.lastIndex = 0) && !/year|required|core/i.test(titled[1]))) { sink.codes = uniq([...sink.codes, ...from0(l, true)]); continue }
      if (/^(?:any|all) .*\bcourses?\b/i.test(l) && !AMOUNT.test(l) && !COUNT.test(l)) { sink.codes = uniq([...sink.codes, ...from0(l)]); continue }
      if (!codes.length && !AMOUNT.test(l) && !COUNT.test(l) && l.length < 90 && body[at + 1] && bare(body[at + 1])) continue
      sink = null
    }
    if (titled && /suggested|recommended|related courses/i.test(titled[1]) && !AMOUNT.test(titled[2])) continue
    if (/^(?:suggested|recommended)\b/i.test(l) && l.length < 80) { sink = { codes: [] }; continue }
    if (!/^at least|^no more|^including/i.test(l)) including = false
    // The line that sets the size of the whole program, with its limits by level.
    if (!headed && found && new RegExp(`\\b${found[1].replace('.', '\\.')}\\b[^a-z]*credits`, 'i').test(l) && !(codes.length && !/^\(/.test(l))) {
      headed = true
      const rest = l.slice(l.indexOf('credit') + 7)
      for (const m of rest.matchAll(/(\d+(?:\.\d+)?)(?:\s*credits?)?[^.\d]{0,60}?(?:\bof which\b[^.\d]{0,40})?([34])00\s*(\+|[- ]?level|\/4)?/g)) extra.push({ need: +m[1], lo: +m[2] })
      if (!/^\(?\d|total/i.test(l) && /\)?\s*:?$/.test(l)) section = sentence(l.replace(/\(.*$/, ''))
      continue
    }
    if (!codes.length && !AMOUNT.test(l) && !COUNT.test(l)) {
      if (/^no more than|\bmust\b|\brequired?\b(?! courses)|\bat least\b|\bmaximum\b|\bup to\b|inquiry-based/i.test(l) && l.length > 25 && !/^no specific|placement|recommended|encouraged|contact|consult/i.test(l)) add({ text: l, label: /inquiry/i.test(l) ? 'Integrative, inquiry-based activity' : '' })
      else if (l.length < 90 && !/\b(?:can|may|must|should|is|are|will|recommended)\b/i.test(l)) section = sentence(l.replace(/\(.*?\)|:.*$/g, ''))
      continue
    }
    if (total && +AMOUNT.exec(l)?.[1] === total && !codes.length && /following|as follows|distribution|including:/i.test(l) && !items.length) { headed = true; continue }
    if (/may be (?:substituted|replaced|counted)|may (?:request|substitute)/i.test(l) && !codes.length) { add({ text: l, label: 'Limit on what counts' }); continue }
    if (/^(?:no more than|a maximum|up to|transfer credits|at most|only|students (?:may|can|who|in|are)|please|it is|for questions|sub-?total)/i.test(l)) { if (/^(no more|a max|at most|only|up to)/i.test(l)) add({ text: l, label: 'Limit on what counts' }); continue }
    // "First Year (2.5 credits): ..." and "Data analysis: ..." name what follows.
    let label = ''
    const head = /^([^:]{3,90}?):\s*(.*)$/.exec(l)
    if (head && !UOFT.test(head[1]) | (UOFT.lastIndex = 0) && !/\bfrom\b|\bof\b.*follow/.test(head[1]) && !COUNT.test(head[1]) && !(AMOUNT.test(head[1].replace(/\(.*?\)/g, '')))) {
      const title = sentence(head[1].replace(/\(.*?\)/g, ''))
      if (/\byear|higher|required/i.test(title)) section = title; else label = title
      l = head[2]
      if (!l || /^\(?\d+(?:\.\d+)? credits?\)?$/i.test(l)) { section = title; continue }
    }
    // One line may hold several amounts.
    for (const part of l.split(/(?:[;.]|,?\s+and|,?\s+plus|,)\s+(?=(?:an? )?(?:additional |at least (?:one )?)?\d\.\d (?:additional |further )?credits?\b(?![^(]*\)))/i)) {
      const conditions = [...part.matchAll(/\(([^()]*\b(?:at least|no more than|must|maximum|up to)\b[^()]*)\)/gi)].map((m) => m[1])
      const words = conditions.reduce((s, c) => s.replace(`(${c})`, ''), part).trim()
      const plain = tidy(words)
      const amount = AMOUNT.exec(plain)
      const count = !amount && COUNT.exec(plain)
      const need = amount ? +amount[1] : count ? (NUMBER[count[1].toLowerCase()] ?? +count[1]) * 0.5 : 0
      const formula = uoftRule((amount ? plain.slice(amount.index + amount[0].length).replace(/^[^:]*?(?::|\bfrom\b(?: the following)?:?|(?=[([]?\s*[A-Z]{3}\d))/, '') : plain).replace(/^(?:all of|both|the following)\s*:?/i, '').replace(/\b(?:strongly )?recommended\b/gi, '').replace(/\bOR\b/g, 'or').replace(/\bAND\b/g, 'and').replace(/\s+/g, ' ').trim())
      const clean = formula && !JSON.stringify(formula).includes('manual')
      const parts = clean ? (formula.all ?? [formula]) : []
      if (clean && (!need || (parts.length > 1 && round(size(formula)) === need) || (!formula.any && parts.length === 1 && round(size(formula)) === need))) {
        const several = parts.length > 1
        for (const r of parts) add({ must: 'course' in r, codes: uniq(inside(r)), need: round(size(r)), label: several ? '' : label, text: 'course' in r ? '' : parts.length === 1 ? sentence(part) : '' })
        if (several && label) for (const x of items.slice(-parts.length)) x.section = label
      } else {
        const list = from(plain)
        const topic = /credits?\s+(?:in|of)\s+(?:the )?([a-z][a-z ,&-]{3,50}?)\s*(?:from|:|\()/i.exec(words)?.[1]
        const fill = (/to (?:a|the|bring the program|reach a|make a)?\s*total|to total|totall?ing/i.test(plain) && +amount?.[1] === total) || (!amount && total && /^(?:the )?remaining (?:courses|credits)/i.test(plain))
        const point = /follow|below|listed|list|groups?|areas?|clusters?|approved|:$/i.test(plain) || at + 1 < body.length && bare(body[at + 1]) && /from:?$/i.test(plain)
        const next = body[at + 1] ?? ''
        const late = need && !fill && (point && (!list.length || /listed below|list below|groups? below/i.test(plain)) || !(plain.match(UOFT) ?? []).length && !/^\d+[.)]/.test(next) && /^[A-Z]{3}[A-Z\d]\d{2}[HY]\d/.test(next) && !AMOUNT.test(next))
        if (late && !/listed below|below/i.test(plain)) list.length = 0
        if (late) { add({ codes: list, need, label, text: sentence(part) }); sink = items.at(-1) }
        else if (!need && bare(plain) && codes.length > 3 && !plain.includes('/')) add({ must: true, codes: uniq(codes), need: round(codes.reduce((s, c) => s + (known.get(c) ?? 0.5), 0)), label })
        else if ((need || fill) && list.length) add({ codes: list, need: fill ? -1 : need, label: label || (topic && !/following|course/.test(topic) ? topic : ''), text: sentence(part) })
        else add({ text: sentence(part), label, need: fill ? -1 : need })
      }
      if (/inquiry-based/i.test(part) && items.length && items.at(-1).need > 0) Object.assign(items.at(-1), { shared: true, label: 'Integrative, inquiry-based activity' })
      if (including && items.length) items.at(-1).shared = true
      if (/includ(?:e|ing):?$/i.test(l)) including = true
      if (/\b(?:one|two|three|same|single|each)\b(?! (?:courses?|credits?|0\.5|half))[^.]{0,40}\b(?:areas?|groups?|clusters?|streams?|languages?|categories)\b/i.test(plain) && (sink || items.at(-1)?.codes.length)) add({ text: sentence(part), label: 'Also check' })
      for (const c of conditions) add({ text: `${sentence(c)}.`, label: 'Also check' })
    }
  }
  const sum = () => round(items.filter((x) => x.need > 0 && !x.shared).reduce((s, x) => s + x.need, 0))
  const rest = items.filter((x) => x.need < 0)
  if (rest.length) { const left = round(total - sum()); rest[0].need = Math.max(left, 0); for (const x of rest.slice(1)) x.need = 0 }
  // "Students complete 4.0 credits of ..." repeats the size of the program.
  const whole = items.findIndex((x) => total && x.need === total && !x.shared && !(x.text.match(UOFT) ?? []).length)
  if (whole >= 0 && items.filter((x) => x.need > 0 && !x.shared).length > 1) items.splice(whole, 1)
  // A long list after the numbered lines describes what may be chosen, it isn't owed on top.
  if (total) while (sum() > total) {
    const i = items.findLastIndex((x) => x.must && !x.shared && items.filter((y) => y.must && y.section === x.section).length > 3)
    const j = i < 0 ? items.findLastIndex((x) => /^at least/i.test(x.text) && !x.shared && x.need > 0 && x.codes.length) : -1
    if (i >= 0) { const { section } = items[i]; for (const x of [...items]) if (x.section === section && !x.text) items.splice(items.indexOf(x), 1) } else if (j >= 0) items[j].shared = true
    else break
  }
  const read = round(items.filter((x) => x.codes.length && !x.shared).reduce((s, x) => s + x.need, 0))
  // More than the program asks for means a line was misread: better the official words than a wrong check.
  if (total && read > total) for (const x of items) if (x.codes.length) Object.assign(x, { codes: [], need: 0, text: x.text || `${either(x.codes, x.must ? 'and' : 'or')}.` })
  const out = joined(items)
  if (total && read !== total) out.push({ section: '', codes: [], need: 0, label: read > total ? 'Check the whole program' : 'Rest of the program', text: read > total ? 'Pathway could not turn these rules into checks. Compare them with the official page.' : `Pathway read ${read.toFixed(1)} of the ${total.toFixed(1)} credits here. See the official page for the rest.` })
  const every = uniq(out.flatMap((x) => x.codes))
  for (const { need, lo } of extra) {
    const codes = every.filter((c) => +c[3] >= lo)
    if (codes.length) out.push({ codes, need, shared: true, label: lo === 4 ? '400-level credits' : 'Upper-level credits', text: `At least ${need.toFixed(1)} credits of the program at the ${lo}00 level${lo === 3 ? ' or higher' : ''}.` })
  }
  return { total, read, stated: sum(), partial: total ? read !== total : !read || items.some((x) => !x.codes.length && AMOUNT.test(x.text)), requirements: named(out) }
}

/* New York University */

const NYU_CODE = /\b[A-Z]{2,7}-[A-Z]{2} \d+\b/g
const CORE = /general education|college core|core curriculum|foundations of (?:contemporary|scientific)|expository|liberal arts core|foreign language$/i
const cell = (s) => text(s ?? '').replace(/\s+/g, ' ').trim()
const nyuRows = (table) => [...table.matchAll(/<tr class="([^"]*)"[^>]*>([\s\S]*?)<\/tr>/g)].flatMap(([, cls, row]) => {
  const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1])
  if (!cells.length) return []
  const note = /courselistcomment/.test(row)
  const hours = row.includes('hourscol') ? cell(cells.at(-1)) : ''
  return [{ kind: /areaheader/.test(cls) ? 'head' : /listsum/.test(cls) ? 'sum' : /orclass/.test(cls) ? 'or' : note ? 'note' : 'course', inner: cells[0].includes('blockindent'),
    words: cell(cells[0]).replace(/\b([A-Z]{2,7}-[A-Z]{2} \d)00[- ]level/g, '$1XX level'), title: note ? '' : cell(cells[1]), hours: hours ? hours.split(/\s*[-\u2013]\s*/).map(Number) : null,
    codes: uniq((cell(cells[0]).replace(/\d00[- ]level/g, '').match(NYU_CODE) ?? [])) }]
})

/** Courses a phrase points to: codes, "SOC-UA electives", "HIST-UA 1XX or above", a list further down the page, or any course of a department it names. */
function nyuFrom(text, { known, subjects, lists }) {
  const words = text.replace(/\b([A-Z]{2,7}-[A-Z]{2} \d)00[- ]level/g, '$1XX')
  const low = words.toLowerCase()
  const key = [...lists.keys()].find((k) => low.includes(k))
  if (key) return { codes: lists.get(key) }
  const out = words.match(NYU_CODE) ?? []
  const range = (subject, lo, hi) => [...known.keys()].filter((c) => { const [s, n] = c.split(' '); return s === subject && +n >= lo && +n <= hi })
  const from = /(?:numbered|level|at) (?:at )?(\d{2,3}) (?:or|and) (?:above|higher)|\b(\d00)[- ]level|(?:above,? (?:the )?(?:[A-Z]+-[A-Z]{2} )?)(\d{2,3}) level|the (\d00)[- ]level/i.exec(words)
  const lo = +(from?.[1] ?? from?.[2] ?? from?.[3] ?? from?.[4] ?? 0)
  const hi = from && !/above|higher|\+/i.test(words) ? lo + 99 : 8999
  if (/at or above|at, or above|\d or (?:above|higher)/i.test(words) && out.length === 1) return { codes: range(out[0].split(' ')[0], +out[0].split(' ')[1], 8999) }
  for (const [, subject, n, x] of words.matchAll(/\b([A-Z]{2,7}-[A-Z]{2})\b(?: ?(\d*)(X{1,3}|-{2,}))?(?! ?\d)/g)) {
    const base = +(n || 0) * 10 ** (x?.startsWith('X') ? x.length : 0)
    out.push(...(n ? range(subject, base, /above|higher/i.test(words) ? 8999 : base + 10 ** x.length - 1) : range(subject, lo, hi)))
  }
  if (out.length || /\barea|categor|designated|focus|grouping|\bgroup\b|track|\blist|advanced|upper-level|approved|capstone|seminar|workshop|sequence|research|thesis|non-|internship/i.test(words)) return { codes: uniq(out) }
  const named = subjects.filter(([name]) => new RegExp(`\\b${name}(?: (?!or\\b|and\\b)[a-z]+){0,2} (?:courses?|electives?|department)\\b|(?:courses?|electives?) (?:in|from) (?:the )?${name}\\b`, 'i').test(words)).map(([, code]) => code)
  const home = named[0] ?? (/\b(?:in|of|offered by) the department|major electives?$|departmental electives?/i.test(words) ? lists.home : '')
  return { codes: home && /course|elective/i.test(words) ? range(home, lo, hi) : [] }
}

/** One table of the bulletin, with its rows read as requirements. `known` maps every course code to its credits. */
function nyuTable(table, context) {
  const { known } = context
  const items = []
  let [section, skip, pool, sum, listed] = ['', false, null, 0, 0]
  const worth = (codes) => codes.reduce((s, c) => s + (known.get(c) ?? 4), 0)
  for (const row of nyuRows(table)) {
    const hours = row.hours?.[0]
    if (row.kind === 'sum') { sum = hours; continue }
    if (hours) listed += hours
    if (row.kind === 'head') { section = row.words.replace(/:$/, ''); skip = CORE.test(section); pool = null; continue }
    if (skip || /^(?:other|general|free|unrestricted) elective|elective credits$/i.test(row.words) && !/major|minor/i.test(row.words)) { pool = null; continue }
    const last = items.at(-1)
    if (row.kind === 'or') { if (last) { if (last.alt === undefined || !pool) last.must = false; last.codes = uniq([...last.codes, ...row.codes]) } continue }
    if (row.kind === 'course') {
      if (pool && !hours) { pool.codes = uniq([...pool.codes, ...row.codes]); continue }
      pool = null
      // A row without credits under a heading is a course to choose from, not one that is owed.
      if (row.codes.length && !hours) { const list = last?.list === section ? last : (items.push({ section, list: section, codes: [], need: 0, text: `Choose from the courses listed under "${section}".` }), items.at(-1)); list.codes.push(...row.codes); continue }
      if (row.codes.length) items.push({ section, codes: row.codes, need: hours, must: true })
      continue
    }
    // A comment is a heading, a choice with its options below, or a requirement in words.
    if (!hours) {
      // "CSCI-UA 400-level elective" between the options of a choice is one more option.
      if (pool && row.inner) { pool.codes = uniq([...pool.codes, ...nyuFrom(row.words, context).codes]); continue }
      const count = COUNT.exec(row.words) ?? /\b(one|two|three|four|five|six)\b/i.exec(row.words)
      if (/select|choose|\bof the following\b/i.test(row.words) && count) items.push(pool = { section, codes: [], count: NUMBER[count[1].toLowerCase()] ?? +count[1], need: 0, text: sentence(row.words) })
      else if (row.words.length < 70 && !pool) section = sentence(row.words)
      else if (row.words.length >= 70) items.push({ section, codes: [], need: 0, text: row.words })
      continue
    }
    const { codes } = nyuFrom(row.words, context)
    // "Select three Sociology courses" with three rows "SOC-UA ---" under it is one requirement.
    if (pool?.count && /^[A-Z]{2,7}-[A-Z]{2}\b[^a-z]*$/.test(row.words)) {
      if (!pool.fed) pool.codes = nyuFrom(pool.text, context).codes
      if (!pool.codes.length) pool.codes = codes
      pool.fed = (pool.fed ?? 0) + hours
      continue
    }
    pool = { section, codes, need: hours, text: /^[A-Z]{2,7}-[A-Z]{2}\W*$/.test(row.words) ? `Any ${row.words.slice(0, row.words.indexOf('-') + 3)} course.` : sentence(row.words) }
    items.push(pool)
  }
  for (const x of items) {
    if (x.count) x.need = x.fed ?? x.count * Math.min(4, ...x.codes.map((c) => known.get(c) ?? 4))
    // Identical open rows, such as four times "RUSSN-UA elective", are one requirement.
    if (x.list) Object.assign(x, { codes: [], need: 0 })
    if (x.text && !x.codes.length) x.manual = x.need
  }
  const own = items.filter((x) => x.codes.length)
  // More credits asked for than the listed courses are worth: something is defined elsewhere on the page.
  for (const x of own) if (!x.must && worth(x.codes) < x.need) { x.manual = x.need; x.codes = [] }
  const total = round(items.reduce((s, x) => s + (x.need || 0), 0))
  const read = round(items.filter((x) => x.codes.length).reduce((s, x) => s + x.need, 0))
  const adds = !sum || Math.abs(listed - sum) <= 0.5
  // A row can ask for more than its own column says, or for one of several tracks, which only the text around the table explains.
  const unclear = items.some((x) => x.codes.length && (+(/^\D*(\d+) credits/.exec(x.text)?.[1] ?? 0) > x.need || /\btracks\b/.test(x.text)))
  const out = joined(items)
  if (!adds) out.push({ section: '', codes: [], need: 0, label: 'Check the total', text: `The official table lists ${sum} credits, which its rows don't add up to. Compare it with the official page.` })
  for (const x of out) if (x.manual) x.text = `${x.text.replace(/\.$/, '')} (${x.manual} credits).`
  return { total, read, adds, partial: read !== total || unclear || !adds || !read || items.some((x) => x.list), requirements: named(out) }
}

/** A program page. Some hold several tables, one for each track. `subjects` is a list of [department name, subject code]. */
export function nyuProgram(html, known, subjects) {
  const page = /id="curriculumtextcontainer"([\s\S]*?)(?:<div id="[a-z]+textcontainer"|<!--end #)/.exec(html)?.[1] ?? ''
  const lists = new Map()
  const tables = []
  let heading = ''
  for (const part of page.split(/(?=<h[2-5][ >])|(?=<table class="sc_courselist)/)) {
    const h = /^<h[2-5][^>]*>([\s\S]*?)<\/h/.exec(part)
    if (h) heading = cell(h[1])
    if (part.startsWith('<table class="sc_courselist')) tables.push({ heading, table: part.slice(0, part.indexOf('</table>')) })
  }
  // A table without a total lists what a line of the main table may be chosen from.
  const main = tables.filter((t) => /listsum/.test(t.table))
  for (const t of tables) if (!main.includes(t) && main.length === 1) {
    const key = t.heading.split(':')[0].toLowerCase().replace(/\s*(?:courses?|electives?)$/, (m) => (/elective/.test(m) ? ' elective' : ''))
    if (key.length > 4) lists.set(key, uniq([...(lists.get(key) ?? []), ...nyuRows(t.table).flatMap((x) => (x.codes.length ? x.codes : nyuFrom(x.words, { known, subjects, lists: new Map() }).codes))]))
  }
  const seen = Map.groupBy((main[0]?.table.match(/showCourse\(this, '([A-Z]+-[A-Z]{2})/g) ?? []).map((m) => m.slice(18)), (x) => x)
  lists.home = [...seen].sort((a, b) => b[1].length - a[1].length)[0]?.[0] ?? ''
  const read = (main.length ? main : tables.slice(0, 1)).map((t) => ({ heading: t.heading, ...nyuTable(t.table, { known, subjects, lists }) }))
  // The first table of a program with tracks only says "choose a track".
  return read.length > 1 ? read.filter((t) => t.read || !read.some((x) => x.read)) : read
}

/** The concentrations on the business page: a heading, courses everyone takes, then so many credits from a list. */
export function nyuConcentrations(html, known, subjects) {
  const page = /id="curriculumtextcontainer"([\s\S]*?)<div id="sampleplanofstudytextcontainer"/.exec(html)[1]
  const body = page.slice(page.lastIndexOf('Concentrations</h2>'))
  return body.split(/(?=<h2[ >])/).slice(1).map((block) => {
    const items = []
    for (const part of block.split(/(?=<h5[ >])/).slice(1)) {
      const title = cell(/<h5[^>]*>([\s\S]*?)<\/h5>/.exec(part)[1])
      const rest = part.slice(part.indexOf('</h5>'))
      const lines = [...rest.replace(/<table[\s\S]*?<\/table>/g, '').matchAll(/<li[^>]*>([\s\S]*?)(?=<li|<\/li>|<ul|<ol)/g)].map((m) => cell(m[1])).filter(Boolean)
      const need = +(/(\d+) credits/.exec(title)?.[1] ?? 0)
      if (!need) { for (const l of lines) { const codes = uniq(l.match(NYU_CODE) ?? []); if (codes.length) items.push({ section: title.replace(/:$/, ''), codes, need: known.get(codes[0]) ?? 3, must: codes.length === 1, text: codes.length > 1 ? `One of ${either(codes, 'or')}.` : '' }); else { const n = +(/\((\d+)\) credits/.exec(l)?.[1] ?? 0); items.push({ section: '', codes: n ? uniq(nyuRows(rest).flatMap((x) => x.codes)) : [], need: n, text: l.replace(/:$/, '.') }) } } continue }
      const codes = uniq([...lines.flatMap((l) => nyuFrom(l.replace(/["\u201c\u201d]/g, ''), { known, subjects: [], lists: new Map() }).codes), ...nyuRows(rest).flatMap((x) => x.codes)])
      items.push({ section: '', label: `${need} credits for the concentration`, codes, need, text: title.replace(/:$/, '.') }, { section: '', label: 'Also check', codes: [], need: 0, text: lines.join('; ') })
    }
    return { heading: cell(/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(block)[1]), requirements: named(joined(items)) }
  }).filter((x) => x.requirements.length)
}
