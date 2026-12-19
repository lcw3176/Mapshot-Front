// 입찰 마감일을 사용자 캘린더에 넣는 값 계산. 브라우저에서만 일어나고 서버로 보내는 것이 없다.
// 기획: mapshot-planning plans/2026-12-bid-calendar/README.md
//
// 함정
// - 마감 시각은 closeAt 문자열("2026-12-24 10:00", 서울 시각)의 숫자를 그대로 쓴다. naraBid.js 의 parseTime 은
//   `new Date(y, m, d, h, mi)` 라 브라우저 시간대 기준이다. 거기서 toISOString()·getHours() 로 값을 뽑으면 서울이 아닌
//   기기에서 마감이 몇 시간 밀린다. 여기서는 Date.UTC 와 getUTC* 만 써서 기기 시간대와 무관하게 한다.
// - ics 시각은 UTC(Z). VTIMEZONE 없이 TZID=Asia/Seoul 만 쓰면 RFC 5545 위반이라 Outlook 등에서 시각이 틀리거나 가져오기가 실패한다.
// - ics 줄은 UTF-8 75바이트에서 접는다(글자 중간에서 자르지 않는다). 줄끝은 CRLF.
// - '마감 1시간 전'은 자정을 넘을 수 있다(00:30 마감이면 전날 23:30). 숫자에서 시만 빼지 않고 시각(ms)으로 계산한다.
import { won } from '@/assets/js/naraBid'

const KST_OFFSET_MS = 9 * 3600 * 1000
const HOUR_MS = 3600 * 1000
const SITE_BIDS = 'https://kmapshot.com/bids?utm_source=calendar'
const NOTICE = '정정·연기로 마감이 바뀔 수 있어요. 원문에서 확인하세요.'

const p2 = n => String(n).padStart(2, '0')

/** "2026-12-24 10:00" 또는 "2026-12-24T10:00:00" → 서울 시각 숫자를 UTC 로 읽은 ms. 못 읽으면 null */
export function wallMs (closeAt) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(closeAt || '')
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null
}

/** ms → "YYYYMMDDTHHmmss" (UTC 필드 그대로) */
function stamp (ms) {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}T${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}${p2(d.getUTCSeconds())}`
}

/** 공고 url 의 bidPbancNo·bidPbancOrd. brief.bids 항목에는 bidNo 키가 없다. 못 읽으면 null */
export function bidIdOf (url) {
  try {
    const q = new URL(url).searchParams
    const no = q.get('bidPbancNo')
    return no ? { no, ord: q.get('bidPbancOrd') || '000' } : null
  } catch (e) {
    return null
  }
}

function hash (s) {
  let h = 5381
  for (const ch of String(s)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0
  return h.toString(16)
}

/** 일정 한 건. bid: { title, org, price, closeAt, url }. 마감을 못 읽으면 null */
export function eventOf (bid) {
  const end = wallMs(bid && bid.closeAt)
  if (end == null || !bid.title) return null
  const id = bidIdOf(bid.url)
  const lines = [
    bid.org && `수요기관: ${bid.org}`,
    bid.price && `추정가격: ${won(bid.price)}`,
    id && `공고번호: ${id.no}-${id.ord}`,
    bid.url && `나라장터 원문: ${bid.url}`,
    NOTICE,
    `맵샷: ${SITE_BIDS}`
  ].filter(Boolean)
  return {
    title: `[입찰 마감] ${bid.title}`,
    startWall: end - HOUR_MS, // 서울 시각 숫자를 UTC 로 읽은 값
    endWall: end,
    description: lines.join('\n'),
    id,
    uid: id ? `${id.no}-${id.ord}@kmapshot.com` : `${hash(bid.url || bid.title)}@kmapshot.com`
  }
}

/** Google 캘린더 일정 만들기 주소. 시각은 Z 없이 서울 시각 + ctz */
export function googleUrl (bid) {
  const ev = eventOf(bid)
  if (!ev) return null
  const q = [
    ['action', 'TEMPLATE'],
    ['text', ev.title],
    ['dates', `${stamp(ev.startWall)}/${stamp(ev.endWall)}`],
    ['ctz', 'Asia/Seoul'],
    ['details', ev.description]
  ].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')
  return `https://calendar.google.com/calendar/render?${q}`
}

/** ics 텍스트 값 이스케이프(RFC 5545 3.3.11) */
export function icsEscape (s) {
  return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** 75바이트(UTF-8)마다 접는다. 이어지는 줄은 공백으로 시작해 그 공백도 한 바이트로 센다. 글자 중간에서 자르지 않는다 */
export function icsFold (line) {
  const enc = new TextEncoder()
  const out = []
  let cur = ''
  let bytes = 0
  for (const ch of line) {
    const n = enc.encode(ch).length
    if (bytes + n > 75) {
      out.push(cur)
      cur = ' '
      bytes = 1
    }
    cur += ch
    bytes += n
  }
  out.push(cur)
  return out.join('\r\n')
}

/** ics 파일 내용. now 는 DTSTAMP(UTC). 마감을 못 읽으면 null */
export function icsText (bid, now = new Date()) {
  const ev = eventOf(bid)
  if (!ev) return null
  const utc = ms => stamp(ms - KST_OFFSET_MS) + 'Z'
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mapshot//Bid Calendar//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${ev.uid}`,
    `DTSTAMP:${stamp(now.getTime())}Z`,
    `DTSTART:${utc(ev.startWall)}`,
    `DTEND:${utc(ev.endWall)}`,
    `SUMMARY:${icsEscape(ev.title)}`,
    `DESCRIPTION:${icsEscape(ev.description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsEscape(ev.title)}`,
    'TRIGGER;RELATED=END:-P1D', // 일정 시작(마감 1시간 전)이 아니라 마감 기준 하루 전
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ]
  return lines.map(icsFold).join('\r\n') + '\r\n'
}

/** 내려받을 파일 이름 */
export function icsFileName (bid) {
  const ev = eventOf(bid)
  return `mapshot-bid-${ev && ev.id ? ev.id.no : 'bid'}.ics`
}
