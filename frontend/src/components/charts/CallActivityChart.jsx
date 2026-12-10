import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function CallActivityChart({ data }) {
  return <ResponsiveContainer width="100%" height="100%">
    <AreaChart data={data} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
      <defs>
        <linearGradient id="callsFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#218b88" stopOpacity={0.18} />
          <stop offset="95%" stopColor="#218b88" stopOpacity={0} />
        </linearGradient>
      </defs>
      <CartesianGrid stroke="#e8eef1" vertical={false} />
      <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#8998a1', fontSize: 11 }} dy={9} />
      <YAxis tickLine={false} axisLine={false} tick={{ fill: '#8998a1', fontSize: 11 }} />
      <Tooltip />
      <Area type="monotone" dataKey="incoming" stroke="#218b88" fill="url(#callsFill)" strokeWidth={2.5} />
      <Area type="monotone" dataKey="outgoing" stroke="#b4c5cc" fill="transparent" strokeWidth={2} />
    </AreaChart>
  </ResponsiveContainer>;
}
