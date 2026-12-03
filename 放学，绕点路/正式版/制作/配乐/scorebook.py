# Independent themes. A dot sustains a note, a dash is a rest; each token advances one subdivision.
# Each bar has its own melody, and column positions mark half-beat or eighth-note attacks.
SCORES={}
def score(id,title,tempo,beats,steps,chords,rows):
    harmony=chords.split()
    melody=[s.strip().split() for s in rows.strip().split('|')]
    assert len(harmony)==len(melody),(id,len(harmony),len(melody))
    assert all(len(bar)==steps for bar in melody),[(id,i+1,len(bar)) for i,bar in enumerate(melody) if len(bar)!=steps]
    SCORES[id]=(title,tempo,beats,steps,harmony,melody)
score('zeng','玻璃窗上的曝光','72',3,6,
'F Dm7 Bb C7 F Am Bb C7 Dm7 Am Gm7 C7 Bb C7 Dm7 F',
"""
- A4 . C5 . G4 | F4 . . A4 G4 . | D5 . C5 Bb4 . . | - G4 A4 . E4 . |
A4 . F5 . E5 C5 | B4 . C5 . A4 . | F4 Bb4 . C5 . D5 | G4 . . - E4 G4 |
A4 . . F4 . E4 | C5 . B4 . A4 G4 | D4 . G4 A4 . Bb4 | E5 . D5 . - C5 |
D5 C5 . F4 . A4 | G4 . E4 . D4 . | A4 . F4 G4 . E4 | F4 . . . - -
""")
score('yi','听见接力区的风','96',4,8,
'D D G A7 Bm G D A7 G D Em A7 Bm G A7 D',
"""
- A4 B4 - D5 . A4 . | F#4 . A4 B4 - A4 . - | B4 . D5 - E5 . D5 B4 | A4 . . - G4 A4 . - |
- D5 F#5 . E5 - D5 . | B4 . A4 G4 . - D4 . | F#4 A4 - B4 D5 . A4 . | E5 . C#5 - B4 A4 . - |
G4 . B4 D5 . - E5 . | A4 . - F#4 A4 D5 . . | E4 G4 . B4 D5 - B4 . | A4 . G4 - C#5 . E5 . |
- F#5 E5 D5 . B4 - A4 | G4 B4 - A4 G4 . D4 . | E4 - A4 . B4 C#5 . - | D5 . . A4 - F#4 . -
""")
score('peng','饼干盒上的岔路','72',2,4,
'C Em F G7 Am Dm7 G7 C F C Dm7 G7 Am Em F G7 C Am F G7 Dm7 G7 C C',
"""
E5 - G4 A4 | B4 . E5 - | A4 C5 . F5 | D5 - B4 . |
C5 A4 . E4 | F4 A4 D5 - | B4 D5 - G4 | E5 . - G4 |
A4 . C5 E5 | G5 E5 - C5 | D5 F5 . A4 | B4 - D5 . |
- A4 C5 B4 | G4 B4 E5 - | F5 . A4 C5 | B4 G4 . D5 |
E5 - G4 C5 | A4 . E5 - | F5 D5 C5 - | B4 G4 A4 B4 |
A4 D5 . F4 | D5 B4 . G4 | C5 . E5 G4 | C5 . - -
""")
score('kang','草稿纸背面的两条线','64',3,6,
'Em Bm C G Am Em D B7 C G Am B7 Em C B7 Em',
"""
- E4 . B4 . A4 | F#4 . D4 . F#4 . | G4 . . E4 . C4 | D4 - G4 A4 . B4 |
C5 . B4 . A4 G4 | B4 . G4 . F#4 . | A4 . F#4 - D4 E4 | D#4 . . F#4 A4 . |
G4 . E4 C5 . B4 | D5 . B4 . G4 . | A4 . C5 . E5 D5 | B4 . F#4 A4 . D#5 |
E5 . B4 . G4 . | E4 . G4 A4 . C5 | B4 . A4 F#4 . D#4 | E4 . . . - -
""")
KANG_LOWER=[
 s.split() for s in """
E3 . G3 A3 . B3 | D3 . F#3 . A3 . | E3 - C3 . G3 . | B2 . D3 F#3 . G3 |
A2 . E3 . C4 . | G3 F#3 . E3 . B2 | F#3 . A3 . G3 F#3 | B2 . D#3 F#3 . . |
E3 . G3 . A3 . | G3 . D3 . B2 D3 | C3 . E3 . A3 . | D#3 . F#3 . B3 A3 |
G3 . E3 . B2 . | C3 . E3 . G3 . | F#3 . B2 D#3 . F#3 | E3 . . . B2 -
""".strip().split('|')]
score('xin','预留十二分钟','204',6,6,
'G Em C D7 G D Em C Am D7 G Em C G Am D7 Em C D7 G C Am D7 G',
"""
B4 . D5 A4 . G4 | E4 . - G4 B4 . | C5 . B4 G4 . E4 | A4 . F#4 D4 . - |
G4 B4 . D5 . B4 | A4 . D5 F#5 . E5 | B4 . G4 E4 . G4 | C5 B4 A4 G4 . . |
A4 . E5 C5 . B4 | D5 . C5 A4 . F#4 | G4 . B4 D5 . G5 | E5 . B4 G4 . - |
- E4 G4 C5 . D5 | B4 D5 . G4 . B4 | C5 . E5 . C5 A4 | F#4 . A4 D5 . - |
G4 . E4 B4 . G4 | C5 . B4 E4 G4 . | F#4 A4 . C5 . A4 | B4 . D5 G4 . B4 |
E5 D5 C5 G4 . E4 | A4 . C5 B4 . A4 | F#4 . E4 D4 . A4 | G4 . . D4 - -
""")
score('yan','从左手借一拍','82',4,8,
'Dm7 G7 Cmaj7 A7 Dm7 G7 Em A7 Fmaj7 Fm Cmaj7 A7 Dm7 G7 Cmaj7 G7',
"""
- F4 A4 . - C5 . E5 | D5 - B4 . G4 . - F4 | E4 . - G4 B4 . D5 . | C#5 . A4 - G4 C#5 . - |
D5 . F5 - E5 D5 . A4 | - B4 A4 G4 . D5 . B4 | G4 . B4 - D5 . E5 . | C#5 - A4 . - E4 . G4 |
- A4 C5 . E5 . G5 F5 | Ab4 C5 . - F5 . C5 . | B4 . G4 . D5 - E5 . | A4 . G4 - C#5 E5 . - |
F5 E5 . C5 A4 . - F4 | - B4 D5 . F5 . D5 B4 | E5 . B4 . G4 E4 . - | D4 - F4 . B3 . - -
""")
