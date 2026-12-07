export const Dashed = ({ text }: { text: string }) => {
  const at = text.indexOf('–');
  if (at < 0) return text;
  return (
    <span>
      {text.slice(0, at)}
      <span style={{ position: 'relative', top: '-0.05em' }}>–</span>
      {text.slice(at + 1)}
    </span>
  );
};
