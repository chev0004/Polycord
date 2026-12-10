const isJapanese = (range) => {
  const start = Number.parseInt(range.trim().slice(2), 16);
  return start >= 0x2e80 && (start < 0x1f000 || start >= 0x20000);
};

module.exports = () => ({
  postcssPlugin: 'japanese-font',
  Once(root) {
    if (!root.source.input.file?.includes('zen-kaku-gothic-new')) return;
    root.walkAtRules('font-face', (face) => {
      const decls = Object.fromEntries(
        face.nodes.map((node) => [node.prop, node]),
      );
      const ranges = decls['unicode-range'].value.split(',').filter(isJapanese);
      if (!ranges.length) {
        face.remove();
        return;
      }
      decls['unicode-range'].value = ranges.join(',');
      decls['font-family'].value = "'Zen Kaku Japanese'";
      decls.src.value = decls.src.value.split(', ')[0];
    });
  },
});

module.exports.postcss = true;
