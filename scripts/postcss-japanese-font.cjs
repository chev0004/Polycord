module.exports = () => ({
  postcssPlugin: 'japanese-font',
  Once(root) {
    if (!root.source.input.file?.includes('zen-kaku-gothic-new')) return;
    root.walkAtRules('font-face', (face) => {
      const decls = Object.fromEntries(
        face.nodes.map((node) => [node.prop, node]),
      );
      decls['font-family'].value = "'Zen Kaku Japanese'";
      decls.src.value = decls.src.value.split(', ')[0];
      face.append({
        prop: 'unicode-range',
        value: 'U+2e80-1efff, U+20000-3ffff',
      });
    });
  },
});

module.exports.postcss = true;
