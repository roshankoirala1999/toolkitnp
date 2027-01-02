/* ==========================================================================
   Toolkit Pro — Tool search
   Runs fully in the browser on the catalog, so new tools are searchable as soon as they are listed there.
   Each typed word is tried as: the word or its word form / synonym, the start of a word,
   words written together, then a misspelling (Damerau-Levenshtein distance).
   Rare words count more than common ones such as "pdf".
   ========================================================================== */

(function (global) {
  'use strict';

  const FCPro = (global.FCPro = global.FCPro || {});

  // Words on one line mean the same thing to someone searching
  const SYNONYMS = [
    'merge combine join unite append attach together जोड्ने',
    'split cut divide separate break burst',
    'compress shrink reduce smaller decrease optimize minimize lighten',
    'image photo picture pic img jpg jpeg png webp heic फोटो तस्बिर',
    'word doc docx',
    'excel xls xlsx spreadsheet',
    'powerpoint ppt pptx presentation',
    'markdown md',
    'text txt',
    'delete remove erase discard',
    'rotate turn flip',
    'organize rearrange reorder sort arrange',
    'resize scale dimension enlarge',
    'crop trim',
    'edit modify change',
    'write type compose',
    'create generate build',
    'sign signature esign autograph हस्ताक्षर',
    'watermark stamp',
    'number numbering pagination',
    'password lock protect encrypt secure पासवर्ड',
    'unlock decrypt unprotect',
    'repair fix recover corrupt damaged broken',
    'redact blackout censor',
    'compare diff difference',
    'metadata properties exif',
    'background bg backdrop cutout transparent पृष्ठभूमि',
    'ocr scan scanned recognize handwriting',
    'extract export',
    'size kb mb',
    'convert conversion transform रूपान्तरण',
    'zip unzip archive rar',
    'date calendar miti patro मिति पात्रो',
    'birthday age birth',
    'loan emi mortgage rin ऋण कर्जा',
    'interest byaj ब्याज',
    'calculator calc हिसाब hisab',
    'salary income payroll talab तलब',
    'tax kar कर',
    'land jagga जग्गा',
    'nepali devanagari नेपाली',
    'typing keyboard',
    'cv resume biodata',
    'send share transfer airdrop toffeeshare',
    'speed speedtest bandwidth mbps ping latency',
    'internet network broadband'
  ];

  // Carry no meaning on their own. Ignored unless nothing else was typed.
  const NOISE = new Set(('a an and the of for with my me i we you your it is are be by on at or as this that how do does can could '
    + 'want need make please like using use online offline free best app apps tool tools software website file files to into in from').split(' '));

  const WEIGHT = { title: 1, keywords: 0.7, formats: 0.5, desc: 0.4, badge: 0.4, implied: 0.7 };
  const MAX_WORDS = 10;
  const MAX_WORD_LENGTH = 32;

  const split = text => String(text || '').normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];

  /** splitter, splitting, splits -> split; compression, compressor -> compres */
  function stem(word) {
    if (word.length < 4 || !/^[a-z]+$/.test(word)) return word;
    let w = word.replace(/([^s])s$/, '$1');
    w = w.replace(/^(.{3,}?)(?:ing|ion|ed|er|or)$/, '$1');
    w = w.replace(/([^aeiou])\1$/, '$1');
    return w.length > 4 ? w.replace(/e$/, '') : w;
  }

  /**
   * Edits needed to turn `typed` into `word`, or into the start of it when `partial`.
   * Swapped neighbours are the most common slip, so they cost a little less than one edit.
   */
  function distance(typed, word, partial) {
    let before = null;
    let prev = Array.from({ length: word.length + 1 }, (_, j) => j);
    for (let i = 1; i <= typed.length; i++) {
      const row = [i];
      for (let j = 1; j <= word.length; j++) {
        row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (typed[i - 1] === word[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 0.8);
      }
      before = prev;
      prev = row;
    }
    return partial ? Math.min(...prev) : prev[word.length];
  }

  const allowedEdits = length => (length < 4 ? 0 : length < 7 ? 1 : 2);

  function createSearch(tools) {
    const surfaces = new Map();  // word as written -> its stem
    const postings = new Map();  // stem -> Map(tool -> weight)
    const related = new Map();   // stem -> stems with the same meaning

    const addWord = word => {
      const key = stem(word);
      surfaces.set(word, key);
      if (!postings.has(key)) postings.set(key, new Map());
      return key;
    };

    for (const line of SYNONYMS) {
      const keys = new Set(line.split(' ').map(addWord));
      for (const key of keys) related.set(key, new Set([...(related.get(key) || []), ...keys]));
    }
    // Known, so that "file" is never taken for a misspelt "fill"
    for (const word of NOISE) addWord(word);

    const entries = tools.map((tool, order) => {
      const entry = { tool, order, title: new Set(), from: null, to: null };
      const add = (text, weight) => split(text).filter(word => !NOISE.has(word)).map(word => {
        const key = addWord(word), tools = postings.get(key);
        tools.set(entry, Math.max(tools.get(entry) || 0, weight));
        return key;
      });
      entry.title = new Set(add(tool.title, WEIGHT.title));
      add(tool.keywords, WEIGHT.keywords);
      add((tool.formats || []).join(' '), WEIGHT.formats);
      add(tool.desc, WEIGHT.desc);
      add(tool.badge, WEIGHT.badge);
      const sides = tool.title.split(/\s+to\s+/i);
      if (sides.length === 2) {
        [entry.from, entry.to] = sides.map(side => split(side).map(stem));
        add('convert', WEIGHT.implied);
      }
      return entry;
    });

    const known = word => surfaces.get(word) || (word.length > 3 && postings.has(stem(word)) ? stem(word) : null);

    function startsWith(word) {
      const found = new Map();
      for (const [surface, key] of surfaces) {
        if (surface.startsWith(word) && postings.get(key).size) found.set(key, 0.75);
      }
      return found;
    }

    /** "jpgtopdf" -> jpg, to, pdf */
    function unglue(word) {
      if (word.length < 5) return null;
      const walk = (start, left) => {
        if (start === word.length) return [];
        if (!left) return null;
        for (let end = word.length; end >= start + 2; end--) {
          const part = word.slice(start, end);
          if (!(part.length === 2 ? surfaces.has(part) : known(part))) continue;
          const rest = walk(end, left - 1);
          if (rest) return [part, ...rest];
        }
        return null;
      };
      const parts = walk(0, 4);
      if (parts) return parts;
      // The other half may be misspelt: "pdfspliteer"
      const pdf = word.match(/^(pdf)(.{3,})$/) || word.match(/^(.{3,})(pdf)$/);
      return pdf ? pdf.slice(1) : null;
    }

    function misspelt(word) {
      const key = stem(word);
      let best = Infinity, found = new Map();
      for (const [surface, surfaceKey] of surfaces) {
        if (!postings.get(surfaceKey).size && !related.has(surfaceKey)) continue;
        let edits = Infinity;
        if (word.length === 3) {
          // Too short for anything but swapped letters: "pfd"
          if (surface.length === 3 && distance(word, surface) < 1 && [...word].sort().join() === [...surface].sort().join()) edits = 1;
        } else if (surface.length > 3) {
          for (const [a, b] of [[word, surface], [word, surfaceKey], [key, surfaceKey]]) {
            const limit = allowedEdits(Math.min(a.length, b.length));
            if (Math.abs(a.length - b.length) > limit) continue;
            const cost = distance(a, b);
            if (cost <= limit) edits = Math.min(edits, cost);
          }
          // Still typing: "comprs" on the way to "compressor"
          if (word.length > 4 && surface.length > word.length) {
            const cost = distance(word, surface, true);
            if (cost <= 1) edits = Math.min(edits, cost + 0.25);
          }
          // A word with a garbled ending: "splittr"
          if (surface.length > 4 && word.length - surface.length <= 3 && word.startsWith(surface)) edits = Math.min(edits, 1);
          // People rarely get the first letter wrong
          if (word[0] !== surface[0]) edits = word.length < 5 ? Infinity : edits + 0.5;
        }
        if (edits === Infinity || edits > best) continue;
        if (edits < best) { best = edits; found = new Map(); }
        found.set(surfaceKey, 0.65 - 0.1 * edits);
      }
      return found;
    }

    function withSynonyms(found) {
      const all = new Map(found);
      for (const [key, quality] of found) {
        for (const other of related.get(key) || []) all.set(other, Math.max(all.get(other) || 0, quality * 0.8));
      }
      return all;
    }

    /** Typed word -> Map(stem -> how well it fits). Kept, so the next keystroke only works on the new word. */
    const resolved = new Map();
    function resolve(word) {
      if (resolved.has(word)) return resolved.get(word);
      if (resolved.size > 200) resolved.clear();
      const key = known(word), starts = key ? new Map([[key, 1]]) : startsWith(word);
      const match = withSynonyms(starts.size ? starts : misspelt(word));
      resolved.set(word, match);
      return match;
    }

    function readQuery(text) {
      const typed = split(String(text || '').slice(0, 200).replace(/([a-z])2(?=[a-z])/gi, '$1 to ').replace(/→|->/g, ' to '))
        .slice(0, MAX_WORDS).map(word => word.slice(0, MAX_WORD_LENGTH));
      const words = [];
      for (let i = 0; i < typed.length; i++) {
        const word = typed[i], pair = word + (typed[i + 1] || '');
        // "water mark", "e-sign"
        if (typed[i + 1] && !NOISE.has(word) && !NOISE.has(typed[i + 1]) && surfaces.has(pair)) { words.push(pair); i++; }
        else if (word === '2' && i && typed[i + 1]) words.push('to');
        else if (known(word) || startsWith(word).size) words.push(word);
        else words.push(...(unglue(word) || [word]));
      }

      // "word to pdf" and "pdf from word" say which way to convert
      const turn = words.findIndex(word => word === 'to' || word === 'into' || word === 'from');
      const sideOf = i => (turn < 0 || i === turn ? null : (i < turn) === (words[turn] !== 'from') ? 'from' : 'to');
      const all = words.map((word, i) => ({ word, side: sideOf(i) }));
      const meaningful = all.filter(t => !NOISE.has(t.word));
      const terms = (meaningful.length ? meaningful : all).map(t => ({ ...t, match: resolve(t.word) }));
      return { terms, directed: turn >= 0 && words[turn] !== 'from' };
    }

    /** Tools that fit the query, best first */
    return function search(text) {
      const { terms, directed } = readQuery(text);
      const scores = new Map();
      for (const term of terms) {
        const hits = new Map();
        for (const [key, quality] of term.match) {
          for (const [entry, weight] of postings.get(key)) {
            const hit = hits.get(entry) || { quality: 0, value: 0 };
            hit.quality = Math.max(hit.quality, quality);
            hit.value = Math.max(hit.value, quality * weight);
            hits.set(entry, hit);
          }
        }
        const rarity = Math.log(1 + entries.length / Math.max(1, hits.size));
        for (const [entry, hit] of hits) {
          const score = scores.get(entry) || { cover: 0, rank: 0 };
          score.cover += rarity * hit.quality;
          score.rank += rarity * hit.value;
          scores.set(entry, score);
        }
      }
      if (!scores.size) return [];

      const sideFits = (side, keys) => {
        const own = terms.filter(t => t.side === side && [...t.match.keys()].some(key => postings.get(key).size));
        return own.length ? own.some(t => keys.some(key => t.match.has(key))) : null;
      };
      const convert = stem('convert');
      for (const [entry, score] of scores) {
        const titleHits = [...entry.title].filter(key => terms.some(t => t.match.has(key))).length;
        score.rank += 1.5 * titleHits / (entry.title.size || 1);
        if (entry.from) {
          const fits = [sideFits('from', entry.from), sideFits('to', entry.to)];
          if (fits.includes(true) && !fits.includes(false)) score.rank += 2;
          else if (sideFits('from', entry.to) && sideFits('to', entry.from)) score.rank -= 1.5;
        } else if (directed && postings.get(convert).has(entry)) score.rank += 1;
      }

      const needed = 0.65 * Math.max(...[...scores.values()].map(s => s.cover));
      return [...scores].filter(([, s]) => s.cover >= needed)
        .sort((a, b) => b[1].rank - a[1].rank || a[0].order - b[0].order)
        .map(([entry]) => entry.tool);
    };
  }

  let search = null;
  /** The index is built on the first search, so pages load no slower */
  function findTools(text) {
    search = search || createSearch(FCPro.catalog.TOOLS);
    return search(text);
  }

  FCPro.search = { createSearch, findTools };
})(window);
