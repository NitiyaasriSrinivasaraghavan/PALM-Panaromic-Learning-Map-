import React from 'react';

interface ArticulationMatrixProps {
  coCount: number;
  poCount?: number;
  initialMatrix?: number[][];
  onChange: (matrix: number[][]) => void; // matrix[poIndex][coIndex] = level 0-3
}

const defaultPOCount = 12;

const levels = [0,1,2,3];

const PoLabel = (i: number) => `PO${i+1}`;

const CoLabel = (i: number) => `CO${i+1}`;

const ArticulationMatrix: React.FC<ArticulationMatrixProps> = ({ coCount, poCount = defaultPOCount, initialMatrix, onChange }) => {
  const [matrix, setMatrix] = React.useState<number[][]>(() => initialMatrix ?? Array.from({ length: poCount }, () => Array.from({ length: coCount }, () => 0)));

  React.useEffect(() => {
    if (initialMatrix) setMatrix(initialMatrix);
  }, [initialMatrix]);

  const handleLevelChange = (poIdx: number, coIdx: number, level: number) => {
    const next = matrix.map(row => [...row]);
    next[poIdx][coIdx] = level;
    setMatrix(next);
    onChange(next);
  };

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-auto">
      <h3 className="text-sm font-semibold text-slate-500 mb-4 uppercase tracking-wider">Articulation Matrix</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs table-auto border-collapse">
          <thead>
            <tr>
              <th className="px-3 py-2 font-black text-slate-500">PO \ CO</th>
              {Array.from({ length: coCount }).map((_, i) => (
                <th key={i} className="px-3 py-2 font-black text-slate-500">{CoLabel(i)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: poCount }).map((_, pi) => (
              <tr key={pi} className="odd:bg-slate-50">
                <td className="px-3 py-2 font-black text-slate-600">{PoLabel(pi)}</td>
                {Array.from({ length: coCount }).map((__, ci) => (
                  <td key={ci} className="px-2 py-2 text-center">
                    <select value={matrix[pi]?.[ci] ?? 0} onChange={e => handleLevelChange(pi, ci, Number(e.target.value))} className="bg-white border rounded-md px-2 py-1 text-[11px] font-black">
                      {levels.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-slate-400 mt-4">Select level 0 (no mapping) to 3 (strong mapping) for each PO–CO entry. Faculty only needs to choose COs and levels.</p>
    </div>
  );
};

export default ArticulationMatrix;
