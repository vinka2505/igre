import { useMemo, useState } from "react";
import { elements } from "@/data/elements";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function Scientists() {
  const [search, setSearch] = useState("");

  const scientists = useMemo(() => {
    const map = new Map<string, typeof elements>();
    const antiquity: typeof elements = [];

    elements.forEach((el) => {
      if (!el.discoverer) {
        antiquity.push(el);
      } else {
        const discoverers = el.discoverer.split(",").map((d) => d.trim()).filter((d) => !d.includes("/"));
        
        // Handle cases like "Carl Wilhelm Scheele / Joseph Priestley"
        const complex = el.discoverer.split("/").map((d) => d.trim());
        const allDiscoverers = [...new Set([...discoverers, ...complex])];

        allDiscoverers.forEach((d) => {
          if (!map.has(d)) map.set(d, []);
          map.get(d)!.push(el);
        });
      }
    });

    const list = Array.from(map.entries())
      .map(([name, discovered]) => ({
        name,
        discovered,
        count: discovered.length,
        nationality: discovered[0].discovererNationality,
        country: discovered[0].discoveryCountry,
      }))
      .sort((a, b) => b.count - a.count);

    if (antiquity.length > 0) {
      list.unshift({
        name: "Poznato od antike",
        discovered: antiquity,
        count: antiquity.length,
        nationality: "Razno",
        country: "Drevne civilizacije",
      });
    }

    return list;
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return scientists;
    const lower = search.toLowerCase();
    return scientists.filter(
      (s) =>
        s.name.toLowerCase().includes(lower) ||
        s.discovered.some((el) => el.nameCroatian.toLowerCase().includes(lower))
    );
  }, [search, scientists]);

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Znanstvenici i Otkrića</h1>
          <p className="text-muted-foreground mt-1">Ljudi koji su otkrili elemente našeg svijeta</p>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Pretraži znanstvenike ili elemente..."
            className="pl-9 bg-card"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((s) => (
          <Card key={s.name} className="overflow-hidden flex flex-col transition-all hover:shadow-md hover:border-primary/30">
            <CardHeader className="bg-muted/30 pb-4 border-b">
              <CardTitle className="text-xl">{s.name}</CardTitle>
              <CardDescription className="flex items-center justify-between mt-2">
                <span>{s.country}</span>
                <Badge variant="secondary" className="font-medium bg-primary/10 text-primary border-primary/20 hover:bg-primary/20">
                  {s.count} {s.count === 1 ? "element" : "elemenata"}
                </Badge>
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 flex-1 flex flex-col">
              <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Otkriveni elementi</h4>
              <div className="flex flex-wrap gap-2 mt-auto">
                {s.discovered.map((el) => (
                  <Badge 
                    key={el.atomicNumber} 
                    variant="outline" 
                    className="flex items-center gap-1.5 py-1 px-2.5 bg-card"
                  >
                    <span className="font-bold text-primary">{el.symbol}</span>
                    <span className="text-xs text-muted-foreground font-normal">{el.nameCroatian}</span>
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full py-12 text-center text-muted-foreground">
            Nema pronađenih znanstvenika za vašu pretragu.
          </div>
        )}
      </div>
    </div>
  );
}
