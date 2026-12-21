// Einfacher vCard-Parser (vCard 2.1 / 3.0 / 4.0): liest Name, Telefonnummern, E-Mails.
const VCard = (() => {
  // Zeilenfortsetzungen auflösen: Zeilen, die mit Leerzeichen/Tab beginnen (3.0/4.0),
  // und QUOTED-PRINTABLE-Soft-Breaks ("=" am Zeilenende, 2.1).
  function unfold(text) {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    for (const line of lines) {
      const prev = out.length ? out[out.length - 1] : null;
      if (prev !== null && /^[ \t]/.test(line)) {
        out[out.length - 1] = prev + line.slice(1);
      } else if (prev !== null && /QUOTED-PRINTABLE/i.test(prev) && /=$/.test(prev)) {
        out[out.length - 1] = prev.slice(0, -1) + line;
      } else {
        out.push(line);
      }
    }
    return out;
  }

  function decodeQP(str, charset) {
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      if (str[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(str.substr(i + 1, 2))) {
        bytes.push(parseInt(str.substr(i + 1, 2), 16));
        i += 2;
      } else {
        bytes.push(str.charCodeAt(i) & 0xff);
      }
    }
    try {
      return new TextDecoder(charset || 'utf-8').decode(new Uint8Array(bytes));
    } catch {
      return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
    }
  }

  function unescape(v) {
    return v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
  }

  function parseLine(line) {
    const idx = line.indexOf(':');
    if (idx < 0) return null;
    const head = line.slice(0, idx);
    let value = line.slice(idx + 1);
    const parts = head.split(';');
    // Gruppenpräfix entfernen (z. B. "item1.TEL")
    const name = parts[0].replace(/^.*\./, '').toUpperCase();
    const params = parts.slice(1).join(';').toUpperCase();
    if (/QUOTED-PRINTABLE/.test(params)) {
      const cs = (params.match(/CHARSET=([^;:]+)/) || [])[1];
      value = decodeQP(value, cs);
    }
    return { name, value };
  }

  function parse(text) {
    const contacts = [];
    let cur = null;
    for (const line of unfold(text)) {
      const p = parseLine(line.trim());
      if (!p) continue;
      if (p.name === 'BEGIN' && /VCARD/i.test(p.value)) {
        cur = { fn: '', n: '', tel: [], email: [] };
      } else if (p.name === 'END' && /VCARD/i.test(p.value)) {
        if (cur) {
          let name = unescape(cur.fn).trim();
          if (!name && cur.n) {
            const [last = '', first = '', middle = ''] = cur.n.split(';').map(s => unescape(s).trim());
            name = [first, middle, last].filter(Boolean).join(' ');
          }
          if (!name) name = cur.tel[0] || cur.email[0] || '';
          if (name) contacts.push({ name, tel: cur.tel, email: cur.email });
        }
        cur = null;
      } else if (cur) {
        if (p.name === 'FN') cur.fn = p.value;
        else if (p.name === 'N') cur.n = p.value;
        else if (p.name === 'TEL') {
          const t = p.value.replace(/^tel:/i, '').trim();
          if (t && !cur.tel.includes(t)) cur.tel.push(t);
        } else if (p.name === 'EMAIL') {
          const e = p.value.replace(/^mailto:/i, '').trim();
          if (e && !cur.email.includes(e)) cur.email.push(e);
        }
      }
    }
    return contacts;
  }

  return { parse };
})();

if (typeof module !== 'undefined') module.exports = VCard;
