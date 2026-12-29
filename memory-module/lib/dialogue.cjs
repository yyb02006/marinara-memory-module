'use strict';
// Shared by the extension preview and the reader. All separators are literal strings.
const Dialogue = (() => {
  const quoted = /^["“'‘「『]/;
  function compile(example) {
    const sample = String(example?.sample || '').trim();
    const speaker = String(example?.speaker || '').trim();
    const words = String(example?.words || '').trim();
    if (!sample && !speaker && !words) return null;
    if (!words || !sample || sample.length > 1200 || speaker.length > 40 || /[\r\n]/.test(sample))
      throw Error('대사 한 줄과 그 안의 대사 본문을 입력하세요.');
    const end = sample.lastIndexOf(words);
    const start = speaker ? sample.indexOf(speaker) : 0;
    if (start < 0 || end < start + speaker.length)
      throw Error('예시에서 화자와 대사 본문을 순서대로 찾을 수 없습니다.');
    const head = sample.slice(0,start), mid = sample.slice(start + speaker.length,end), tail = sample.slice(end + words.length);
    if (speaker && !mid) throw Error('이름과 본문 사이에 구분 기호가 필요합니다.');
    if (!speaker && !mid && !tail) throw Error('화자가 없으면 대사를 구분할 기호를 본문 밖에 남겨 주세요.');
    return { head, mid, tail, named: !!speaker };
  }
  function match(raw, rule) {
    const line = String(raw || '').trim();
    if (!rule || !line.startsWith(rule.head) || !line.endsWith(rule.tail)) return null;
    const pos = rule.named ? line.indexOf(rule.mid, rule.head.length + 1) : 0;
    if (pos < 0 || !line.startsWith(rule.mid, pos)) return null;
    const by = rule.named ? line.slice(rule.head.length, pos).trim() : null;
    if (rule.named && (!by || by.length > 40 || /[<>"“”\r\n]/.test(by))) return null;
    const words = line.slice(pos + rule.mid.length, line.length - rule.tail.length).trim();
    if (!words) return null;
    const open = rule.mid.at(-1);
    const text = quoted.test(words) ? words : quoted.test(open || '') && rule.tail ? open + words + rule.tail[0] : '“' + words + '”';
    return { by, text };
  }
  function parse(raw) {
    let text = String(raw || '');
    let by = text.match(/<speaker="([^"]*)">/)?.[1].trim() || null;
    text = text.replace(/<speaker="[^"]*">|<\/speaker>/g, '');
    const prefix = text.match(/^\s*([^|｜"“(]{1,40}?)\s*[|｜]\s*/);
    if (prefix) {
      by ||= prefix[1].trim().replace(/^\*\*(.+)\*\*$/, '$1').trim();
      text = text.slice(prefix[0].length);
    }
    return { by, text: text.replace(/\s+/g,' ').trim() };
  }
  return { compile, match, parse, quoted };
})();
module.exports = Dialogue;
