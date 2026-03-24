
import React from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from 'recharts';

interface ChartProps {
  data: any[];
  title: string;
}

export const AttainmentBarChart: React.FC<ChartProps> = ({ data, title }) => (
  <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm h-80">
    <h3 className="text-sm font-semibold text-slate-500 mb-4 uppercase tracking-wider">{title}</h3>
    <ResponsiveContainer width="100%" height="90%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
        <XAxis dataKey="name" axisLine={false} tickLine={false} />
        <YAxis axisLine={false} tickLine={false} domain={[0, 100]} />
        <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
        <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  </div>
);

export const RadarPerformance: React.FC<ChartProps> = ({ data, title }) => (
  <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm h-80">
    <h3 className="text-sm font-semibold text-slate-500 mb-4 uppercase tracking-wider">{title}</h3>
    <ResponsiveContainer width="100%" height="90%">
      <RadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
        <PolarGrid />
        <PolarAngleAxis dataKey="name" />
        <PolarRadiusAxis angle={30} domain={[0, 100]} />
        <Radar name="Attainment" dataKey="value" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.6} />
      </RadarChart>
    </ResponsiveContainer>
  </div>
);

export const DistributionPie: React.FC<ChartProps> = ({ data, title }) => {
  const COLORS = ['#22c55e', '#f59e0b', '#ef4444'];
  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm h-80">
      <h3 className="text-sm font-semibold text-slate-500 mb-4 uppercase tracking-wider">{title}</h3>
      <ResponsiveContainer width="100%" height="90%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={80}
            paddingAngle={5}
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

interface ShapProps {
  coNames: string[];
  coValues: number[]; // CO attainment in percent
  levels: number[]; // same length as coNames; level 0-3 for the selected PO
  poName: string;
}

export const ShapContributionChart: React.FC<ShapProps> = ({ coNames, coValues, levels, poName }) => {
  // compute contribution scores (SHAP-like) and PO attainment
  const contributions = coNames.map((name, i) => {
    const score = levels[i] * (coValues[i] || 0);
    return { name, score, raw: coValues[i] || 0, level: levels[i] };
  });
  const total = contributions.reduce((s, c) => s + c.score, 0) || 1;
  const data = contributions.map(c => ({ name: c.name, contribution: Math.round((c.score / total) * 100), level: c.level, raw: c.raw }));
  // PO attainment as normalized percent of max possible (level 3 * 100 per CO)
  const maxPossible = levels.reduce((s, l) => s + (l * 100), 0) || 1;
  const attained = Math.round((contributions.reduce((s, c) => s + c.score, 0) / maxPossible) * 100);

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">{poName} — SHAP Contributions</h3>
        <div className="text-xs font-black text-slate-700">PO Attainment: <span className="text-blue-600 ml-2">{attained}%</span></div>
      </div>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} layout="vertical" margin={{ top: 10, right: 20, left: 20, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis type="number" axisLine={false} tickLine={false} domain={[0, 100]} />
          <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} width={80} />
          <Tooltip formatter={(v: any, name: any, props: any) => [`${v}%`, 'Contribution']} />
          <Bar dataKey="contribution" fill="#6366f1" radius={[8,8,8,8]} />
        </BarChart>
      </ResponsiveContainer>
      <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
        {data.map((d: any) => (
          <div key={d.name} className="p-2 bg-slate-50 rounded-lg border border-slate-100">
            <div className="font-black text-slate-700">{d.name}</div>
            <div className="text-[10px] text-slate-400">Level: {d.level} • CO: {d.raw}%</div>
          </div>
        ))}
      </div>
    </div>
  );
};
