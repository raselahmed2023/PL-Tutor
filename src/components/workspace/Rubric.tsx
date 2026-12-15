export function Rubric({value}:{value:unknown}) {
  if (!Array.isArray(value)) return null;
  return <ul className="my-3 space-y-1 text-sm text-zinc-300">
    {value.map((row,i) => typeof row?.criterion === "string" && <li key={i}>{row.criterion} · {row.points} pts</li>)}
  </ul>;
}
