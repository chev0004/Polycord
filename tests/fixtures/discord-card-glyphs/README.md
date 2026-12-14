These transparent glyph masks were rendered independently in Chromium. Each uses
Canvas text with the corresponding bundled Noto font, at 80 px and weight 700
for individual glyph checks and at 17 px and weight 600 for the Classic card
crop. Hebrew was drawn right to left. The mixed sample uses Bengali and
Devanagari as font fallbacks in that order.

The Chinese greeting masks use 34 px and weight 700 in Noto Sans SC and
Noto Sans HK, matching the two regional styles used by the card.

The tests compare normalized glyph coverage with tolerance for antialiasing
and hinting differences between Chromium and Pango. The 17 px GIF crop also
allows for palette quantization.
