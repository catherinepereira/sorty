// two-or-more option toggle, styled like the page's Grid/Table switch
export function Segmented({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="border-border bg-card inline-flex overflow-hidden rounded-md border">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`border-border h-8 px-3 not-first:border-l ${
            o.value === value
              ? "bg-subtle font-semibold"
              : "text-muted hover:bg-subtle hover:text-text"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
