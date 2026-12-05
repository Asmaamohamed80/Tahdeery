import type { IeltsChartSpec } from '../../types';

interface IeltsChartSvgProps {
  spec: IeltsChartSpec;
}

export function IeltsChartSvg({ spec }: IeltsChartSvgProps) {
  const categories = spec.categories || [];
  const series = spec.series || [];

  if (spec.chartType === 'table') {
    return (
      <div
        dir="ltr"
        className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 overflow-x-auto"
      >
        <div className="space-y-0.5">
          <h4 className="text-sm font-bold text-slate-900">{spec.title}</h4>
          <p className="text-xs text-slate-500">{spec.unitLabel}</p>
        </div>
        <table className="w-full text-xs sm:text-sm text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="py-2.5 px-3 font-bold text-slate-700">Category / Period</th>
              {series.map((s) => (
                <th key={s.name} className="py-2.5 px-3 font-bold text-slate-800 font-mono-num">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                      style={{ backgroundColor: s.color || '#0c4a6e' }}
                    />
                    <span>{s.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {categories.map((cat, idx) => (
              <tr key={cat} className="border-b border-slate-100 last:border-b-0">
                <td className="py-2.5 px-3 font-semibold text-slate-800">{cat}</td>
                {series.map((s) => (
                  <td key={s.name} className="py-2.5 px-3 text-slate-700 font-mono-num">
                    {s.values?.[idx] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const allValues = series.flatMap((s) => s.values || []).filter((v) => Number.isFinite(v));
  const rawMax = allValues.length > 0 ? Math.max(...allValues) : 100;
  const maxVal = rawMax <= 0 ? 10 : Math.ceil(rawMax * 1.15);

  const width = 640;
  const height = 280;
  const padLeft = 52;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const tickCount = 4;
  const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => Math.round((maxVal / tickCount) * i));

  return (
    <div dir="ltr" className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-bold text-slate-900">{spec.title}</h4>
        <span className="text-xs font-medium text-slate-500">{spec.unitLabel}</span>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700">
        {series.map((s) => (
          <div key={s.name} className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-sm inline-block shrink-0"
              style={{ backgroundColor: s.color || '#0c4a6e' }}
            />
            <span>{s.name}</span>
          </div>
        ))}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[440px] h-auto select-none"
          role="img"
          aria-label={spec.title}
        >
          {/* Horizontal grid lines & Y axis labels */}
          {yTicks.map((val) => {
            const y = padTop + plotH - (val / maxVal) * plotH;
            return (
              <g key={val}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray={val === 0 ? undefined : '4 4'}
                  strokeWidth={val === 0 ? 1.5 : 1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#64748b"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {spec.chartType === 'bar' &&
            categories.map((cat, catIdx) => {
              const groupW = plotW / Math.max(1, categories.length);
              const barGap = 4;
              const innerW = Math.min(groupW * 0.72, 110);
              const singleBarW = Math.max(
                10,
                (innerW - barGap * Math.max(0, series.length - 1)) / Math.max(1, series.length)
              );
              const groupStartX =
                padLeft + catIdx * groupW + (groupW - (singleBarW * series.length + barGap * Math.max(0, series.length - 1))) / 2;

              return (
                <g key={cat}>
                  {series.map((s, sIdx) => {
                    const val = Number(s.values?.[catIdx] ?? 0);
                    const barH = (val / maxVal) * plotH;
                    const x = groupStartX + sIdx * (singleBarW + barGap);
                    const y = padTop + plotH - barH;
                    return (
                      <g key={s.name}>
                        <rect
                          x={x}
                          y={y}
                          width={singleBarW}
                          height={Math.max(1, barH)}
                          rx={3}
                          fill={s.color || '#0c4a6e'}
                        />
                        <text
                          x={x + singleBarW / 2}
                          y={Math.max(padTop + 10, y - 5)}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="700"
                          fill="#334155"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}
                  <text
                    x={padLeft + catIdx * groupW + groupW / 2}
                    y={padTop + plotH + 20}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#334155"
                  >
                    {cat}
                  </text>
                </g>
              );
            })}

          {spec.chartType === 'line' && (
            <>
              {categories.map((cat, catIdx) => {
                const x =
                  categories.length === 1
                    ? padLeft + plotW / 2
                    : padLeft + (catIdx / (categories.length - 1)) * (plotW - 24) + 12;
                return (
                  <g key={cat}>
                    <line
                      x1={x}
                      y1={padTop}
                      x2={x}
                      y2={padTop + plotH}
                      stroke="#f1f5f9"
                      strokeWidth={1}
                    />
                    <text
                      x={x}
                      y={padTop + plotH + 20}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="#334155"
                    >
                      {cat}
                    </text>
                  </g>
                );
              })}

              {series.map((s) => {
                const points = categories.map((_, idx) => {
                  const x =
                    categories.length === 1
                      ? padLeft + plotW / 2
                      : padLeft + (idx / (categories.length - 1)) * (plotW - 24) + 12;
                  const val = Number(s.values?.[idx] ?? 0);
                  const y = padTop + plotH - (val / maxVal) * plotH;
                  return { x, y, val };
                });
                const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
                return (
                  <g key={s.name}>
                    <polyline
                      fill="none"
                      stroke={s.color || '#0c4a6e'}
                      strokeWidth={2.75}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={polylinePoints}
                    />
                    {points.map((p, idx) => (
                      <g key={idx}>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={4.5}
                          fill="#ffffff"
                          stroke={s.color || '#0c4a6e'}
                          strokeWidth={2.5}
                        />
                        <text
                          x={p.x}
                          y={p.y - 9}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="700"
                          fill="#1e293b"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {p.val}
                        </text>
                      </g>
                    ))}
                  </g>
                );
              })}
            </>
          )}
        </svg>
      </div>
    </div>
  );
}
