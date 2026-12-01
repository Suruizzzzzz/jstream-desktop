import { LyricLine } from '../services/lyricsService';

export type LyricsStyle = 'original' | 'syntax';

export interface FormattedSyntaxLine {
  lineNo: string;
  tokens: {
    text: string;
    type: 'keyword' | 'method' | 'string' | 'comment' | 'punctuation' | 'number' | 'plain';
  }[];
  originalText: string;
  time: number;
}

/**
 * Deterministically transform each synced lyric line into clean code patterns
 * without modifying the underlying .lrc data.
 */
export function formatLyricToSyntax(line: LyricLine, index: number): FormattedSyntaxLine {
  const lineNo = String(index + 1).padStart(2, '0');
  const text = (line.text || '').trim();

  // Handle empty intervals or [Instrumental] tags as muted comments
  if (!text || /^\[.*instrumental.*\]$/i.test(text) || text === '...') {
    return {
      lineNo,
      originalText: line.text,
      time: line.time,
      tokens: [
        { text: '// ...', type: 'comment' },
      ],
    };
  }

  // Rotate patterns A, B, C, D based on line index
  const patternType = index % 4;
  const cleanedText = text.replace(/["'`]/g, '');

  let tokens: FormattedSyntaxLine['tokens'] = [];

  switch (patternType) {
    case 0: {
      // Pattern A: subject.method("rest_of_line");
      const words = cleanedText.split(/\s+/);
      const subject = words[0] ? words[0].toLowerCase().replace(/[^a-z0-9_]/g, '') || 'lyric' : 'lyric';
      const method = words[1] ? words[1].toLowerCase().replace(/[^a-z0-9_]/g, '') || 'play' : 'emit';
      const rest = words.slice(2).join(' ') || cleanedText;

      tokens = [
        { text: subject, type: 'keyword' },
        { text: '.', type: 'punctuation' },
        { text: `${method}`, type: 'method' },
        { text: '(', type: 'punctuation' },
        { text: `"${rest}"`, type: 'string' },
        { text: ');', type: 'punctuation' },
      ];
      break;
    }
    case 1: {
      // Pattern B: functionName() -> "target_phrase"
      const words = cleanedText.split(/\s+/);
      const fnName = words[0] ? words[0].toLowerCase().replace(/[^a-z0-9_]/g, '') || 'remember' : 'remember';
      const phrase = words.slice(1).join(' ') || cleanedText;

      tokens = [
        { text: fnName, type: 'method' },
        { text: '()', type: 'punctuation' },
        { text: ' -> ', type: 'keyword' },
        { text: `"${phrase}"`, type: 'string' },
      ];
      break;
    }
    case 2: {
      // Pattern C: if (firstPhrase) { return "second_phrase"; }
      const words = cleanedText.split(/\s+/);
      const midpoint = Math.max(1, Math.ceil(words.length / 2));
      const firstPhrase = words.slice(0, midpoint).join(' ') || 'condition';
      const secondPhrase = words.slice(midpoint).join(' ') || cleanedText;

      tokens = [
        { text: 'if ', type: 'keyword' },
        { text: '(', type: 'punctuation' },
        { text: firstPhrase, type: 'plain' },
        { text: ') { ', type: 'punctuation' },
        { text: 'return', type: 'keyword' },
        { text: ` "${secondPhrase}";`, type: 'string' },
        { text: ' }', type: 'punctuation' },
      ];
      break;
    }
    case 3:
    default: {
      // Pattern D: await lyricLine("full_text");
      tokens = [
        { text: 'await', type: 'keyword' },
        { text: ' lyricLine', type: 'method' },
        { text: '(', type: 'punctuation' },
        { text: `"${cleanedText}"`, type: 'string' },
        { text: ');', type: 'punctuation' },
      ];
      break;
    }
  }

  return {
    lineNo,
    originalText: line.text,
    time: line.time,
    tokens,
  };
}
