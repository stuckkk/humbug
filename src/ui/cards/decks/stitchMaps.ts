import type { Rank, Suit } from '../../../core/cards'

/** Suit signs, a cross for every X. */
export const SIGN: Record<Suit, string[]> = {
  hearts: ['.XX...XX.', 'XXXX.XXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'],
  diamonds: ['....X....', '...XXX...', '..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'],
  spades: ['....X....', '...XXX...', '..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', 'XXXXXXXXX', 'XXX.X.XXX', '....X....', '...XXX...'],
  clubs: ['...XXX...', '..XXXXX..', '..XXXXX..', '...XXX...', 'XXX.X.XXX', 'XXXXXXXXX', 'XXX.X.XXX', '....X....', '..XXXXX..'],
}
/** Letters and figures of the corners, German ones included. */
export const GLYPH: Record<string, string[]> = {
  '0': ['.XX.', 'X..X', 'X..X', 'X..X', 'X..X', 'X..X', '.XX.'], '1': ['.X', 'XX', '.X', '.X', '.X', '.X', '.X'],
  '2': ['.XXX.', 'X...X', '....X', '...X.', '..X..', '.X...', 'XXXXX'], '3': ['XXXX.', '....X', '....X', '.XXX.', '....X', '....X', 'XXXX.'],
  '4': ['...X.', '..XX.', '.X.X.', 'X..X.', 'XXXXX', '...X.', '...X.'], '5': ['XXXXX', 'X....', 'XXXX.', '....X', '....X', 'X...X', '.XXX.'],
  '6': ['.XXX.', 'X....', 'X....', 'XXXX.', 'X...X', 'X...X', '.XXX.'], '7': ['XXXXX', '....X', '...X.', '...X.', '..X..', '..X..', '..X..'],
  '8': ['.XXX.', 'X...X', 'X...X', '.XXX.', 'X...X', 'X...X', '.XXX.'], '9': ['.XXX.', 'X...X', 'X...X', '.XXXX', '....X', '....X', '.XXX.'],
  A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'], K: ['X...X', 'X..X.', 'X.X..', 'XX...', 'X.X..', 'X..X.', 'X...X'],
  Q: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X.X.X', 'X..X.', '.XX.X'], J: ['..XXX', '....X', '....X', '....X', '....X', 'X...X', '.XXX.'],
  B: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'], D: ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
}
/** Left half of the upper court figures up to the middle column; every letter is a thread. */
export const HALF: Partial<Record<Rank, string[]>> = {
  K: ['.........G', '........GG', '...G.....G', '...GG..GGG', '...GGGGGGG', '...GBGGBGG', '...HHHHHHH', '...HHSSSSS', '...HSSESSS', '...HSSSSST', '...HSSSSST', '...HHHHHHH', '...HHHHHMM', '....HHHHHH', '.....HHHHH', '...WWWHHHH', '..AWEWWHHH', '.AAAWWEWWH', 'AAAAAAWWEW', 'AAGAAAAAWW', 'AAAAGAAAGG', 'AAGAAAGAGB', 'AAAAGAAAGG', 'AAGAAAGAGB', 'AAAAGAAAGG'],
  Q: ['..........', '...G..G..G', '...GG.GG.G', '...GGGGGGG', '...GBGGBGG', '...HHHHHHH', '..HHHHHSSS', '..HHHSSSSS', '..HHSSESSS', '..HHSSSSST', '..HHSCSSSS', '..HHSSSSMM', '..HHHSSSSS', '..HHHHSSSS', '.HHHH..SSS', '.HHH.WWSSS', '..AAWBWWSS', '.AAAAWWBWW', 'AABAAAAWWG', 'AAAAABAAAG', 'AABAAAAABG', 'AAAAABAAAG', 'AABAAAAABG', 'AAAAABAAAG', 'AABAAAAABG'],
  J: ['..........', '..........', '.....BBBBB', '...BBBBBBB', '..BBBBBBBB', '..GGGGGGGG', '...HHHHHHH', '...HHSSSSS', '...HHSESSS', '...HHSSSST', '...HHSSSST', '...HHSSSMM', '....HSSSSS', '......SSSS', '.......SSS', '....BBBSSS', '..AABBBBBB', '.AAAAABBBB', 'AAAAAAAAGG', 'AAGGAAAAGG', 'AAGGAAAAEG', 'AAAAAAAAGG', 'AAGGAAAAEG', 'AAGGAAAAGG', 'AAAAAAAAEG'],
}
export const FEATHER = ['.WW', 'WWW', 'WW.', 'W..']
