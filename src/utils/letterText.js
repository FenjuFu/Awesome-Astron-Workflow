const senderPronouns = {
  i: 'we', me: 'us', my: 'our', mine: 'ours', myself: 'ourselves',
  'i am': 'we are', 'i was': 'we were', "i wasn't": "we weren't", 'i have': 'we have',
  "i'm": "we're", "i've": "we've", "i'll": "we'll", "i'd": "we'd",
};

function communityVoice(body, language) {
  // Keep quotes, inline code, links and public account or repository names verbatim.
  const references = /(`[^`\n]+`|“[^”]*”|「[^」]*」|『[^』]*』|《[^》]*》|"[^"\n]*"|https?:\/\/[^\s<>"，。]+|[\w.-]+\/[\w.-]+|@[\w.-]+)/g;
  let start = 0;
  return body.split(references).map((part, index) => {
    const offset = start;
    start += part.length;
    if (index % 2) return part;
    if (language === 'zh-CN') return part.replace(/我方/g, '我们').replace(/(?<![自忘无超])我(?!们)/g, '我们');

    return part.replace(/(?<![\w/@.-])(?:I(?:[ \t]+(?:am|was(?:n['’]t)?|have)|['’](?:m|ve|ll|d))?|myself|mine|my|me)(?![\w/-])/gi, (original, position) => {
      const key = original.toLowerCase().replace(/[ \t]+/g, ' ').replace('’', "'");
      const replacement = senderPronouns[key];
      const prefix = body.slice(0, offset + position).trimEnd();
      const capital = original.startsWith('I') ? !prefix || /[.!?]$/.test(prefix) : /^[A-Z]/.test(original);
      const word = original.includes('’') ? replacement.replace("'", '’') : replacement;
      return capital ? word[0].toUpperCase() + word.slice(1) : word;
    });
  }).join('');
}

function recipientKey(value) {
  return value.normalize('NFKC').trim()
    .replace(/^(?:[—–-]\s*)?@?/, '')
    .replace(/[,.!，。！]$/, '')
    .trim().replace(/\s+/g, ' ').toLowerCase();
}

export function formatLetterBody(answer, language, recipientNames = []) {
  let body = answer.trim()
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/^(?:亲爱的|尊敬的|Dear\s)[^\n：:,，]{1,160}[：:,，][ \t]*\n+/i, '')
    .trim();

  const recipients = new Set(recipientNames.map(recipientKey).filter(Boolean));
  let previous;
  do {
    previous = body;
    const finalLine = body.lastIndexOf('\n') + 1;
    if (recipients.has(recipientKey(body.slice(finalLine)))) {
      body = body.slice(0, finalLine).trimEnd();
    }
    body = body
      .replace(/\n[ \t]*(?:warmly|with (?:warmth|appreciation|gratitude|care)|(?:kind |best )?regards|best(?: wishes)?|sincerely(?: yours)?|yours(?: sincerely| truly)?|cheers|all the best|此致(?:敬礼)?|祝好|敬上)[,，.!。！]?(?:[ \t]*\n+[ \t]*(?:敬礼[！!。]?[ \t]*\n+[ \t]*)?[^\n]{0,96})?$/i, '')
      .replace(/\n+(?:[—–-]\s*)?(?:The )?(?:Spark & Astron Community|DevStats(?: team| community)?|星火(?:与星辰)?社区)[.!。！]?$/i, '')
      .trim();
  } while (body !== previous);

  return (language ? communityVoice(body, language) : body).replace(/\x60([^\x60\n]+)\x60/g, '$1');
}

export function letterLineSegments(line) {
  return line.match(/\s+|[\p{Ps}\p{Pi}]*(?:[\p{Script=Latin}\p{Mark}\p{Number}.'’/_-]+|\S)[\p{Pe}\p{Pf},.;:!?，。！？、；：]*/gu) ?? [];
}
