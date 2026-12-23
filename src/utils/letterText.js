export function formatLetterBody(answer) {
  return answer.trim()
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\x60([^\x60\n]+)\x60/g, '$1')
    .replace(/^(?:亲爱的|尊敬的|Dear\s)[^\n：:,，]{1,160}[：:,，][ \t]*\n+/i, '')
    .replace(/\n[ \t]*(?:warmly|with (?:warmth|appreciation|gratitude|care)|(?:kind |best )?regards|best(?: wishes)?|sincerely(?: yours)?|yours(?: sincerely| truly)?|cheers|all the best|此致(?:敬礼)?|祝好|敬上)[,，.!。！]?(?:[ \t]*\n+[ \t]*(?:敬礼[！!。]?[ \t]*\n+[ \t]*)?[^\n]{0,96})?$/i, '')
    .replace(/\n+(?:[—–-]\s*)?(?:Spark & Astron Community|(?:the )?DevStats(?: team| community)?|星火(?:与星辰)?社区)[.!。！]?$/i, '')
    .trim();
}

export function letterLineSegments(line) {
  return line.match(/\s+|[\p{Ps}\p{Pi}]*(?:[\p{Script=Latin}\p{Mark}\p{Number}.'’/_-]+|\S)[\p{Pe}\p{Pf},.;:!?，。！？、；：]*/gu) ?? [];
}
