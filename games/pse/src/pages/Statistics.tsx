import { elements } from "@/data/elements";
import { categoryColors, SPRING_COLORS } from "@/data/categoryColors";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Cell,
} from "recharts";

const CHART_STYLE = {
  borderRadius: "8px",
  border: "none",
  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
  fontSize: "12px",
};

export default function Statistics() {
  // Category distribution
  const categoryData = Object.entries(categoryColors)
    .map(([key, cfg], idx) => {
      const count = elements.filter(e => e.category === key).length;
      return { name: cfg.label, value: count, color: SPRING_COLORS[idx % SPRING_COLORS.length] };
    })
    .filter(d => d.value > 0)
    .sort((a, b) => b.value - a.value);

  // Physical state
  const stateLabels: Record<string, string> = {
    solid: "Čvrsto", liquid: "Tekuće", gas: "Plin", unknown: "Nepoznato",
  };
  const stateCounts = elements.reduce((acc, el) => {
    const s = stateLabels[el.state] ?? "Nepoznato";
    acc[s] = (acc[s] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const stateData = Object.entries(stateCounts).map(([name, count]) => ({ name, count }));

  // Elements per period
  const periodCounts = elements.reduce((acc, el) => {
    const p = `P${el.period}`;
    acc[p] = (acc[p] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const periodData = Object.keys(periodCounts)
    .sort()
    .map(p => ({ name: p, count: periodCounts[p] }));

  // Top 10 densest
  const densestData = [...elements]
    .filter(e => e.density != null)
    .sort((a, b) => (b.density ?? 0) - (a.density ?? 0))
    .slice(0, 10)
    .map(e => ({ name: e.symbol, fullName: e.nameCroatian, density: e.density }));

  // Melting points
  const meltingData = elements
    .filter(e => e.meltingPoint != null)
    .sort((a, b) => a.atomicNumber - b.atomicNumber)
    .map(e => ({ atomicNumber: e.atomicNumber, symbol: e.symbol, temp: e.meltingPoint, name: e.nameCroatian }));

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Statistike i vizualizacije</h1>
        <p className="text-muted-foreground mt-1">Uvid u raspodjelu i svojstva kemijskih elemenata</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Category distribution — horizontal bar chart */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Raspodjela po kategorijama</CardTitle>
            <CardDescription>Broj elemenata u svakoj kemijskoj skupini</CardDescription>
          </CardHeader>
          <CardContent className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                layout="vertical"
                margin={{ top: 5, right: 50, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10 }}
                  width={110}
                />
                <Tooltip
                  formatter={(v: number) => [v, "Elemenata"]}
                  contentStyle={CHART_STYLE}
                  cursor={{ fill: "#f3f4f6" }}
                />
                <Bar dataKey="value" radius={[0, 6, 6, 0]} name="Elemenata">
                  {categoryData.map((_, idx) => (
                    <Cell key={idx} fill={SPRING_COLORS[idx % SPRING_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Bar chart — physical state */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Agregatno stanje (sobna temperatura)</CardTitle>
            <CardDescription>Kruto, tekuće i plinovito stanje</CardDescription>
          </CardHeader>
          <CardContent className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stateData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: "#f3f4f6" }}
                  contentStyle={CHART_STYLE}
                  content={({ active, label }) => {
                    if (!active) return null;
                    const list = elements.filter(e => (stateLabels[e.state] ?? "Nepoznato") === label);
                    return (
                      <div className="max-w-[300px] rounded-lg border bg-card p-3 text-xs shadow-md">
                        <p className="font-semibold mb-1">{label}: {list.length}</p>
                        <p className="leading-relaxed">{list.map(e => e.symbol).join(", ")}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} name="Broj elemenata">
                  {stateData.map((_, idx) => (
                    <Cell key={idx} fill={SPRING_COLORS[idx % SPRING_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Line chart — melting points */}
        <Card className="shadow-sm lg:col-span-2">
          <CardHeader>
            <CardTitle>Trend tališta elemenata</CardTitle>
            <CardDescription>Talište u Kelvinima po atomskom broju (elementi s poznatim talištem)</CardDescription>
          </CardHeader>
          <CardContent className="h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={meltingData} margin={{ top: 10, right: 30, left: 20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                <XAxis
                  dataKey="atomicNumber"
                  axisLine={false}
                  tickLine={false}
                  label={{ value: "Atomski broj", position: "insideBottom", offset: -10, fontSize: 12 }}
                  tick={{ fontSize: 10 }}
                  interval={9}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  label={{ value: "Talište (K)", angle: -90, position: "insideLeft", offset: -5, fontSize: 12 }}
                  tick={{ fontSize: 10 }}
                />
                <Tooltip
                  labelFormatter={(an) => {
                    const el = elements.find(e => e.atomicNumber === an);
                    return el ? `${el.nameCroatian} (${el.symbol}, Z=${an})` : `Z=${an}`;
                  }}
                  formatter={(value: number) => [`${value} K`, "Talište"]}
                  contentStyle={CHART_STYLE}
                />
                <Line
                  type="monotone"
                  dataKey="temp"
                  stroke={SPRING_COLORS[0]}
                  strokeWidth={1.5}
                  dot={false}
                  activeDot={{ r: 5, fill: SPRING_COLORS[0] }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Horizontal bar — top 10 densest */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Top 10 najgušćih elemenata</CardTitle>
            <CardDescription>Gustoća u g/cm³ na sobnoj temperaturi</CardDescription>
          </CardHeader>
          <CardContent className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={densestData}
                layout="vertical"
                margin={{ top: 5, right: 40, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600 }} width={28} />
                <Tooltip
                  formatter={(value: number) => [`${value} g/cm³`, "Gustoća"]}
                  labelFormatter={(sym) => {
                    const d = densestData.find(d => d.name === sym);
                    return d ? `${d.fullName} (${sym})` : sym;
                  }}
                  contentStyle={CHART_STYLE}
                  cursor={{ fill: "#f3f4f6" }}
                />
                <Bar dataKey="density" radius={[0, 6, 6, 0]} name="Gustoća">
                  {densestData.map((_, idx) => (
                    <Cell key={idx} fill={SPRING_COLORS[idx % SPRING_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Bar chart — elements per period */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Elementi po periodama</CardTitle>
            <CardDescription>Broj elemenata u svakoj od 7 perioda</CardDescription>
          </CardHeader>
          <CardContent className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periodData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: "#f3f4f6" }}
                  contentStyle={CHART_STYLE}
                  formatter={(v: number) => [v, "Broj elemenata"]}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} name="Broj elemenata">
                  {periodData.map((_, idx) => (
                    <Cell key={idx} fill={SPRING_COLORS[idx % SPRING_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
